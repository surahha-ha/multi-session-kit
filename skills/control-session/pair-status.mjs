#!/usr/bin/env node
// 작업공간 레포들의 워크트리 현황. git 은 읽기만 하고 fetch 하지 않는다. 레포가 있으면 출력은 ASCII 다.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// 사용: pair-status.mjs [--workspace <이름>]. 이름이 없으면 지금 폴더로 고른다. 설정 꼴은 settings.mjs 머리 주석에 있다.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { isDirectRun } from './paths.mjs';
import { loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg } from './settings.mjs';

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

/**
 * { <쪽>: 워크트리 목록 } 을 끝 이름으로 묶는다 -> [{ suffix, sides: { <쪽>: 워크트리 | null } }].
 * 각 목록의 첫 항목이 원본 워크트리다.
 */
export function pairWorktrees(lists) {
  const rows = new Map();
  const none = Object.fromEntries(Object.keys(lists).map((side) => [side, null]));
  for (const [side, list] of Object.entries(lists)) {
    if (list.length === 0) continue;
    const repoName = baseName(list[0].path);
    for (const wt of list) {
      const sfx = suffixOf(wt.path, repoName);
      if (!rows.has(sfx)) rows.set(sfx, { suffix: sfx, sides: { ...none } });
      rows.get(sfx).sides[side] = wt;
    }
  }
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

/** 브랜치가 있는 쪽끼리 비교한다. 'Y' 모두 같다, 'N' 다른 것이 있다, '-' 비교할 쪽이 둘이 안 된다(없음 · detached). */
export function sameBranch(row) {
  const branches = Object.values(row.sides).map((s) => s && s.branch).filter(Boolean);
  if (branches.length < 2) return '-';
  return new Set(branches).size === 1 ? 'Y' : 'N';
}

/**
 * 행 플래그. 모든 쪽에 있으면 CODE, 일부에만 있으면 CODE:<쪽>(여럿이면 CODE:<쪽>+<쪽>).
 * UNPAIRED 는 레포가 둘 이상인데 한 쪽에만 있을 때다. `plan-` · `test-` 행에는 붙이지 않는다.
 */
export function rowFlags(row) {
  const names = Object.keys(row.sides);
  const present = names.filter((n) => row.sides[n]);
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if (names.length > 1 && present.length === 1 && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', `UNPAIRED:${present[0]}`);
  const flags = new Map(names.map((n) => [n, sideFlags(row.sides[n])]));
  for (const code of FLAG_ORDER) {
    const on = names.filter((n) => flags.get(n).includes(code));
    if (on.length > 0) found.set(code, on.length === names.length ? code : `${code}:${on.join('+')}`);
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

/** counts = { <쪽>: 워크트리 수 }. */
export function formatReport(rows, counts) {
  const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
  const lines = [
    'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
    `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees ${Object.entries(counts).map(([side, n]) => `${side} ${n}`).join(', ')}`,
  ];
  for (const r of rows) {
    lines.push(`${r.suffix === '' ? '(root)' : r.suffix} same=${sameBranch(r)} ${rowFlags(r).join(',')}`);
    for (const [sideName, side] of Object.entries(r.sides)) {
      lines.push(`  ${sideName}: ${formatSide(side)}`);
      for (const p of (side && side.progress) || []) lines.push(`    ${formatProgress(p)}`);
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

/** 작업공간 모든 레포의 워크트리를 읽어 묶는다 -> { rows, counts: { <쪽>: 워크트리 수 } }. */
export async function collectRows(workspace) {
  const entries = await Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => {
    const list = parseWorktreePorcelain(await git(repo, ['worktree', 'list', '--porcelain']));
    return [side, await Promise.all(list.map(enrich))];
  }));
  return {
    rows: pairWorktrees(Object.fromEntries(entries)),
    counts: Object.fromEntries(entries.map(([side, list]) => [side, list.length])),
  };
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  if (rest.length > 0) throw new Error(`usage: pair-status.mjs [--workspace <name>] (got: ${rest.join(' ')})`);
  const workspace = loadWorkspace(name);
  if (workspace.repos.length === 0) {
    console.log(noRepoLine(workspace));
    return;
  }
  const { rows, counts } = await collectRows(workspace);
  console.log(formatReport(rows, counts));
}

if (isDirectRun(import.meta.url)) {
  main().then(() => process.exit(0), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
