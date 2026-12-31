#!/usr/bin/env node
// 작업공간의 트랙 현황. git 은 읽기만 하고 fetch 하지 않는다. 종류 · 가닥 · 상태의 규칙은 track-state.mjs 에 있다.
// 맨 위에 사용자가 할 일(「내 차례」)을 보인다. 그 규칙은 my-turn.mjs 에 있다.
// 레포 하나가 실패해도 나머지를 보인다. 실패한 레포는 끝에 `ERROR:` 줄로 적고 종료코드 1 로 끝난다.
// Pure functions (parse, pair, flags, format) are exported; git calls and file reads live in the outer layer only.
//
// 사용: pair-status.mjs [--workspace <이름>]. 이름이 없으면 지금 폴더로 고른다. 설정 꼴은 settings.mjs 머리 주석에 있다.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { countOpenChecks, myTurn, parseDecisions, parseRequirements, turnLines } from './my-turn.mjs';
import { isDirectRun } from './paths.mjs';
import { baseBranchOf, loadWorkspace, noRepoLine, repoPaths, takeWorkspaceArg, tracksDir } from './settings.mjs';
import {
  arrangeTracks, factsOf, fetchedText, git, hideCode, isDirty, isMissing, isUpstreamGone, judgeState, KIND_BY_PREFIX, leftoverBranches, localDay, parseMeta,
  plain, readRefs, readRepoState, rowTrack, sectionTable, soloTrack, STATE, stateLine, trackText,
} from './track-state.mjs';

// Fixed flag order in output. Row-level codes first, then side-level codes.
export const FLAG_ORDER = ['MISMATCH', 'UNPAIRED', 'MISSING', 'DETACHED', 'DIRTY', 'UNPUSHED', 'BEHIND', 'BLOCKED', 'DECIDE'];

// Folder suffix prefixes of single-repo tracks (planning track, test session): one repo only, so no UNPAIRED.
export const SINGLE_REPO_PREFIXES = Object.keys(KIND_BY_PREFIX);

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

/** 칸에 적은 값. 빈 칸 · `-` · 틀의 자리 표시(`<…>`)는 null. */
const writtenCell = (value) => (/^(?:-|<[^<>]*>)?$/.test(value) ? null : value);

/** `## 막힘` 아래 첫 표 -> Map(ID -> 원인). */
function parseCauses(text) {
  const [header = [], ...rows] = sectionTable(text, '## 막힘') ?? [];
  const [id, cause] = [header.indexOf('ID'), header.indexOf('원인')];
  return new Map(id < 0 || cause < 0 ? [] : rows.map((cells) => [plain(cells[id] ?? ''), writtenCell(cells[cause] ?? '')]));
}

/**
 * First table under `## 태스크` -> [{ id, task, deps, status, note, reason }]. deps 는 `의존` 칸의 글 그대로다. 없는 칸은 빈 글이다.
 * Returns null (unparsed) when the section, the table, its header, or its `상태` column is absent,
 * when a row has a different cell count, or when a status is not a known word.
 * A trailing parenthesis on the status goes to `note` (null when absent): `막힘(승인 필요)` counts as blocked.
 * reason 은 막힌 까닭이다: 「막힘」 표의 원인, 없으면 `결과` 칸, 없으면 상태의 괄호 안. 막힌 태스크가 아니거나 적지 않았으면 null.
 */
export function parseProgressTasks(text) {
  const table = sectionTable(text, '## 태스크');
  if (!table?.length) return null;
  const [header, ...rows] = table;
  if (!header.includes('상태')) return null;
  const causes = parseCauses(text);
  const tasks = [];
  for (const cells of rows) {
    if (cells.length !== header.length) return null;
    const cell = (name) => cells[header.indexOf(name)] ?? '';
    const [, word, note] = /^(.*?)\s*(?:\((.*)\))?$/.exec(cell('상태'));
    const status = PROGRESS_STATUS[word];
    if (!status) return null;
    const id = plain(cell('ID'));
    const reason = status === 'blocked' ? causes.get(id) ?? writtenCell(cell('결과')) ?? note ?? null : null;
    tasks.push({ id, task: cell('태스크'), deps: cell('의존'), status, note: note ?? null, reason });
  }
  return tasks;
}

/** 태스크들 -> { done, doing, blocked, waiting, decide, total }. `decide` counts rows where isPendingDecision(`태스크` cell, status) holds. */
function countTasks(tasks) {
  const counts = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: tasks.length };
  for (const { task, status } of tasks) {
    counts[status] += 1;
    if (isPendingDecision(task, status)) counts.decide += 1;
  }
  return counts;
}

/** 진행 파일의 태스크 건수. 태스크 표를 읽지 못하면 null. */
export function parseProgressTable(text) {
  const tasks = parseProgressTasks(text);
  return tasks && countTasks(tasks);
}

/** 진행 파일의 제목 줄에서 「진행 파일」이라는 말을 뗀 것. 제목이 없거나 자리 표시면 null. */
export function parseProgressTitle(text) {
  const found = /^# +(.+?)\s*$/m.exec(hideCode(text));
  const title = found?.[1].replace(/^진행(?: 파일)?\s*[—:-]\s*|\s*[—:-]?\s*진행 파일$/g, '').trim();
  return writtenCell(title ?? '');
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

/** 「내 차례」가 보는 한 쪽의 상태. 폴더가 지워진 워크트리는 미커밋 변경을 몰라 `?` 다. */
export const turnState = (side) => (isMissing(side) ? STATE.unknown : judgeState(side, side.facts));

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
  if (isDirty(side)) flags.push('DIRTY');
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
 * UNPAIRED 는 레포가 둘 이상인데 한 쪽에만 있을 때다. `plan-` · `test-` 행과, 읽지 못한 레포가 있을 때(row.unread)는 붙이지 않는다.
 */
export function rowFlags(row) {
  const names = Object.keys(row.sides);
  const present = names.filter((n) => row.sides[n]);
  const found = new Map();
  if (sameBranch(row) === 'N') found.set('MISMATCH', 'MISMATCH');
  if (names.length > 1 && present.length === 1 && !row.unread && !isSingleRepoTrack(row.suffix)) found.set('UNPAIRED', `UNPAIRED:${present[0]}`);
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
  return isUpstreamGone(side) ? 'gone' : 'no-up';
}

/** One side as `branch m/u ab date`. */
export function formatSide(side) {
  if (!side) return '-';
  const name = side.branch || `(detached ${String(side.head || '').slice(0, 7)})`;
  if (isMissing(side)) return `${name} MISSING`;
  return `${name} ${side.modified}/${side.untracked} ${upstreamText(side)} ${side.date || '?'}`;
}

/** 행 하나의 줄. 원본 폴더는 트랙이 아니라 `track` 과 `state` 를 적지 않는다. */
function rowLines(row, streams) {
  const isTrack = row.suffix !== '';
  const lines = [`${isTrack ? row.suffix : '(root)'} same=${sameBranch(row)} ${rowFlags(row).join(',')}`];
  if (isTrack) lines.push(`  track: ${trackText(row.track, streams)}`);
  for (const [sideName, side] of Object.entries(row.sides)) {
    lines.push(`  ${sideName}: ${formatSide(side)}`);
    if (isTrack && side && !isMissing(side)) lines.push(`    state: ${stateLine(side, side.facts)}`);
    for (const p of (side && side.progress) || []) lines.push(`    ${formatProgress(p)}`);
  }
  return lines;
}

const soloLines = (solo, streams) => [`${solo.name} (워크트리 없음)`, `  track: ${trackText(solo.track, streams)}`, `    ${formatProgress(solo)}`];

/** collectRows 의 errors -> 줄. */
export const errorLines = (errors) => errors.map(({ name, message }) => `ERROR: ${name}: ${message}`);

/** collectRows 의 결과 -> 출력. 설정에 가닥이 있으면 원본 폴더 행 다음에 가닥 순서로 묶는다. */
export function formatReport({ rows, counts, states, leftovers, solos, errors }, workspace) {
  const lines = [];
  if (workspace.repos.length === 0) lines.push(noRepoLine(workspace));
  else {
    const flagged = rows.filter((r) => rowFlags(r)[0] !== 'OK').length;
    lines.push(
      'pair status | ahead/behind = vs LOCAL upstream ref (no fetch) | side = branch mod/untracked +ahead/-behind last-commit',
      `rows ${rows.length}: ok ${rows.length - flagged}, flagged ${flagged} | worktrees ${Object.entries(counts).map(([side, n]) => `${side} ${n}`).join(', ')}`,
      `fetched: ${Object.entries(states).map(([side, state]) => `${side} ${fetchedText(state)}`).join(', ')}`,
    );
  }
  const { streams } = workspace;
  const { roots, groups } = arrangeTracks(rows, solos, streams);
  for (const r of roots) lines.push(...rowLines(r, streams));
  for (const { title, items } of groups) {
    if (title !== null) lines.push(`== ${title}`);
    for (const item of items) lines.push(...(item.sides ? rowLines(item, streams) : soloLines(item, streams)));
  }
  for (const [side, names] of Object.entries(leftovers)) {
    if (names.length > 0) lines.push(`남은 브랜치 ${side}: ${names.join(', ')}`);
  }
  return [...lines, ...errorLines(errors)].join('\n');
}

// ---- thin git layer ----

export const PROGRESS_END = '.progress.md';
export const DECISIONS_END = '.decisions.md';

/** `<dir>/*<ending>` 의 이름에서 ending 을 뗀 것. from the file system (not git), sorted by name. 폴더가 없으면 []. */
export async function namesIn(dir, ending) {
  let names;
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return names.filter((n) => n.endsWith(ending)).sort().map((n) => n.slice(0, -ending.length));
}

/** 폴더의 진행 파일들 -> [{ name, file, path, text, title, tasks|null, counts|null, meta, requirements, openChecks }]. 읽지 못한 것은 { name, file, path, tasks: null, counts: null, meta: {}, error } 다. */
export async function readProgress(dir) {
  return Promise.all((await namesIn(dir, PROGRESS_END)).map(async (name) => {
    const file = name + PROGRESS_END;
    const entry = { name, file, path: path.join(dir, file) };
    try {
      const text = await readFile(entry.path, 'utf8');
      const tasks = parseProgressTasks(text);
      return {
        ...entry, text, title: parseProgressTitle(text), tasks, counts: tasks && countTasks(tasks),
        meta: parseMeta(text), requirements: parseRequirements(text), openChecks: countOpenChecks(text),
      };
    } catch (error) {
      return { ...entry, tasks: null, counts: null, meta: {}, error };
    }
  }));
}

/** 폴더의 결정 기록들 -> [{ name, text, log }]. 읽지 못한 것은 { name, error } 다. */
async function readDecisions(dir) {
  return Promise.all((await namesIn(dir, DECISIONS_END)).map(async (name) => {
    try {
      const text = await readFile(path.join(dir, name + DECISIONS_END), 'utf8');
      return { name, text, log: parseDecisions(text) };
    } catch (error) {
      return { name, error };
    }
  }));
}

/** 워크트리의 진행 파일들. */
export const readPlans = (wtPath) => readProgress(path.join(wtPath, 'docs', 'plans'));

/** heads: 브랜치 끝의 커밋 날짜를 담은 Map. 브랜치마다 git log 를 부르지 않게 한다. */
async function enrich(wt, heads) {
  const exists = existsSync(wt.path);
  const side = { ...wt, exists, modified: 0, untracked: 0, upstream: null, ahead: null, behind: null, date: null, progress: [] };
  if (isMissing(side)) return side;
  const known = heads.get(wt.branch)?.date;
  const [status, date, progress] = await Promise.all([
    git(wt.path, ['status', '--porcelain=v2', '--branch', '--untracked-files=normal']), // 새 파일을 숨기는 설정이 있어도 센다
    known ?? git(wt.path, ['log', '-1', '--format=%cs']),
    readPlans(wt.path),
  ]);
  return { ...side, ...parseStatusV2(status), date: date.trim(), progress };
}

/** 레포 하나 -> { list: 워크트리(facts 포함), state: 읽지 못하면 null, error: 상태를 읽지 못한 까닭 }. */
async function collectRepo(repo, trunks) {
  let error = null;
  const keep = (err) => { error = err; return null; };
  const [porcelain, refs] = await Promise.all([git(repo, ['worktree', 'list', '--porcelain']), readRefs(repo).catch(keep)]);
  const [list, state] = await Promise.all([
    Promise.all(parseWorktreePorcelain(porcelain).map((wt) => enrich(wt, refs ? refs.heads : new Map()))),
    refs && readRepoState(repo, refs, trunks).catch(keep),
  ]);
  return { list: list.map((side) => ({ ...side, facts: factsOf(state, side.branch) })), state, error };
}

/**
 * 작업공간의 모든 트랙. 레포 하나가 실패해도 나머지를 읽는다.
 * -> {
 *   rows, counts: { <쪽>: 워크트리 수 }   읽지 못한 레포는 뺀다
 *   states: { <쪽>: 레포 상태 | null }, leftovers: { <쪽>: 남은 브랜치 이름 }
 *   solos: [{ name, file, counts, track, ... }]   워크트리가 없는 트랙. readProgress 의 항목에 track 을 더한 것이다
 *   decisions: [{ name, text, log } | { name, error }]   결정 기록
 *   lost: 읽지 못한 레포가 있어, 모르는 트랙이 있을 수 있으면 true
 *   errors: [{ name, message }]
 * }
 */
export async function collectRows(workspace) {
  const trunks = { base: baseBranchOf(workspace), deploys: workspace.deployBranches ?? [] };
  const errors = [];
  const dir = tracksDir(workspace.name);
  const trackErrors = new Set(); // 진행 파일과 결정 기록은 같은 폴더라 같은 오류가 두 번 난다
  const lostTracks = (err) => { trackErrors.add(err.message); return null; };
  const [entries, solos, decisions] = await Promise.all([
    Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => (
      [side, await collectRepo(repo, trunks).catch((error) => ({ list: null, state: null, error }))]))),
    readProgress(dir).catch(lostTracks),
    readDecisions(dir).catch(lostTracks),
  ]);
  const read = entries.filter(([, r]) => r.list);
  const unread = read.length < entries.length;
  errors.unshift(...entries.filter(([, r]) => r.error).map(([name, r]) => ({ name, message: r.error.message })));
  errors.push(...[...trackErrors].map((message) => ({ name: 'tracks', message })));
  const files = [...read.flatMap(([, r]) => r.list.flatMap((side) => side.progress)), ...(solos ?? [])];
  errors.push(...files.filter((p) => p.error).map((p) => ({ name: `진행 파일 ${p.path}`, message: p.error.message })));
  errors.push(...(decisions ?? []).filter((d) => d.error).map((d) => ({ name: `결정 기록 ${d.name}`, message: d.error.message })));
  return {
    rows: pairWorktrees(Object.fromEntries(read.map(([side, r]) => [side, r.list]))).map((row) => ({ ...row, unread, track: rowTrack(row) })),
    counts: Object.fromEntries(read.map(([side, r]) => [side, r.list.length])),
    states: Object.fromEntries(entries.map(([side, r]) => [side, r.state])),
    leftovers: Object.fromEntries(entries.map(([side, r]) => [side, r.state ? leftoverBranches(r.state, r.list) : []])),
    solos: (solos ?? []).map((entry) => ({ ...entry, track: soloTrack(entry.meta) })),
    decisions: decisions ?? [],
    lost: unread,
    errors,
  };
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  if (rest.length > 0) throw new Error(`usage: pair-status.mjs [--workspace <name>] (got: ${rest.join(' ')})`);
  const workspace = loadWorkspace(name);
  const data = await collectRows(workspace);
  const failed = data.errors.length > 0;
  const turn = myTurn(data, { today: localDay(new Date()), stateOf: turnState });
  console.log([...turnLines(turn, { failed }), formatReport(data, workspace)].join('\n'));
  return failed ? 1 : 0;
}

if (isDirectRun(import.meta.url)) {
  main().then((code) => process.exit(code), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
