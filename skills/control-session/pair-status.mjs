#!/usr/bin/env node
// FE/BE worktree pair status. Read-only git, no fetch, ASCII output.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// Settings (first match wins, per key):
//   1. env SESSION_KIT_WORKSPACE / SESSION_KIT_FE_REPO / SESSION_KIT_BE_REPO
//   2. JSON file: env SESSION_KIT_CONFIG, else session-kit.config.json next to this script
//      { "workspace": "<absolute folder that holds both repos>", "feRepo": "<app>-web", "beRepo": "<app>-api" }
//   3. defaults below (examples only; set your own values)
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULTS = {
  workspace: path.join(os.homedir(), 'workspace'),
  feRepo: 'myapp-web',
  beRepo: 'myapp-api',
};

const CONFIG_KEYS = { workspace: 'SESSION_KIT_WORKSPACE', feRepo: 'SESSION_KIT_FE_REPO', beRepo: 'SESSION_KIT_BE_REPO' };

/** The JSON settings file as an object: env SESSION_KIT_CONFIG, else next to this script. Missing -> {}; broken -> error. */
export function readSettingsFile(env = process.env) {
  const file = env.SESSION_KIT_CONFIG || path.join(path.dirname(fileURLToPath(import.meta.url)), 'session-kit.config.json');
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw new Error(`settings file ${file}: ${err.message}`);
    return {};
  }
}

/** Settings from env, then the JSON file, then DEFAULTS. A missing file is fine; a broken file is an error. */
export function loadSettings(env = process.env) {
  const fromFile = readSettingsFile(env);
  const out = {};
  for (const [key, envName] of Object.entries(CONFIG_KEYS)) out[key] = env[envName] || fromFile[key] || DEFAULTS[key];
  return out;
}

/** Repo folders for the two sides: web = FE repo, api = BE repo. */
export function repoPaths(settings) {
  return {
    web: path.join(settings.workspace, settings.feRepo),
    api: path.join(settings.workspace, settings.beRepo),
  };
}

// Fixed flag order in output. Row-level codes first, then side-level codes.
export const FLAG_ORDER = ['MISMATCH', 'UNPAIRED', 'MISSING', 'DETACHED', 'DIRTY', 'UNPUSHED', 'BEHIND', 'BLOCKED', 'DECIDE'];

// Folder suffix prefixes of single-repo tracks (planning track, test session): one repo only, so no UNPAIRED.
export const SINGLE_REPO_PREFIXES = ['plan-', 'test-'];

/** True when the suffix names a single-repo track (`plan-<topic>` or `test-<topic>`). */
export function isSingleRepoTrack(suffix) {
  return SINGLE_REPO_PREFIXES.some((prefix) => suffix.startsWith(prefix));
}

/** True when a task row is a pending user decision: status blocked and task cell starts with `D<number>`. */
export function isPendingDecision(taskCell, statusKey) {
  return statusKey === 'blocked' && /^D\d+/.test(taskCell);
}

// Task status words of the progress file (PROGRESS_TEMPLATE.md) -> count key.
export const PROGRESS_STATUS = { '완료': 'done', '진행': 'doing', '막힘': 'blocked', '대기': 'waiting' };

/** Markdown table row -> trimmed cells. `\|` inside a cell is text, not a column break. */
function tableCells(line) {
  return line.trim().replace(/\\\|/g, '\u0000').replace(/^\|/, '').replace(/\|$/, '')
    .split('|').map((c) => c.replace(/\u0000/g, '|').trim());
}

/**
 * First table under `## 태스크` -> { done, doing, blocked, waiting, decide, total }.
 * `decide` counts rows where isPendingDecision(`태스크` cell, status) holds; 0 when the `태스크` column is absent.
 * Returns null (unparsed) when the section, the table, or its `상태` column is absent,
 * when a row has a different cell count, or when a status is not a known word.
 * A trailing parenthesis on the status is ignored: `막힘(승인 필요)` counts as blocked.
 */
export function parseProgressTable(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === '## 태스크');
  if (start < 0) return null;
  const counts = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: 0 };
  let header = null;
  let col = -1;
  let taskCol = -1;
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim();
    if (/^#{1,2}\s/.test(line)) break;
    if (!line.startsWith('|')) {
      if (header) break;
      continue;
    }
    const cells = tableCells(line);
    if (!header) {
      header = cells;
      col = header.indexOf('상태');
      taskCol = header.indexOf('태스크');
      if (col < 0) return null;
      continue;
    }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (cells.length !== header.length) return null;
    const key = PROGRESS_STATUS[cells[col].replace(/\s*\(.*\)$/, '')];
    if (!key) return null;
    counts[key] += 1;
    counts.total += 1;
    if (taskCol >= 0 && isPendingDecision(cells[taskCol], key)) counts.decide += 1;
  }
  return header ? counts : null;
}

/** One progress entry { file, counts|null } as an ASCII line (non-ASCII file name chars -> '?'). */
export function formatProgress(entry) {
  const name = entry.file.replace(/[^\x20-\x7e]/g, '?');
  const c = entry.counts;
  if (!c) return `progress: ${name} unparsed`;
  return `progress: ${name} done ${c.done}/${c.total}, doing ${c.doing}, blocked ${c.blocked}, waiting ${c.waiting}, decide ${c.decide}`;
}

/** `git worktree list --porcelain` -> [{ path, head, branch, detached, prunable }] */
export function parseWorktreePorcelain(text) {
  const list = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    if (raw === '') { if (cur) list.push(cur); cur = null; continue; }
    const sp = raw.indexOf(' ');
    const key = sp < 0 ? raw : raw.slice(0, sp);
    const val = sp < 0 ? '' : raw.slice(sp + 1);
    if (key === 'worktree') {
      if (cur) list.push(cur);
      cur = { path: val, head: null, branch: null, detached: false, prunable: false };
    } else if (cur) {
      if (key === 'HEAD') cur.head = val;
      else if (key === 'branch') cur.branch = val.replace(/^refs\/heads\//, '');
      else if (key === 'detached') cur.detached = true;
      else if (key === 'prunable') cur.prunable = true;
    }
  }
  if (cur) list.push(cur);
  return list;
}

const baseName = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop();

/** Folder `<repo>` -> '', `<repo>-<sfx>` -> '<sfx>', anything else -> its folder name. */
export function suffixOf(wtPath, repoName) {
  const base = baseName(wtPath);
  if (base === repoName) return '';
  if (base.startsWith(repoName + '-')) return base.slice(repoName.length + 1);
  return base;
}

/** Pair two parsed worktree lists by suffix. First entry of each list is the main worktree. */
export function pairWorktrees(webList, apiList) {
  const rows = new Map();
  const add = (side, list) => {
    if (list.length === 0) return;
    const repoName = baseName(list[0].path);
    for (const wt of list) {
      const sfx = suffixOf(wt.path, repoName);
      if (!rows.has(sfx)) rows.set(sfx, { suffix: sfx, web: null, api: null });
      rows.get(sfx)[side] = wt;
    }
  };
  add('web', webList);
  add('api', apiList);
  return [...rows.values()].sort((a, b) => (a.suffix < b.suffix ? -1 : a.suffix > b.suffix ? 1 : 0));
}

/** `git status --porcelain=v2 --branch` -> { modified, untracked, upstream, ahead, behind } */
export function parseStatusV2(text) {
  const st = { modified: 0, untracked: 0, upstream: null, ahead: null, behind: null };
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('# branch.upstream ')) st.upstream = line.slice('# branch.upstream '.length);
    else if (line.startsWith('# branch.ab ')) {
      const m = /^# branch\.ab \+(\d+) -(\d+)/.exec(line);
      if (m) { st.ahead = Number(m[1]); st.behind = Number(m[2]); }
    } else if (/^[12u] /.test(line)) st.modified += 1;
    else if (line.startsWith('? ')) st.untracked += 1;
  }
  return st;
}

export const isMissing = (side) => side.prunable || side.exists === false;

/**
 * Flags for one side. `side` = worktree entry merged with status fields
 * ({ modified, untracked, upstream, ahead, behind }), optional `exists`,
 * and optional `progress` ([{ file, counts|null }]).
 * ahead === null means no upstream, or upstream ref gone locally.
 */
export function sideFlags(side) {
  if (!side) return [];
  if (isMissing(side)) return ['MISSING'];
  const flags = [];
  if (side.detached) flags.push('DETACHED');
  if (side.modified + side.untracked > 0) flags.push('DIRTY');
  if (!side.detached) {
    if (side.ahead === null || side.ahead > 0) flags.push('UNPUSHED');
    if (side.behind > 0) flags.push('BEHIND');
  }
  if ((side.progress || []).some((p) => p.counts && p.counts.blocked > 0)) flags.push('BLOCKED');
  if ((side.progress || []).some((p) => p.counts && p.counts.decide > 0)) flags.push('DECIDE');
  return flags;
}

/** 'Y' same branch name, 'N' different, '-' not comparable (one side absent or detached). */
export function sameBranch(row) {
  if (!row.web || !row.api || !row.web.branch || !row.api.branch) return '-';
  return row.web.branch === row.api.branch ? 'Y' : 'N';
}

/** Row flags: CODE when on both sides or row-level, CODE:web / CODE:api when on one side. A `plan-` row never gets UNPAIRED. */
export function rowFlags(row) {
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if ((!row.web || !row.api) && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', row.web ? 'UNPAIRED:web' : 'UNPAIRED:api');
  const web = new Set(sideFlags(row.web));
  const api = new Set(sideFlags(row.api));
  for (const code of FLAG_ORDER) {
    if (web.has(code) && api.has(code)) found.set(code, code);
    else if (web.has(code)) found.set(code, code + ':web');
    else if (api.has(code)) found.set(code, code + ':api');
  }
  const out = FLAG_ORDER.filter((c) => found.has(c)).map((c) => found.get(c));
  return out.length ? out : ['OK'];
}

export function upstreamText(side) {
  if (side.detached) return '-';
  if (side.ahead !== null) return `+${side.ahead}/-${side.behind}`;
  return side.upstream ? 'gone' : 'no-up';
}

/** One side as `branch m/u ab date`. */
export function formatSide(side) {
  if (!side) return '-';
  const name = side.branch || `(detached ${String(side.head || '').slice(0, 7)})`;
  if (isMissing(side)) return `${name} MISSING`;
  return `${name} ${side.modified}/${side.untracked} ${upstreamText(side)} ${side.date || '?'}`;
}

export function formatReport(rows, counts) {
  const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
  const lines = [
    'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
    `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees web ${counts.web}, api ${counts.api}`,
  ];
  for (const r of rows) {
    lines.push(`${r.suffix === '' ? '(root)' : r.suffix} same=${sameBranch(r)} ${rowFlags(r).join(',')}`);
    for (const sideName of ['web', 'api']) {
      lines.push(`  ${sideName}: ${formatSide(r[sideName])}`);
      for (const p of (r[sideName] && r[sideName].progress) || []) lines.push(`    ${formatProgress(p)}`);
    }
  }
  return lines.join('\n');
}

// ---- thin git layer ----

export function git(cwd, args) {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', cwd, ...args], {
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    }, (err, stdout, stderr) => {
      if (err) reject(new Error(`git -C ${cwd} ${args.join(' ')}: ${(stderr || err.message).trim().split(/\r?\n/)[0]}`));
      else resolve(stdout);
    });
  });
}

/** `<worktree>/docs/plans/*.progress.md` from the file system (not git), sorted by name. */
async function readProgress(wtPath) {
  const dir = path.join(wtPath, 'docs', 'plans');
  let names;
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const files = names.filter((n) => n.endsWith('.progress.md')).sort();
  return Promise.all(files.map(async (file) => ({
    file,
    counts: parseProgressTable(await readFile(path.join(dir, file), 'utf8')),
  })));
}

async function enrich(wt) {
  const exists = existsSync(wt.path);
  const side = { ...wt, exists, modified: 0, untracked: 0, upstream: null, ahead: null, behind: null, date: null, progress: [] };
  if (isMissing(side)) return side;
  const [status, date, progress] = await Promise.all([
    git(wt.path, ['status', '--porcelain=v2', '--branch']),
    git(wt.path, ['log', '-1', '--format=%cs']),
    readProgress(wt.path),
  ]);
  return { ...side, ...parseStatusV2(status), date: date.trim(), progress };
}

/** Main repo folders { web, api } from the settings. */
export async function findRepos() {
  return repoPaths(loadSettings());
}

/** Worktrees of both repos, enriched and paired -> { rows, counts: { web, api } }. */
export async function collectRows() {
  const repos = await findRepos();
  const [webText, apiText] = await Promise.all([
    git(repos.web, ['worktree', 'list', '--porcelain']),
    git(repos.api, ['worktree', 'list', '--porcelain']),
  ]);
  const webList = parseWorktreePorcelain(webText);
  const apiList = parseWorktreePorcelain(apiText);
  const [webSides, apiSides] = await Promise.all([
    Promise.all(webList.map(enrich)),
    Promise.all(apiList.map(enrich)),
  ]);
  return { rows: pairWorktrees(webSides, apiSides), counts: { web: webList.length, api: apiList.length } };
}

async function main() {
  const { rows, counts } = await collectRows();
  console.log(formatReport(rows, counts));
}

const invoked = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (invoked) {
  main().then(() => process.exit(0), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
