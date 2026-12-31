#!/usr/bin/env node
// 트랙의 결정 기록(tracks/<트랙>.decisions.md)에 질문 · 결정 · 이슈를 덧붙이고, 질문과 결정을 진행 파일의 표시 구역에 옮긴다.
// 여러 창이 함께 적는다. 잠금 파일을 만든 프로세스만 번호를 정하고 적는다. 적은 줄은 고치지 않는다.
// 기록의 꼴과 규칙은 my-turn.mjs 에 있다. 쓰는 법은 아래 USAGE 다.
import { appendFile, mkdir, open, readFile, realpath, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  addIssue, addRecord, decisionsOf, isRecordTime, issueParts, openIssues, openQuestions, parseDecisions, parseIssues, recordLine, recordNotes,
} from './my-turn.mjs';
import { markSeen } from './new-decisions.mjs';
import { DECISIONS_END, namesIn, pairWorktrees, parseWorktreePorcelain, PROGRESS_END, readPlans, readProgress } from './pair-status.mjs';
import { isDirectRun, isInside } from './paths.mjs';
import { loadWorkspace, repoPaths, takeArg, takeWorkspaceArg, tracksDir } from './settings.mjs';
import { git, hideCode, localMinute, rowProgress, rowTrack, writtenNames } from './track-state.mjs';

const USAGE = `쓰는 법:
  decide.mjs ask     <트랙> "<질문>" [--to "<상대>"]
  decide.mjs answer  <트랙> Q3 "<답>" [--replaces D2]
  decide.mjs add     <트랙> "<결정>" [--replaces D2]
  decide.mjs issue   <트랙> "<제목> — <자세한 말>"
  decide.mjs review  <트랙> I4 "<누가 무엇을 하는 중인지>"
  decide.mjs resolve <트랙> I4 "<근거>"
  decide.mjs export  <트랙>
  공통: [--workspace <이름>]`;

const TITLE_MAX = 40;
const LOCK_WAIT_MS = 10 * 1000;
const REPLACE_WAIT_MS = 2 * 1000; // 잠근 채로 기다린다. LOCK_WAIT_MS 보다 짧아야 다른 창이 실패하지 않는다

// ---- 인자 ----

// 명령 -> [위치 인자 이름들, 받는 옵션]
const COMMANDS = {
  ask: [['track', 'text'], '--to'],
  answer: [['track', 'answers', 'text'], '--replaces'],
  add: [['track', 'text'], '--replaces'],
  issue: [['track', 'text'], null],
  review: [['track', 'issue', 'text'], null],
  resolve: [['track', 'issue', 'text'], null],
  export: [['track'], null],
};

// Git Bash 가 바꾼 인자는 첫 낱말에 드라이브 경로가 남는다: `/cart` -> `C:/…/cart`, `경로=/cart` -> `경로=C:/…/cart`
const SHELL_PATH = /^(?:\S*[^\sA-Za-z])?[A-Za-z]:[\\/]/;

/** 본문의 줄바꿈과 이어진 공백을 공백 하나로 바꾼다. 빈 글, 깨진 글자가 든 글, 셸이 경로로 바꾼 글은 거절한다. */
function cleanText(value, what) {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text === '') throw new Error(`${what}: 비었다`);
  if (text.includes('\uFFFD')) throw new Error(`${what}: 깨진 글자(U+FFFD)가 있다`);
  if (SHELL_PATH.test(text)) {
    throw new Error(`${what}: 첫 낱말에 Windows 경로가 있다(${text.split(' ')[0]}). Git Bash 는 \`/\` 로 시작하는 인자를 경로로 바꾼다. 본문을 낱말로 시작하고 한 칸 띄운다`);
  }
  return text;
}

/**
 * CLI 인자(`--workspace` 를 뗀 것) -> { command, track, text, to, answers, replaces, issue }.
 * 셸 따옴표가 깨지면 인자 수가 달라진다. 수가 맞지 않으면 거절하고, 남는 인자를 본문에 잇지 않는다.
 */
export function parseArgs(argv) {
  const [command, ...tail] = argv;
  if (!Object.hasOwn(COMMANDS, command ?? '')) throw new Error(`모르는 명령이다: ${command ?? '(없음)'}\n${USAGE}`);
  const [names, flag] = COMMANDS[command];
  const { value, rest } = flag ? takeArg(tail, flag) : { value: null, rest: tail };
  if (rest.length !== names.length || rest.some((arg) => /^--\S*$/.test(arg))) {
    throw new Error(`인자가 맞지 않는다. 받은 것 ${rest.length}개: ${JSON.stringify(rest)}\n${USAGE}`);
  }
  const args = { command, ...Object.fromEntries(names.map((name, i) => [name, rest[i]])) };
  if ('text' in args) args.text = cleanText(args.text, '본문');
  if (value !== null) args[flag.slice(2)] = value;
  if (args.to) {
    args.to = cleanText(args.to, '--to');
    if (/[—·]/.test(args.to)) throw new Error('--to 에 — 나 · 를 쓰지 못한다');
  }
  return args;
}

// ---- 기록 만들기 ----

/** 그 종류(Q · D · I)의 다음 번호. 가장 큰 번호 + 1 이다. */
const nextId = (log, kind) => `${kind}${Math.max(0, ...[...log.keys()].filter((id) => id.startsWith(kind)).map((id) => Number(id.slice(1)))) + 1}`;

/** log 에 더할 기록. 같은 본문의 열린 질문이나 유효한 결정이 이미 있으면 거절한다. */
export function makeRecord(log, { command, text, to, answers, replaces }, at) {
  const kind = command === 'ask' ? 'Q' : 'D';
  const same = {
    ask: () => openQuestions(log),
    add: () => decisionsOf(log).filter((r) => !r.replacedBy),
    answer: () => [],
  }[command]().find((r) => r.text === text);
  if (same) throw new Error(`같은 본문이 이미 있다: ${same.id}`);
  return { id: nextId(log, kind), at, text, to, answers, replaces };
}

// 해결의 근거: 커밋 해시 · 결정 번호 · MR 번호 · 옮긴 자리. 실제로 있는지는 보지 않는다
const PROOF = /\b[0-9a-f]{7,}\b|\bD[1-9]\d*\b|[!#][1-9]\d*\b|[\w-]+ I[1-9]\d*\b/;

/** issues 에 더할 이슈 기록. 제목이 길거나, 같은 제목의 열린 이슈가 있거나, 해결의 근거가 없으면 거절한다. */
function makeIssue(issues, { command, text, issue }, at) {
  if (command === 'review') return { id: issue, at, step: '검토', text };
  if (command === 'resolve') {
    if (!PROOF.test(text)) throw new Error('근거가 없다. 커밋 해시(7자 이상) · 결정 번호(D3) · MR 번호(!74 나 #12) · 옮긴 자리(<트랙> I7) 가운데 하나를 적는다');
    return { id: issue, at, step: '해결', text };
  }
  const { title } = issueParts(text);
  const { length } = [...title];
  if (length > TITLE_MAX) throw new Error(`제목이 ${length}자다. ${TITLE_MAX}자 안으로 줄인다. 첫 \` — \` 의 앞이 제목이다`);
  const same = openIssues(issues).find((other) => other.title === title);
  if (same) throw new Error(`같은 제목의 열린 이슈가 이미 있다: ${same.id}`);
  return { id: nextId(issues, 'I'), at, text };
}

// 갈래마다 읽고 만들고 더하는 함수. 이슈를 적을 때도, 질문과 결정의 줄이 깨졌으면 이어 붙이지 않는다
const RECORDS = { parse: parseDecisions, make: makeRecord, add: addRecord };
const ISSUES = { parse: (text) => { parseDecisions(text); return parseIssues(text); }, make: makeIssue, add: addIssue };

/** 성공한 뒤의 한 줄. 예: `D3 (Q3 의 답, D2 대체): <본문> → <파일>`. 셸이 본문을 바꿨으면 여기서 알아본다. */
function doneLine(record, file) {
  const notes = recordNotes(record).join(', ');
  return `${record.id}${notes ? ` (${notes})` : ''}: ${record.text} → ${file}`;
}

// ---- 표시 구역 ----

const ZONE_START = '<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->';
const ZONE_END = '<!-- decide:end -->';

/** 표시 구역에 넣을 줄들. 결정 다음에 열린 질문을 놓는다. */
export function zoneLines(log) {
  const day = (r) => `- ${r.id} · ${r.at.slice(0, 10)} — ${r.text}`;
  const lines = [
    ...decisionsOf(log).map((d) => [
      day(d), d.answers && `(${d.answers}: ${log.get(d.answers).text})`, d.replacedBy && `(${d.replacedBy} 이 대체함)`,
    ].filter(Boolean).join(' ')),
    ...openQuestions(log).map((q) => `${day(q)} (${q.to ?? '사용자'}의 답을 기다림)`),
  ];
  return lines.length > 0 ? lines : ['- 없음'];
}

/** 표시 구역의 자리 -> { from, to }, 구역이 없으면 null. 코드 블록 안은 보지 않는다. 짝이 맞지 않거나 둘 이상이면 오류를 낸다. */
function findZone(text) {
  const shown = hideCode(text);
  const starts = [...shown.matchAll(/^[ \t]*<!-- decide:start\b.*$/gm)];
  const ends = [...shown.matchAll(/^[ \t]*<!-- decide:end\b.*$/gm)];
  if (starts.length + ends.length === 0) return null;
  if (starts.length !== 1 || ends.length !== 1 || starts[0].index > ends[0].index) {
    throw new Error(`표시 구역이 하나가 아니다(시작 줄 ${starts.length}개, 끝 줄 ${ends.length}개). 손으로 고친 뒤 다시 한다`);
  }
  return { from: starts[0].index, to: ends[0].index + ends[0][0].length };
}

/**
 * 표시 구역을 lines 로 바꾼 글. 구역 밖은 그대로다. 줄 끝은 그 파일의 것을 쓴다.
 * 구역이 없으면 「결정 기록」 제목 아래에 넣는다. 제목도 없으면 null 이다.
 */
export function withZone(text, lines) {
  const eol = /\r?\n/.exec(text)?.[0] ?? '\n';
  const zone = [ZONE_START, ...lines, ZONE_END].join(eol);
  const at = findZone(text);
  if (at) return text.slice(0, at.from) + zone + text.slice(at.to);
  const heading = /^## 결정 기록[ \t]*$/m.exec(hideCode(text));
  if (!heading) return null;
  const end = heading.index + heading[0].length;
  return text.slice(0, end) + eol + eol + zone + text.slice(end);
}

// ---- 파일과 git ----

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** act 가 codes 의 오류를 내면 쉬었다가 다시 한다. waitMs 가 지나면 그 오류를 낸다. */
async function retry(act, codes, waitMs) {
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      return await act();
    } catch (err) {
      if (!codes.includes(err.code) || Date.now() >= deadline) throw err;
    }
    await sleep(10 + Math.random() * 30);
  }
}

// Windows 는 지우는 중인 파일을 열거나 남이 연 파일을 지울 때 이 오류를 낸다.
const BUSY = ['EPERM', 'EBUSY'];

/** 파일의 바이트, 파일이 없으면 null. */
const readIf = (file) => readFile(file).catch((err) => {
  if (err.code === 'ENOENT') return null;
  throw err;
});

/**
 * 파일을 text 로 바꾼다. 옆의 임시 파일에 다 쓴 뒤 이름을 바꿔 끼운다. 도중에 죽어도 file 은 예전 것이거나 새것이다.
 * seen: 처음 읽은 바이트, 파일이 없었으면 null. 지금 내용이 이것과 다르면 거절한다. 실패하면 file 은 그대로다.
 */
export async function replaceFile(file, text, seen, waitMs = REPLACE_WAIT_MS) {
  const target = seen ? await realpath(file) : file; // 심링크는 그대로 두고 가리키는 파일을 바꾼다
  const temp = `${target}.decide.tmp`; // 죽은 프로세스가 남긴 것은 다음 실행이 덮어쓴다
  try {
    await writeFile(temp, text, { flush: true });
    await retry(async () => {
      const now = await readIf(target);
      if (seen ? !now?.equals(seen) : now) throw new Error(`${file}: 그 사이에 바뀌었다. 다시 돌린다`);
      await rename(temp, target);
    }, BUSY, waitMs);
  } catch (err) {
    await unlink(temp).catch(() => {});
    throw err;
  }
}

/**
 * 결정 기록 file 의 잠금 파일을 만들고 act 를 부른다. 끝나면 지운다.
 * 남아 있는 잠금은 지우지 않는다. 두 프로세스가 함께 지우면 둘 다 잠근 것으로 안다.
 */
async function withLock(file, act, waitMs) {
  const lock = file.replace(/\.md$/, '.lock');
  await mkdir(path.dirname(lock), { recursive: true });
  let handle;
  try {
    handle = await retry(() => open(lock, 'wx'), ['EEXIST', ...BUSY], waitMs);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    const owner = await readFile(lock, 'utf8').catch((e) => `읽지 못함: ${e.code}`);
    throw new Error(`잠금 파일이 남아 있다: ${lock} (${owner.trim() || '빈 파일'}). 그 프로세스가 없으면, 이 파일을 지우고 다시 한다`);
  }
  try {
    await handle.writeFile(`PID ${process.pid} · ${localMinute(new Date())}\n`).finally(() => handle.close());
    return await act();
  } finally {
    await retry(() => unlink(lock), BUSY, waitMs);
  }
}

/** 결정 기록을 parse 로 읽은 것, 파일이 없으면 null. */
async function readLog(file, parse) {
  const bytes = await readIf(file);
  try {
    return bytes && parse(bytes.toString('utf8'));
  } catch (err) {
    throw new Error(`${file}: ${err.message}`);
  }
}

/**
 * 결정 기록에 한 줄을 덧붙인다 -> 적은 기록. 잠근 뒤에 파일을 읽고 번호를 정한다. checkFirst: 파일이 없을 때 먼저 부른다. 거절하려면 오류를 낸다.
 * args: parseArgs 의 것. 지난 일을 그때의 시각으로 적으려면 at(`YYYY-MM-DD HH:mm`)을 더한다.
 */
export async function appendRecord(file, args, waitMs = LOCK_WAIT_MS, checkFirst = async () => {}) {
  if (args.at && !isRecordTime(args.at)) throw new Error(`시각의 꼴이 아니다: ${args.at}. YYYY-MM-DD HH:mm 으로 적는다`);
  const { parse, make, add } = ['issue', 'review', 'resolve'].includes(args.command) ? ISSUES : RECORDS;
  return withLock(file, async () => {
    const found = await readLog(file, parse);
    if (!found) await checkFirst();
    const log = found ?? new Map();
    const record = make(log, args, args.at ?? localMinute(new Date()));
    add(log, record);
    const line = `${recordLine(record)}\n`;
    if (found) await appendFile(file, line);
    else {
      const title = path.basename(file, DECISIONS_END);
      await replaceFile(file, `# ${title} 결정 기록\n\n> \`decide.mjs\` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.\n\n${line}`, null);
    }
    return record;
  }, waitMs);
}

/** 작업공간에 있는 트랙 -> { rows: 워크트리 트랙의 행, names: 아는 이름들, failed: [읽지 못한 레포의 오류] }. */
async function findTracks(workspace, dir) {
  const failed = [];
  const lists = await Promise.all(Object.entries(repoPaths(workspace)).map(async ([side, repo]) => {
    const porcelain = await git(repo, ['worktree', 'list', '--porcelain']).catch((err) => { failed.push(`${side}: ${err.message}`); return ''; });
    return [side, parseWorktreePorcelain(porcelain)];
  }));
  const rows = pairWorktrees(Object.fromEntries(lists)).filter((row) => row.suffix !== '');
  const files = await Promise.all([PROGRESS_END, DECISIONS_END].map((ending) => namesIn(dir, ending)));
  return { rows, names: [...new Set([...rows.map((row) => row.suffix), ...files.flat()])].sort(), failed };
}

/** 그 트랙의 진행 파일 -> { own: [항목], root: 그 파일이 있는 워크트리, kind }. 워크트리가 있으면 tracks/ 의 파일은 보지 않는다. */
async function findProgress(row, track, dir) {
  const readable = (list) => {
    const bad = list.find((p) => p.error);
    if (bad) throw new Error(`읽지 못한 진행 파일이 있어 이 트랙의 것이 하나인지 모른다: ${bad.path}: ${bad.error.message}`);
    return list;
  };
  if (!row) return { own: readable((await readProgress(dir)).filter((p) => p.name === track)), root: null, kind: null };
  const sides = Object.fromEntries(await Promise.all(Object.entries(row.sides).map(async ([name, wt]) => (
    [name, wt && { ...wt, progress: readable(await readPlans(wt.path)).map((p) => ({ ...p, root: wt.path })) }]))));
  const own = rowProgress({ sides });
  return { own, root: own[0]?.root, kind: rowTrack({ suffix: row.suffix, sides }).kind };
}

/** 파일의 표시 구역을 새로 만든 글 -> { file, bytes, before, after }. bytes 는 읽은 그대로다. 구역도 제목도 없으면 after 가 null 이다. */
async function planZone(file, lines) {
  const bytes = await readFile(file);
  const before = bytes.toString('utf8');
  if (!Buffer.from(before).equals(bytes)) throw new Error(`${file}: UTF-8 파일이 아니다. 고치면 다른 줄이 깨진다`);
  try {
    return { file, bytes, before, after: withZone(before, lines) };
  } catch (err) {
    throw new Error(`${file}: ${err.message}`);
  }
}

/** 표시 구역에 기록이 들어 있으면 true. */
function hasRecords(text) {
  const zone = findZone(text);
  return zone !== null && text.slice(zone.from, zone.to).split(/\r?\n/).slice(1, -1).some((line) => !['', '- 없음'].includes(line.trim()));
}

/** 기획 트랙이 쓰는 기획 문서의 경로, 없으면 null. value: 「메타」의 `기획 문서`. root: 그 워크트리. */
function planDoc(value, root) {
  const names = writtenNames(value);
  const docs = names.filter((name) => /\.md$/i.test(name));
  if (docs.length > 1) throw new Error(`문서가 하나가 아니다: ${docs.join(', ')}. 정본 하나만 적는다`);
  if (names.length === 0 || names[0] === '없음') return null;
  const file = path.join(root, names[0]);
  if (!isInside(file, root)) throw new Error(`레포 밖의 파일이다: ${file}`);
  return file;
}

/**
 * 사본이 들어갈 문서(진행 파일, 기획 트랙이면 기획 문서도)의 새 글 -> { plans: [planZone 의 결과], error }.
 * error: export 하지 못하는 까닭, 없으면 null. plans 에는 그 앞까지 읽은 문서가 든다.
 */
async function planDocs({ track, dir, rows }, lines) {
  const plans = [];
  try {
    const { own, root, kind } = await findProgress(rows.find((row) => row.suffix === track), track, dir);
    if (own.length !== 1) {
      throw new Error(`이 트랙의 진행 파일이 하나가 아니다(${own.length}개)${own.map((p) => `\n  ${p.path}`).join('')}\n「메타」의 \`브랜치\` 가 워크트리의 브랜치와 같은 파일을 찾는다`);
    }
    const progress = await planZone(own[0].path, lines);
    plans.push(progress);
    if (progress.after === null) throw new Error(`${progress.file}: \`## 결정 기록\` 제목이 없다`);
    if (kind === '기획') {
      try {
        const doc = planDoc(own[0].meta.plan ?? '', root);
        const plan = doc && await planZone(doc, lines);
        if (plan && findZone(plan.before)) plans.push(plan); // 제목만 있고 구역이 없는 기획 문서는 옛 결정 표를 쓴다
      } catch (err) {
        throw new Error(`「메타」의 \`기획 문서\`: ${err.message}`);
      }
    }
    return { plans, error: null };
  } catch (error) {
    return { plans, error };
  }
}

/** 결정 기록 file 이 없을 때 부른다. 표시 구역에 기록이 있으면 거절한다. 트랙을 닫으면 기록을 옮기므로, 그 구역이 남은 사본이다. */
function refuseClosed(plans, file) {
  const last = plans.find(({ before }) => hasRecords(before));
  if (last) throw new Error(`${last.file}: 결정 기록이 없는데 표시 구역에 기록이 있다. 이미 닫은 트랙인지 확인한다(없는 파일: ${file})`);
}

/** 결정 기록의 내용 -> 열린 이슈의 수. 읽지 못하면 그 까닭이다. 이슈 줄이 깨졌다고 export 를 막지 않는다. */
function countIssues(text) {
  try {
    return openIssues(parseIssues(text)).length;
  } catch (err) {
    return `못 읽음(${err.message})`;
  }
}

/** 진행 파일과, 기획 트랙이면 기획 문서의 표시 구역을 다시 만든다 -> 출력할 줄들. 모두 확인한 뒤에 쓴다. */
async function exportRecords(place, file, failed) {
  if (failed.length > 0) throw new Error(`읽지 못한 레포가 있어 진행 파일이 하나인지 모른다: ${failed.join(' / ')}`);
  const found = await readLog(file, (text) => ({ log: parseDecisions(text), issues: countIssues(text) }));
  const { log, issues } = found ?? { log: new Map(), issues: 0 };
  const { plans, error } = await planDocs(place, zoneLines(log));
  if (error) throw error;
  if (!found) refuseClosed(plans, file);
  const out = [];
  for (const { file: target, bytes, before, after } of plans) {
    if (after !== before) await replaceFile(target, after, bytes);
    out.push(`${after === before ? '그대로' : '바꿈'}: ${target}`);
  }
  const decisions = decisionsOf(log);
  return [...out, `결정 ${decisions.length} (대체됨 ${decisions.filter((d) => d.replacedBy).length}) · 열린 질문 ${openQuestions(log).length} · 열린 이슈 ${issues}`];
}

/** 이 세션이 적은 기록을 본 것으로 적는다. 알림 훅이 되돌려 보이지 않게 한다. 실패해도 자기 기록이 한 번 보일 뿐이라 넘어간다. */
function markOwn(workspaceName, track, id) {
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  if (!session) return;
  try {
    markSeen({ workspaceName, session, track, how: 'own', ids: [id] });
  } catch { /* 기록은 이미 적었다 */ }
}

async function main() {
  const { name, rest } = takeWorkspaceArg(process.argv.slice(2));
  const args = parseArgs(rest);
  const workspace = loadWorkspace(name);
  const dir = tracksDir(workspace.name);
  const { rows, names, failed } = await findTracks(workspace, dir);
  // 오타가 아무도 보지 않는 새 파일을 만들지 않게 한다
  if (!names.includes(args.track)) {
    const lost = failed.length > 0 ? `\n읽지 못한 레포: ${failed.join(' / ')}` : '';
    throw new Error(`모르는 트랙이다: ${args.track}. 아는 트랙: ${names.join(', ') || '(없음)'}${lost}`);
  }
  const file = path.join(dir, args.track + DECISIONS_END);
  const place = { track: args.track, dir, rows };
  if (args.command === 'export') return withLock(file, () => exportRecords(place, file, failed), LOCK_WAIT_MS);
  // 진행 파일을 하나로 정하지 못하거나 읽지 못하면(error) 막지 않는다. 결정을 못 적는 것이 더 나쁘고, 그때는 export 가 거절한다
  const checkFirst = async () => refuseClosed((await planDocs(place, [])).plans, file);
  const record = await appendRecord(file, args, LOCK_WAIT_MS, checkFirst);
  markOwn(workspace.name, args.track, record.id);
  return [doneLine(record, file)];
}

if (isDirectRun(import.meta.url)) {
  main().then((lines) => console.log(lines.join('\n')), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exitCode = 1;
  });
}
