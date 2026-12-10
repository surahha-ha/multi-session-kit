#!/usr/bin/env node
// Track board: one line per worktree side (web / api) with herdr tab label, start time, push state, MR and status.
// Read-only: local git through pair-status (no fetch), `herdr tab list` / `herdr agent list`, GitLab GET through `glab api` (optional).
// Exception: `--open` creates or focuses a herdr tab and starts the watch in it.
// Pure functions are exported; git, herdr, glab and file-system calls live in the outer layer only.
//
// Settings: the same JSON file as pair-status.mjs (`readSettingsFile`). Optional keys read here:
//   "baseBranch": "develop"                                          the branch MRs go to
//   "gitlab": { "host": "<gitlab host>", "projects": { "web": <id>, "api": <id> } }   omit -> MR cells stay ?
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectRows, findRepos, git, isMissing, readSettingsFile, upstreamText } from './pair-status.mjs';

const DEFAULT_BASE_BRANCH = 'develop';
const GITLAB_INTERVAL_MS = 60 * 1000;
const DEFAULT_WATCH_SEC = 15;
const RUN_TIMEOUT_MS = 20 * 1000;
const OPEN_WAIT_MS = 15 * 1000;

export const STATUS = { doing: '진행', pushed: '푸시됨', mrOpen: 'MR 열림', done: '끝' };
export const HEADER = ['탭 이름', '트랙', '레포', '브랜치', '시작', '커밋/푸시', 'MR', '상태'];

// ---- settings ----

/**
 * Settings file object -> { baseBranch, gitlab }. gitlab is null when the key is absent (no MR source).
 * A `gitlab` key without host, projects.web and projects.api is an error, so a typo does not hide every MR.
 */
export function boardSettings(file) {
  const baseBranch = typeof file.baseBranch === 'string' && file.baseBranch ? file.baseBranch : DEFAULT_BASE_BRANCH;
  if (file.gitlab === undefined || file.gitlab === null) return { baseBranch, gitlab: null };
  const g = file.gitlab;
  const has = (v) => (typeof v === 'string' && v !== '') || Number.isInteger(v);
  if (!has(g.host) || !g.projects || !has(g.projects.web) || !has(g.projects.api)) {
    throw new Error('settings gitlab: needs "host" and "projects": { "web", "api" }');
  }
  return { baseBranch, gitlab: { host: g.host, projects: { web: String(g.projects.web), api: String(g.projects.api) } } };
}

/** GitLab API path tail: MRs to the base branch, latest updated first, first page only. */
export function mrQuery(baseBranch) {
  return `merge_requests?state=all&target_branch=${encodeURIComponent(baseBranch)}&order_by=updated_at&per_page=100`;
}

// ---- herdr tab label ----

/** Path -> compare key: `\\?\` prefix dropped, backslashes to slashes, trailing slash dropped, lower case. */
export function normPath(p) {
  return String(p).replace(/^(\\\\|\/\/)\?(\\|\/)/, '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

/**
 * `herdr tab list` and `herdr agent list` stdout -> Map(normPath(agent cwd) -> [tab label, ...]).
 * The agent row gives cwd and tab_id; the tab row with that tab_id gives the label. One tab is listed once per path.
 * Returns null when either text is not herdr list JSON.
 */
export function tabLabelsByPath(tabText, agentText) {
  let tabs;
  let agents;
  try {
    tabs = JSON.parse(tabText).result.tabs;
    agents = JSON.parse(agentText).result.agents;
  } catch {
    return null;
  }
  if (!Array.isArray(tabs) || !Array.isArray(agents)) return null;
  const labelOf = new Map(tabs.map((t) => [t.tab_id, t.label]));
  const seen = new Map();
  for (const a of agents) {
    if (!a.cwd || !labelOf.has(a.tab_id)) continue;
    const key = normPath(a.cwd);
    if (!seen.has(key)) seen.set(key, new Map());
    seen.get(key).set(a.tab_id, labelOf.get(a.tab_id));
  }
  return new Map([...seen].map(([key, byTab]) => [key, [...byTab.values()]]));
}

/** Tab cell of one worktree path. '-' when herdr was not read (null) or no session runs in that path. */
export function tabCell(labels, wtPath) {
  const list = labels && labels.get(normPath(wtPath));
  return list ? list.join(',') : '-';
}

// ---- start time ----

const validDate = (d) => d instanceof Date && d.getTime() > 0;
const pad2 = (n) => String(n).padStart(2, '0');

/** Local time as `MM-DD HH:mm`. */
export function formatTime(d) {
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** `git reflog show --date=unix --format=%gd <ref>` -> Date of the last (oldest) entry, or null. */
export function parseReflogOldest(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim() !== '');
  const m = lines.length ? /@\{(\d+)\}\s*$/.exec(lines[lines.length - 1]) : null;
  return m ? new Date(Number(m[1]) * 1000) : null;
}

/**
 * Start cell. Original folder (root) -> '-'. Else the worktree admin folder birthtime,
 * else the oldest reflog entry of the branch, else '-'.
 */
export function startCell({ root, adminBirth, reflogOldest }) {
  if (root) return '-';
  if (validDate(adminBirth)) return formatTime(adminBirth);
  if (validDate(reflogOldest)) return formatTime(reflogOldest);
  return '-';
}

// ---- push, MR, status ----

/**
 * Pushed when refs/remotes/origin/<branch> exists (`origin.sha`) and the local branch is not ahead of it.
 * The upstream of `git status` is not used: before the first push it is origin/develop.
 */
export function isPushed(origin) {
  return Boolean(origin && origin.sha) && origin.ahead === 0;
}

/**
 * GitLab MR list -> the latest MR (updated_at, then iid) from `branch` to `base`.
 * null when there is none or no branch; undefined when the list is unknown (null: GitLab failed or not set).
 */
export function pickMr(mrs, branch, base = DEFAULT_BASE_BRANCH) {
  if (!branch) return null;
  if (!Array.isArray(mrs)) return undefined;
  const mine = mrs.filter((m) => m.source_branch === branch && m.target_branch === base);
  mine.sort((a, b) => (a.updated_at === b.updated_at ? b.iid - a.iid : a.updated_at < b.updated_at ? 1 : -1));
  return mine[0] || null;
}

/** MR cell: '?' unknown, '-' none, else `!<iid> <state>`. */
export function mrCell(mr) {
  if (mr === undefined) return '?';
  if (mr === null) return '-';
  return `!${mr.iid} ${mr.state}`;
}

/**
 * Status of one side, first match wins: merged MR whose sha is the local branch tip -> 끝,
 * opened MR -> MR 열림, pushed to origin/<branch> -> 푸시됨, else 진행.
 */
export function judgeStatus(side, origin, mr) {
  if (mr && mr.state === 'merged' && mr.sha === side.head) return STATUS.done;
  if (mr && mr.state === 'opened') return STATUS.mrOpen;
  if (isPushed(origin)) return STATUS.pushed;
  return STATUS.doing;
}

// ---- table ----

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/;

/** Terminal columns of a string: East Asian wide characters take 2. */
export function displayWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += WIDE.test(ch) ? 2 : 1;
  return w;
}

/**
 * pair-status rows + facts -> table lines (cells in HEADER order), web side before api side, absent sides skipped.
 * facts = { tabs: Map|null, mrs: { web, api } (MR list or null), sides: Map(path -> { origin, start }), baseBranch }.
 */
export function boardLines(rows, facts) {
  const lines = [];
  for (const row of rows) {
    for (const repo of ['web', 'api']) {
      const side = row[repo];
      if (!side) continue;
      const f = facts.sides.get(side.path) || {};
      const missing = isMissing(side);
      const mr = missing ? null : pickMr(facts.mrs[repo], side.branch, facts.baseBranch);
      lines.push([
        tabCell(facts.tabs, side.path),
        row.suffix === '' ? '(root)' : row.suffix,
        repo,
        side.branch || `(detached ${String(side.head || '').slice(0, 7)})`,
        f.start || '-',
        missing ? 'MISSING' : upstreamText(side),
        mrCell(mr),
        missing ? '-' : judgeStatus(side, f.origin, mr),
      ]);
    }
  }
  return lines;
}

/** Header + separator + lines, columns padded by display width and joined by two spaces. */
export function renderTable(header, lines) {
  const all = [header, ...lines];
  const widths = header.map((_, i) => Math.max(...all.map((l) => displayWidth(l[i]))));
  const fmt = (cells) => cells.map((c, i) => (i === cells.length - 1 ? c : c + ' '.repeat(widths[i] - displayWidth(c))))
    .join('  ').trimEnd();
  return [fmt(header), widths.map((w) => '-'.repeat(w)).join('  '), ...lines.map(fmt)].join('\n');
}

/** Local time as `HH:MM:SS`. */
export function formatClock(d) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Head line above the table (ASCII only), so a redraw shows even when no cell changed.
 * refreshed: Date of this frame. watchSec: null for one run. gitlabAt: Date of the last GitLab read, null before any or when not set.
 * gitlabFailed: repos ('web' / 'api') whose last read failed.
 * Example: `track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(api)`.
 */
export function headLine({ refreshed, watchSec, gitlabAt, gitlabFailed }) {
  const every = watchSec === null ? 'once' : `every ${watchSec}s`;
  let gitlab = '-';
  if (gitlabAt) gitlab = formatClock(gitlabAt) + (gitlabFailed.length ? ` FAILED(${gitlabFailed.join(',')})` : '');
  return `track-board | refreshed ${formatClock(refreshed)} | ${every} | gitlab ${gitlab}`;
}

/**
 * CLI args -> { watchSec }: null for one run, seconds for `--watch [sec]` (default 15); or { open: true } for `--open`.
 * Throws on anything else.
 */
export function parseArgs(argv) {
  if (argv.length === 0) return { watchSec: null };
  if (argv[0] === '--open' && argv.length === 1) return { open: true };
  if (argv[0] === '--watch' && argv.length <= 2) {
    if (argv.length === 1) return { watchSec: DEFAULT_WATCH_SEC };
    if (/^[1-9]\d*$/.test(argv[1])) return { watchSec: Number(argv[1]) };
  }
  throw new Error(`usage: track-board.mjs [--watch [seconds] | --open] (got: ${argv.join(' ')})`);
}

// ---- --open: the board pane ----

export const BOARD_TAB = '현황 칸';

/** Process table rows { pid, ppid, name, cmdline } below `rootPid`, nearest first. The root is not included. */
export function descendants(procs, rootPid) {
  const found = [];
  const seen = new Set([rootPid]);
  for (let level = [rootPid]; level.length;) {
    const next = procs.filter((p) => level.includes(p.ppid) && !seen.has(p.pid));
    next.forEach((p) => seen.add(p.pid));
    found.push(...next);
    level = next.map((p) => p.pid);
  }
  return found;
}

const isWatch = (p) => /^node(\.exe)?$/i.test(p.name) && /(^|[\s"'\\/])track-board\.mjs["']?\s+--watch(\s|$)/.test(p.cmdline || '');

/**
 * herdr panes -> what `--open` does. pane = { paneId, tabId, label (of its tab), agent (a coding agent holds it), procs (below its shell) }.
 * A pane whose shell runs the watch -> focus, whatever its tab is called. Else an idle shell in a BOARD_TAB tab -> rerun. Else create.
 * An agent's pane is never the board: a watch below it runs in the background, not on screen.
 */
export function planOpen(panes) {
  const shells = panes.filter((p) => !p.agent);
  const live = shells.find((p) => p.procs.some(isWatch));
  if (live) return { action: 'focus', tabId: live.tabId };
  const idle = shells.find((p) => p.label === BOARD_TAB && p.procs.length === 0);
  if (idle) return { action: 'rerun', tabId: idle.tabId, paneId: idle.paneId };
  return { action: 'create' };
}

/**
 * herdr workspace id for a new board tab: the one of the original web folder, else of the original api folder, else null.
 * A track's own workspace is not used: it is closed together with its worktree, and the board would close with it.
 */
export function pickWorkspace(workspaces, repos) {
  for (const root of [repos.web, repos.api]) {
    const hit = workspaces.find((w) => w.worktree && normPath(w.worktree.checkout_path) === normPath(root));
    if (hit) return hit.workspace_id;
  }
  return null;
}

/** Command line for the pane shell. This form reads the same in PowerShell and bash. */
export function boardCommand(cwd, script) {
  return `cd "${cwd}"; node "${script}" --watch`;
}

// ---- thin I/O layer ----

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    // timeout: a hung herdr or glab must not stop the watch loop; the call then counts as failed.
    execFile(cmd, args, { windowsHide: true, timeout: RUN_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, env: env || process.env }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

async function readTabs() {
  try {
    const [tabText, agentText] = await Promise.all([run('herdr', ['tab', 'list']), run('herdr', ['agent', 'list'])]);
    return tabLabelsByPath(tabText, agentText);
  } catch {
    return null;
  }
}

async function readMrs(host, project, query) {
  try {
    const list = JSON.parse(await run('glab', ['api', `projects/${project}/${query}`], { ...process.env, GITLAB_HOST: host }));
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

/** { sha, ahead } of refs/remotes/origin/<branch> against refs/heads/<branch>; sha null when that ref is absent. */
async function readOrigin(side) {
  if (!side.branch || isMissing(side)) return { sha: null, ahead: null };
  const ref = `refs/remotes/origin/${side.branch}`;
  const out = await git(side.path, ['for-each-ref', '--format=%(refname) %(objectname)', ref]);
  const hit = out.split(/\r?\n/).map((l) => l.split(' ')).find(([name]) => name === ref);
  if (!hit) return { sha: null, ahead: null };
  if (hit[1] === side.head) return { sha: hit[1], ahead: 0 };
  const n = await git(side.path, ['rev-list', '--count', `${ref}..refs/heads/${side.branch}`]);
  return { sha: hit[1], ahead: Number(n.trim()) };
}

const startCache = new Map();

async function readStart(side, root) {
  if (root || isMissing(side)) return '-';
  const key = `${side.path}\n${side.branch}`;
  if (!startCache.has(key)) {
    let adminBirth = null;
    let reflogOldest = null;
    try {
      adminBirth = (await stat((await git(side.path, ['rev-parse', '--absolute-git-dir'])).trim())).birthtime;
    } catch { /* fall back to reflog */ }
    if (!validDate(adminBirth) && side.branch) {
      try {
        reflogOldest = parseReflogOldest(await git(side.path, ['reflog', 'show', '--date=unix', '--format=%gd', `refs/heads/${side.branch}`]));
      } catch { /* start stays '-' */ }
    }
    startCache.set(key, startCell({ root: false, adminBirth, reflogOldest }));
  }
  return startCache.get(key);
}

async function frame(state, now, settings) {
  if (settings.gitlab && now - state.gitlabAt >= GITLAB_INTERVAL_MS) {
    state.gitlabAt = now;
    const { host, projects } = settings.gitlab;
    const query = mrQuery(settings.baseBranch);
    const [web, api] = await Promise.all([readMrs(host, projects.web, query), readMrs(host, projects.api, query)]);
    state.mrs = { web, api };
    state.gitlabFailed = ['web', 'api'].filter((r) => state.mrs[r] === null);
  }
  const [{ rows }, tabs] = await Promise.all([collectRows(), readTabs()]);
  const sides = new Map();
  await Promise.all(rows.flatMap((row) => ['web', 'api'].filter((r) => row[r]).map(async (r) => {
    const side = row[r];
    const [origin, start] = await Promise.all([readOrigin(side), readStart(side, row.suffix === '')]);
    sides.set(side.path, { origin, start });
  })));
  return renderTable(HEADER, boardLines(rows, { tabs, mrs: state.mrs, sides, baseBranch: settings.baseBranch }));
}

/** Head line + table of one frame. A failed frame still gets the head line, with the error under it. */
async function screen(state, watchSec, now, settings) {
  let body;
  try {
    body = await frame(state, now, settings);
  } catch (err) {
    body = `ERROR: ${err.message}`;
  }
  const gitlabAt = Number.isFinite(state.gitlabAt) ? new Date(state.gitlabAt) : null;
  return `${headLine({ refreshed: new Date(now), watchSec, gitlabAt, gitlabFailed: state.gitlabFailed })}\n${body}`;
}

/** `herdr <args>` -> `result` of its JSON, or null when it prints nothing. */
async function herdr(...args) {
  const out = await run('herdr', args);
  return out.trim() === '' ? null : JSON.parse(out).result;
}

// herdr `pane process-info` names only the shell while node runs in it (0.9.5 on Windows), so the OS table tells what runs.
const PROCESS_TABLE = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; '
  + 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress';

async function readProcesses() {
  const rows = JSON.parse(await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', PROCESS_TABLE]));
  return rows.map((r) => ({ pid: r.ProcessId, ppid: r.ParentProcessId, name: r.Name, cmdline: r.CommandLine }));
}

async function readPanes() {
  const [{ tabs }, { panes }, procs] = await Promise.all([herdr('tab', 'list'), herdr('pane', 'list'), readProcesses()]);
  const labelOf = new Map(tabs.map((t) => [t.tab_id, t.label]));
  return Promise.all(panes.map(async (p) => {
    const { process_info: info } = await herdr('pane', 'process-info', '--pane', p.pane_id);
    return {
      paneId: p.pane_id, tabId: p.tab_id, label: labelOf.get(p.tab_id), agent: Boolean(p.agent), procs: descendants(procs, info.shell_pid),
    };
  }));
}

/** Start the watch in an idle pane and wait until its process shows, so that the next `--open` finds it. */
async function startBoard(paneId, cwd) {
  const self = fileURLToPath(import.meta.url).replace(/\\/g, '/');
  await herdr('pane', 'run', paneId, boardCommand(cwd, self));
  // Not `pane wait-output`: on a rerun the last frame of the dead watch is still on screen and would match.
  const deadline = Date.now() + OPEN_WAIT_MS;
  while (planOpen(await readPanes()).action !== 'focus') {
    if (Date.now() > deadline) throw new Error(`the watch did not start in pane ${paneId}`);
  }
}

/** `--open`: one board pane for the user. Returns the line to print. */
async function openBoard() {
  if (process.env.HERDR_ENV !== '1') throw new Error('not inside herdr (HERDR_ENV is not 1)');
  // readProcesses reads the process table with PowerShell. Elsewhere, run --watch in a pane by hand.
  if (process.platform !== 'win32') throw new Error('--open runs on Windows only; run --watch in a herdr pane by hand');
  const repos = await findRepos();
  const plan = planOpen(await readPanes());
  if (plan.action === 'focus') {
    await herdr('tab', 'focus', plan.tabId);
    return `현황 칸이 이미 떠 있다. 그 탭으로 옮겼다(${plan.tabId}).`;
  }
  if (plan.action === 'rerun') {
    await herdr('tab', 'focus', plan.tabId);
    await startBoard(plan.paneId, repos.web);
    return `현황 칸 탭에서 다시 실행했다(${plan.tabId}).`;
  }
  const workspace = pickWorkspace((await herdr('workspace', 'list')).workspaces, repos);
  const made = await herdr('tab', 'create', ...(workspace ? ['--workspace', workspace] : []), '--cwd', repos.web, '--label', BOARD_TAB, '--focus');
  await startBoard(made.root_pane.pane_id, repos.web);
  return `현황 칸 탭을 새로 띄웠다(${made.tab.tab_id}).`;
}

async function main() {
  const { open, watchSec } = parseArgs(process.argv.slice(2));
  if (open) {
    try {
      console.log(await openBoard());
    } catch (err) {
      // execFile messages carry the command's stderr on further lines; --open reports one line.
      throw new Error(err.message.trim().replace(/\s*[\r\n]+\s*/g, ' '));
    }
    return;
  }
  const settings = boardSettings(readSettingsFile());
  const state = { gitlabAt: -Infinity, gitlabFailed: [], mrs: { web: null, api: null } };
  if (watchSec === null) {
    console.log(await screen(state, null, Date.now(), settings));
    return;
  }
  for (;;) {
    const started = Date.now();
    const text = await screen(state, watchSec, started, settings);
    process.stdout.write(`\x1b[2J\x1b[3J\x1b[H${text}\n`);
    // Fixed rate: the next frame starts watchSec after this one started, not after it ended.
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, watchSec * 1000 - (Date.now() - started))));
  }
}

const invoked = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (invoked) {
  main().then(() => process.exit(0), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
