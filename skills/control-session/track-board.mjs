#!/usr/bin/env node
// 트랙 현황판: 워크트리마다 한 줄(레포가 여럿이면 쪽마다 한 줄)에 herdr 탭 이름 · 시작 · 푸시 · MR · 상태를 보인다.
// 표 앞에 사용자가 할 일(「내 차례」)을 보인다. 그 규칙은 my-turn.mjs 에 있다.
// Read-only: local git through pair-status (no fetch), `herdr tab list` / `herdr agent list`,
// and one optional MR source: GitLab GET through `glab api`, or GitHub GET through the built-in fetch.
// Exception: `--open` creates or focuses a herdr tab and starts the watch in it. 작업 보드(board.mjs)의 --open 도 여기의 openTab 을 쓴다.
// Pure functions are exported; git, herdr, glab, network and file-system calls live in the outer layer only.
//
// 작업공간은 pair-status.mjs 와 같은 방법으로 고른다(settings.mjs). 여기서만 읽는 작업공간의 선택 키:
//   "gitlab": { "host": "<gitlab host>", "projects": { "<side>": <id>, ... } }
//   "github": { "repos": { "<side>": "<owner>/<repo>", ... } }
// 쪽마다 값이 하나씩 있어야 한다. Set at most one of gitlab / github; neither -> MR cells stay ?.
// GitHub token: env GITHUB_TOKEN (optional). Without it the calls are unauthenticated (public repos only).
import { execFile } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { myTurn, turnLines } from './my-turn.mjs';
import { collectRows, errorLines, turnState, upstreamText } from './pair-status.mjs';
import { isDirectRun } from './paths.mjs';
import { baseBranchOf, loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg } from './settings.mjs';
import { arrangeTracks, git, isMissing, judgeState, localDay, pad2, RUN_TIMEOUT_MS, soloStateText, STATE, stateText } from './track-state.mjs';

const MR_INTERVAL_MS = 60 * 1000;
// GitHub allows 60 unauthenticated requests per hour per IP. Two repos every 5 minutes use 24 of them.
// 레포가 더 많으면 그만큼 간격을 늘려 시간당 24회를 지킨다(mrIntervalMs).
const GITHUB_ANON_INTERVAL_MS = 5 * 60 * 1000;
const GITHUB_API = 'https://api.github.com';
const DEFAULT_WATCH_SEC = 15;
const OPEN_WAIT_MS = 15 * 1000;
const OPEN_POLL_MS = 250;

const TURN_MAX = 7;

export const MR_OPEN = 'MR 열림';
export const HEADER = ['탭 이름', '트랙', '레포', '브랜치', '시작', '커밋/푸시', 'MR', '상태'];

// ---- settings ----

const OWNER_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/**
 * 작업공간 -> { baseBranch, gitlab, github }. gitlab and github are null when the key is absent.
 * A malformed `gitlab` or `github` key is an error, so a typo does not hide every MR. Both keys set is an error.
 */
export function boardSettings(workspace) {
  const { gitlab: g, github: h } = workspace;
  const sides = workspace.repos.map((r) => r.side);
  const absent = (v) => v === undefined || v === null;
  if (!absent(g) && !absent(h)) throw new Error('settings: set "gitlab" or "github", not both');
  let gitlab = null;
  if (!absent(g)) {
    const has = (v) => (typeof v === 'string' && v !== '') || Number.isInteger(v);
    if (!has(g.host) || !g.projects || !sides.every((s) => has(g.projects[s]))) {
      throw new Error(`settings gitlab: needs "host" and "projects" with an id for each side: ${sides.join(', ')}`);
    }
    gitlab = { host: g.host, projects: Object.fromEntries(sides.map((s) => [s, String(g.projects[s])])) };
  }
  let github = null;
  if (!absent(h)) {
    if (!h.repos || !sides.every((s) => OWNER_REPO.test(h.repos[s]))) {
      throw new Error(`settings github: needs "repos" with "<owner>/<repo>" for each side: ${sides.join(', ')}`);
    }
    github = { repos: Object.fromEntries(sides.map((s) => [s, h.repos[s]])) };
  }
  return { baseBranch: baseBranchOf(workspace), gitlab, github };
}

/** GitLab API path tail: MRs to the base branch, latest updated first, first page only. */
export function mrQuery(baseBranch) {
  return `merge_requests?state=all&target_branch=${encodeURIComponent(baseBranch)}&order_by=updated_at&per_page=100`;
}

/** GitHub API path tail: PRs to the base branch, latest updated first, first page only. */
export function prQuery(baseBranch) {
  return `pulls?state=all&base=${encodeURIComponent(baseBranch)}&sort=updated&direction=desc&per_page=100`;
}

/** GitHub request headers. Authorization only when a token is given. */
export function githubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'session-kit-track-board',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Milliseconds between MR reads: longer for GitHub without a token, so the hourly limit is not used up. */
export function mrIntervalMs(settings, token) {
  if (!settings.github || token) return MR_INTERVAL_MS;
  return GITHUB_ANON_INTERVAL_MS * Math.max(1, Object.keys(settings.github.repos).length / 2);
}

/**
 * GitHub PR list -> the MR shape that pickMr, mrCell and judgeStatus read; null when it is not a list.
 * state: merged_at set -> merged, open -> opened, else closed. sha: the PR head commit.
 * A PR from a fork gets no source_branch, so a fork branch with the same name never matches a local branch.
 */
export function fromGithubPulls(list) {
  if (!Array.isArray(list)) return null;
  return list.map((p) => {
    const sameRepo = Boolean(p.head && p.head.repo && p.base && p.base.repo && p.head.repo.full_name === p.base.repo.full_name);
    return {
      iid: p.number,
      mark: '#',
      state: p.merged_at ? 'merged' : p.state === 'open' ? 'opened' : 'closed',
      sha: p.head ? p.head.sha : null,
      source_branch: sameRepo ? p.head.ref : null,
      target_branch: p.base ? p.base.ref : null,
      updated_at: p.updated_at,
      web_url: p.html_url,
    };
  });
}

// ---- herdr tab label ----

/** Path -> compare key: `\\?\` prefix dropped, backslashes to slashes, trailing slash dropped, lower case. */
export function normPath(p) {
  return String(p).replace(/^(\\\\|\/\/)\?(\\|\/)/, '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

/**
 * `herdr tab list` and `herdr agent list` stdout -> agent rows with the label of their tab. The tab row with the agent's tab_id gives it.
 * Rows without a known tab are dropped. Returns null when either text is not herdr list JSON.
 */
function labeledAgents(tabText, agentText) {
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
  return agents.filter((a) => labelOf.has(a.tab_id)).map((a) => ({ ...a, label: labelOf.get(a.tab_id) }));
}

/** herdr list JSON 두 개 -> Map(normPath(agent cwd) -> [tab label, ...]). One tab is listed once per path. null 이면 읽지 못했다. */
export function tabLabelsByPath(tabText, agentText) {
  const agents = labeledAgents(tabText, agentText);
  if (!agents) return null;
  const seen = new Map();
  for (const a of agents) {
    if (!a.cwd) continue;
    const key = normPath(a.cwd);
    if (!seen.has(key)) seen.set(key, new Map());
    seen.get(key).set(a.tab_id, a.label);
  }
  return new Map([...seen].map(([key, byTab]) => [key, [...byTab.values()]]));
}

/** herdr list JSON 두 개 -> Map(세션 id -> 탭 이름). null 이면 읽지 못했다. */
export function tabLabelsBySession(tabText, agentText) {
  const agents = labeledAgents(tabText, agentText);
  return agents && new Map(agents.filter((a) => a.agent_session?.value).map((a) => [a.agent_session.value, a.label]));
}

/** Tab cell of one worktree path. '-' when herdr was not read (null) or no session runs in that path. */
export function tabCell(labels, wtPath) {
  const list = labels && labels.get(normPath(wtPath));
  return list ? list.join(',') : '-';
}

// ---- start time ----

const validDate = (d) => d instanceof Date && d.getTime() > 0;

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

// ---- MR, status ----

/**
 * MR list (GitLab, or GitHub through fromGithubPulls) -> the latest MR (updated_at, then iid) from `branch` to `base`.
 * null when there is none or no branch; undefined when the list is unknown (null: the MR source failed or is not set).
 */
export function pickMr(mrs, branch, base = baseBranchOf({})) {
  if (!branch) return null;
  if (!Array.isArray(mrs)) return undefined;
  const mine = mrs.filter((m) => m.source_branch === branch && m.target_branch === base);
  mine.sort((a, b) => (a.updated_at === b.updated_at ? b.iid - a.iid : a.updated_at < b.updated_at ? 1 : -1));
  return mine[0] || null;
}

/** MR cell: '?' unknown, '-' none, else `!<iid> <state>` (GitLab) or `#<number> <state>` (GitHub). */
export function mrCell(mr) {
  if (mr === undefined) return '?';
  if (mr === null) return '-';
  return `${mr.mark || '!'}${mr.iid} ${mr.state}`;
}

const isMergedMr = (mr, side) => Boolean(mr) && mr.state === 'merged' && mr.sha === side.head;

/**
 * 한 쪽의 상태 단어: judgeState 의 상태에 MR 을 겹친 것이다. origin 은 judgeState 의 facts 다.
 * 병합된 MR 의 sha 가 브랜치 끝이면 병합됨이다. 커밋을 합쳐서(squash) 병합하면 git 만으로는 알 수 없다.
 * 열린 MR 은 상태가 푸시됨이나 진행일 때만 보인다.
 */
export function judgeStatus(side, origin, mr) {
  if (isMergedMr(mr, side)) return STATE.merged;
  const state = judgeState(side, origin);
  return mr && mr.state === 'opened' && [STATE.pushed, STATE.doing].includes(state) ? MR_OPEN : state;
}

/** collectRows 의 결과 -> myTurn 의 결과. 병합된 MR 만 상태에 겹친다. MR 이 열려 있어도 보내지 않은 변경이 있으면 진행이다. */
export function boardTurn(data, { mrs, baseBranch, today }) {
  const stateOf = (side, repo) => (isMergedMr(pickMr(mrs[repo], side.branch, baseBranch), side) ? STATE.merged : turnState(side));
  return myTurn(data, { today, stateOf });
}

// ---- table ----

const WIDE = /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]|\p{Emoji_Presentation}/u;

/** Terminal columns of a string: East Asian wide characters and emoji take 2. */
export function displayWidth(s) {
  let w = 0;
  for (const ch of String(s)) w += WIDE.test(ch) ? 2 : 1;
  return w;
}

/** 터미널 폭에 맞춰 자르고 `…` 을 붙인다. */
export function clip(line, columns) {
  if (displayWidth(line) <= columns) return line;
  let out = '';
  for (const ch of line) {
    if (displayWidth(out + ch) >= columns) break;
    out += ch;
  }
  return `${out}…`;
}

/** 표 앞에 놓을 「내 차례」 줄들. 한 번만 실행할 때는 줄이지도 자르지도 않는다. columns: 터미널 폭, 모르면 undefined. */
export function boardTurnLines(turn, { failed, watch, columns }) {
  if (!watch) return turnLines(turn, { failed });
  const lines = turnLines(turn, { failed, max: TURN_MAX });
  return columns ? lines.map((line) => clip(line, columns)) : lines;
}

/**
 * 원본 폴더의 상태 단어. 트랙이 아니라 git 으로 병합을 판정하지 않는다.
 * origin = { sha, ahead }: origin/<브랜치> 의 끝과, 그것보다 앞선 로컬 커밋 수. 읽지 못했으면 null.
 */
function rootStatus(side, origin, mr) {
  if (isMergedMr(mr, side)) return STATE.merged;
  if (mr && mr.state === 'opened') return MR_OPEN;
  if (!origin) return STATE.unknown;
  return origin.sha && origin.ahead === 0 ? STATE.pushed : STATE.doing;
}

function stateCell(row, side, origin, mr) {
  if (isMissing(side)) return '-';
  if (row.suffix === '') return rootStatus(side, origin, mr);
  return stateText(judgeStatus(side, origin || { unknown: true }, mr), side);
}

/**
 * pair-status 행 + facts -> 표의 줄(칸은 HEADER 순서). 쪽은 설정 순서이고 없는 쪽은 건너뛴다.
 * 트랙은 가닥 순서로 놓는다. 워크트리가 없는 트랙은 한 줄이다.
 * facts = { tabs: Map|null, mrs: { <쪽>: MR 목록 | null }, sides: Map(path -> { origin, start }), baseBranch, solos, streams }.
 * origin 은 트랙이면 judgeState 의 facts, 원본 폴더면 rootStatus 의 origin 이다.
 */
export function boardLines(rows, facts) {
  const sideLines = (row) => Object.entries(row.sides).filter(([, side]) => side).map(([repo, side]) => {
    const f = facts.sides.get(side.path) || {};
    const missing = isMissing(side);
    const mr = missing ? null : pickMr(facts.mrs[repo], side.branch, facts.baseBranch);
    return [
      tabCell(facts.tabs, side.path),
      row.suffix === '' ? '(root)' : row.suffix,
      repo,
      side.branch || `(detached ${String(side.head || '').slice(0, 7)})`,
      f.start || '-',
      missing ? 'MISSING' : upstreamText(side),
      mrCell(mr),
      stateCell(row, side, f.origin, mr),
    ];
  });
  const { roots, groups } = arrangeTracks(rows, facts.solos || [], facts.streams);
  return [...roots, ...groups.flatMap((g) => g.items)]
    .flatMap((item) => (item.sides ? sideLines(item) : [['-', item.name, '-', '-', '-', '-', '-', soloStateText(item)]]));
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
 * refreshed: Date of this frame. watchSec: null for one run. source: 'gitlab', 'github', or null when none is set (then only `-`).
 * mrAt: Date of the last MR read, null before any or when not set. mrFailed: 마지막 읽기가 실패한 쪽 이름들.
 * Example: `track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(api)`.
 */
export function headLine({ refreshed, watchSec, source, mrAt, mrFailed }) {
  const every = watchSec === null ? 'once' : `every ${watchSec}s`;
  let read = '-';
  if (mrAt) read = formatClock(mrAt) + (mrFailed.length ? ` FAILED(${mrFailed.join(',')})` : '');
  const mr = source ? `${source} ${read}` : '-';
  return `track-board | refreshed ${formatClock(refreshed)} | ${every} | ${mr}`;
}

/**
 * CLI args(`--workspace` 를 뗀 것) -> { watchSec }: null for one run, seconds for `--watch [sec]` (default 15); or { open: true } for `--open`.
 * Throws on anything else.
 */
export function parseArgs(argv) {
  if (argv.length === 0) return { watchSec: null };
  if (argv[0] === '--open' && argv.length === 1) return { open: true };
  if (argv[0] === '--watch' && argv.length <= 2) {
    if (argv.length === 1) return { watchSec: DEFAULT_WATCH_SEC };
    if (/^[1-9]\d*$/.test(argv[1])) return { watchSec: Number(argv[1]) };
  }
  throw new Error(`usage: track-board.mjs [--watch [seconds] | --open] [--workspace <name>] (got: ${argv.join(' ')})`);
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

const NAME_ARG = String.raw`--workspace\s+(?:"([^"]*)"|(\S+))`;
const THIS_BOARD = { tab: BOARD_TAB, script: 'track-board.mjs' };

/** 이 작업공간에서 script 를 되풀이하는 프로세스면 true. 손으로 띄워 이름이 없는 watch 는 어느 작업공간인지 알 수 없어 맞는 것으로 본다. pid(이 작업공간의 watch 의 번호. 모르면 null)를 주면 그 번호일 때만 맞다. */
function isWatch(p, workspaceName, { script, pid }) {
  const cmdline = p.cmdline || '';
  const watch = new RegExp(String.raw`(?:^|[\s"'\\/])${script.replaceAll('.', '\\.')}["']?(?:\s+${NAME_ARG})?\s+--watch(?:\s|$)`);
  if (!/^node(\.exe)?$/i.test(p.name) || !watch.test(cmdline)) return false;
  const named = new RegExp(String.raw`\s${NAME_ARG}`).exec(cmdline);
  if (!named) return pid === undefined || p.pid === pid;
  return (named[1] ?? named[2]) === workspaceName;
}

/**
 * herdr panes -> what `--open` does. pane = { paneId, tabId, label (of its tab), agent (a coding agent holds it), procs (below its shell) }.
 * A pane whose shell runs the watch of `script` -> focus, whatever its tab is called. Else an idle shell in a tab named `tab` -> rerun. Else create.
 * An agent's pane is never the board: a watch below it runs in the background, not on screen.
 */
export function planOpen(panes, workspaceName, { tab, ...watch } = THIS_BOARD) {
  const shells = panes.filter((p) => !p.agent);
  const live = shells.find((p) => p.procs.some((proc) => isWatch(proc, workspaceName, watch)));
  if (live) return { action: 'focus', tabId: live.tabId };
  const idle = shells.find((p) => p.label === tab && p.procs.length === 0);
  if (idle) return { action: 'rerun', tabId: idle.tabId, paneId: idle.paneId };
  return { action: 'create' };
}

/**
 * 새 현황 칸 탭을 둘 herdr workspace id: 원본 레포 폴더의 것을 설정 순서로 찾고, 없으면 null. repos = { <쪽>: 원본 폴더 }.
 * A track's own workspace is not used: it is closed together with its worktree, and the board would close with it.
 */
export function pickWorkspace(workspaces, repos) {
  for (const root of Object.values(repos)) {
    const hit = workspaces.find((w) => w.worktree && normPath(w.worktree.checkout_path) === normPath(root));
    if (hit) return hit.workspace_id;
  }
  return null;
}

/** Command line for the pane shell. This form reads the same in PowerShell and bash. 이름을 넘겨 부른 쪽과 같은 작업공간을 띄운다. */
export function boardCommand(cwd, script, workspaceName) {
  return `cd "${cwd}"; node "${script}" --watch --workspace "${workspaceName}"`;
}

// ---- thin I/O layer ----

export function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    // timeout: a hung herdr or glab must not stop the watch loop; the call then counts as failed.
    execFile(cmd, args, { windowsHide: true, timeout: RUN_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, env: env || process.env }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout);
    });
  });
}

/** herdr 의 탭과 세션. read 는 tabLabelsByPath 또는 tabLabelsBySession 이다. herdr 가 없거나 실패하면 null. */
export async function readTabs(read) {
  try {
    return read(...await Promise.all([run('herdr', ['tab', 'list']), run('herdr', ['agent', 'list'])]));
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

// The token goes only into the request header. Errors are not printed, so it cannot reach the screen.
async function readPulls(repo, query, token) {
  try {
    const res = await fetch(`${GITHUB_API}/repos/${repo}/${query}`, {
      headers: githubHeaders(token), signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
    });
    return res.ok ? fromGithubPulls(await res.json()) : null;
  } catch {
    return null;
  }
}

/** 설정한 MR 원천에서 읽은 { <쪽>: MR 목록 }. a list is null when its read failed. */
async function readMrLists(settings, token) {
  const [ids, read] = settings.github
    ? [settings.github.repos, (repo) => readPulls(repo, prQuery(settings.baseBranch), token)]
    : [settings.gitlab.projects, (project) => readMrs(settings.gitlab.host, project, mrQuery(settings.baseBranch))];
  return Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([side, id]) => [side, await read(id)])));
}

/** 아직 MR 을 읽지 않은 상태: { mrAt: 마지막에 읽은 때, mrs: { <쪽>: MR 목록 | null }, mrFailed: 읽지 못한 쪽 }. */
export const noMrs = () => ({ mrAt: -Infinity, mrFailed: [], mrs: {} });

/** 읽을 때가 됐으면 MR 을 다시 읽어 state 에 넣는다. MR 원천을 설정하지 않았으면 아무것도 하지 않는다. */
export async function refreshMrs(state, settings, now) {
  const token = process.env.GITHUB_TOKEN;
  if (!(settings.gitlab || settings.github) || now - state.mrAt < mrIntervalMs(settings, token)) return;
  state.mrAt = now;
  state.mrs = await readMrLists(settings, token);
  state.mrFailed = Object.keys(state.mrs).filter((r) => state.mrs[r] === null);
}

/** 원본 폴더의 { sha, ahead }: refs/remotes/origin/<브랜치> 의 끝과 앞선 로컬 커밋 수. 그 ref 가 없으면 sha 가 null 이다. 레포를 읽지 못했으면 null. */
async function readOrigin(side) {
  if (side.branch && side.facts.sha === undefined) return null;
  const sha = side.facts.sha ?? null;
  if (sha === null || sha === side.head) return { sha, ahead: sha && 0 };
  const n = await git(side.path, ['rev-list', '--count', `${sha}..${side.head}`]);
  return { sha, ahead: Number(n.trim()) };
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

async function frame(state, watch, now, workspace, settings) {
  await refreshMrs(state, settings, now);
  const [data, tabs] = await Promise.all([collectRows(workspace), readTabs(tabLabelsByPath)]);
  const { rows, solos, errors } = data;
  const failed = errors.length > 0;
  const sides = new Map();
  await Promise.all(rows.flatMap((row) => Object.values(row.sides).filter(Boolean).map(async (side) => {
    const root = row.suffix === '';
    const [origin, start] = await Promise.all([root ? readOrigin(side) : side.facts, readStart(side, root)]);
    sides.set(side.path, { origin, start });
  })));
  const turn = boardTurn(data, { mrs: state.mrs, baseBranch: settings.baseBranch, today: localDay(new Date(now)) });
  const facts = { tabs, mrs: state.mrs, sides, baseBranch: settings.baseBranch, solos, streams: workspace.streams };
  return {
    body: [
      ...boardTurnLines(turn, { failed, watch, columns: process.stdout.columns }),
      renderTable(HEADER, boardLines(rows, facts)),
      ...errorLines(errors),
    ].join('\n'),
    failed,
  };
}

/** 한 화면 -> { text: 머리 줄 + 「내 차례」 + 표, failed }. A failed frame still gets the head line, with the error under it. */
async function screen(state, watchSec, now, workspace, settings) {
  const { body, failed } = await frame(state, watchSec !== null, now, workspace, settings)
    .catch((err) => ({ body: `ERROR: ${err.message}`, failed: true }));
  const mrAt = Number.isFinite(state.mrAt) ? new Date(state.mrAt) : null;
  const source = settings.github ? 'github' : settings.gitlab ? 'gitlab' : null;
  return { text: `${headLine({ refreshed: new Date(now), watchSec, source, mrAt, mrFailed: state.mrFailed })}\n${body}`, failed };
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

/**
 * `--open`: one pane that runs `<script> --watch` -> { action, tabId } (action as in planOpen).
 * kind = { tab, script (a file of this folder), pid (isWatch), focus: false 면 사용자의 초점을 옮기지 않는다, started(): 띄운 것이 돌기 시작했나. 없으면 프로세스가 보일 때까지 기다린다 }.
 */
export async function openTab(workspace, kind) {
  try {
    return await openPane(workspace, kind);
  } catch (err) {
    // execFile messages carry the command's stderr on further lines; --open reports one line.
    throw new Error(err.message.trim().replace(/\s*[\r\n]+\s*/g, ' '));
  }
}

async function openPane(workspace, kind) {
  if (process.env.HERDR_ENV !== '1') throw new Error('not inside herdr (HERDR_ENV is not 1)');
  // readProcesses reads the process table with PowerShell. Elsewhere, run --watch in a pane by hand.
  if (process.platform !== 'win32') throw new Error('--open runs on Windows only; run --watch in a herdr pane by hand');
  const repos = repoPaths(workspace);
  const [firstRepo = workspace.root] = Object.values(repos);
  const { action, tabId, paneId } = planOpen(await readPanes(), workspace.name, kind);
  if (action !== 'create' && kind.focus) await herdr('tab', 'focus', tabId);
  if (action === 'focus') return { action, tabId };

  /** Start the watch in an idle pane and wait until it runs, so that the next `--open` finds it. */
  const start = async (pane) => {
    const script = fileURLToPath(new URL(kind.script, import.meta.url)).replace(/\\/g, '/');
    await herdr('pane', 'run', pane, boardCommand(firstRepo, script, workspace.name));
    // Not `pane wait-output`: on a rerun the last frame of the dead watch is still on screen and would match.
    const started = kind.started ?? (async () => planOpen(await readPanes(), workspace.name, kind).action === 'focus');
    for (const deadline = Date.now() + OPEN_WAIT_MS; !await started();) {
      if (Date.now() > deadline) throw new Error(`the watch did not start in pane ${pane}`);
      await new Promise((resolve) => setTimeout(resolve, OPEN_POLL_MS));
    }
  };
  if (action === 'rerun') {
    await start(paneId);
    return { action, tabId };
  }
  const herdrId = pickWorkspace((await herdr('workspace', 'list')).workspaces, repos);
  const made = await herdr('tab', 'create', ...(herdrId ? ['--workspace', herdrId] : []), '--cwd', firstRepo, '--label', kind.tab, kind.focus ? '--focus' : '--no-focus');
  await start(made.root_pane.pane_id);
  return { action, tabId: made.tab.tab_id };
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  const { open, watchSec } = parseArgs(rest);
  const workspace = loadWorkspace(name);
  if (workspace.repos.length === 0) {
    const { solos, decisions, errors } = await collectRows(workspace);
    if (solos.length + decisions.length + errors.length === 0) {
      console.log(noRepoLine(workspace));
      return 0;
    }
  }
  if (open) {
    const { action, tabId } = await openTab(workspace, { ...THIS_BOARD, focus: true });
    console.log({
      focus: `현황 칸이 이미 떠 있다. 그 탭으로 옮겼다(${tabId}).`, rerun: `현황 칸 탭에서 다시 실행했다(${tabId}).`, create: `현황 칸 탭을 새로 띄웠다(${tabId}).`,
    }[action]);
    return 0;
  }
  const settings = boardSettings(workspace);
  const state = noMrs();
  if (watchSec === null) {
    const { text, failed } = await screen(state, null, Date.now(), workspace, settings);
    console.log(text);
    return failed ? 1 : 0;
  }
  for (;;) {
    const started = Date.now();
    const { text } = await screen(state, watchSec, started, workspace, settings);
    process.stdout.write(`\x1b[2J\x1b[3J\x1b[H${text}\n`);
    // Fixed rate: the next frame starts watchSec after this one started, not after it ended.
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, watchSec * 1000 - (Date.now() - started))));
  }
}

if (isDirectRun(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
