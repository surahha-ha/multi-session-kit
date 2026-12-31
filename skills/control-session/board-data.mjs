// 작업 보드의 자료: 진행 파일 · 결정 기록 · git · 열린 창 -> renderBoard(board-view.mjs)가 그릴 자료 하나.
// 읽는 방법과 상태의 규칙은 pair-status · my-turn · track-state · track-board 의 것을 그대로 쓴다. 여기에는 모으는 일만 둔다.
// 모르는 것은 null 이나 `?` 로 둔다. 읽지 못한 것이 있어도 보드는 만들고, 그 사실을 notices 에 적는다.
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { replaceFile } from './decide.mjs';
import { openQuestions, parseIssues } from './my-turn.mjs';
import { collectRows, isPendingDecision, isSingleRepoTrack, parseProgressTasks } from './pair-status.mjs';
import { isInside } from './paths.mjs';
import { tracksDir } from './settings.mjs';
import { boardSettings, boardTurn, judgeStatus, MR_OPEN, noMrs, pickMr, readTabs, refreshMrs, run, tabLabelsBySession } from './track-board.mjs';
import {
  arrangeTracks, factsOf, git, hideCode, isAllDone, isMissing, localDay, localMinute, ownProgress, readBusyBranch, rowTrack, sectionLines, STATE, withoutNotes,
} from './track-state.mjs';

const TITLE_MAX = 60;
const TITLE_MIN = 4;
const WINDOW_LIMIT = 4;
const STALL_MS = 2 * 60 * 60 * 1000;
const FRESH_MS = 5 * 60 * 1000;
const RESOLVED_MS = 7 * 24 * 60 * 60 * 1000; // 해결한 이슈를 보이는 동안
const BLOB_BATCH = 50;
const ANSWER_MAX = 1000; // 이보다 긴 줄에는 보드에서 답하지 못한다. 답과 함께 창에 보내는 글이다

// ---- 글 ----

const same = (text) => '_'.repeat(text.length);

/** 백틱 코드와 괄호의 글자를 같은 길이의 `_` 로 바꾼 글. 그 안의 `:` 나 `.` 에서 자르지 않게 한다. */
function hideInner(text) {
  let hidden = text.replace(/(`+)(?!`).*?[^`]\1(?!`)/g, same);
  for (let next = ''; next !== hidden;) {
    next = hidden;
    hidden = hidden.replace(/[(（][^()（）]*[)）]/g, same);
  }
  return hidden;
}

/** 글을 max 자에 맞춰 빈칸에서 자르고 `…` 을 붙인다. */
function clipText(text, max) {
  const chars = [...text];
  if (chars.length <= max) return text;
  const head = chars.slice(0, max - 1).join('');
  const space = head.lastIndexOf(' ');
  return `${(space > max / 2 ? head.slice(0, space) : head).replace(/[\s.·,:]+$/, '')}…`;
}

/** 번호만 적은 괄호: `(D16 · D22)` · `(W-1~W-10)`. */
const NUMBERS_ONLY = /\s*[(（][A-Z]{1,2}-?\d+(?:[\s·,~/①-⑳]|[A-Z]{1,2}-?\d+)*[)）]/g;

/** 번호뿐인 말: `질문 1번` · `질문 13번(다시 물음)`. 이것만으로는 무엇인지 모른다. */
const NUMBER_HEAD = /^(?:\S+ )?\d+번(?:\s*[(（].*[)）])?$/;

const unmark = (text) => text.replace(/[`*]|~~/g, '');

/** 할 일의 글 -> 짧은 제목: 첫 `: ` · ` — ` · 문장 끝의 앞. 그 앞이 번호뿐이면 다음 자리에서 자른다. 앞에 붙인 괄호 설명과 결정 번호 괄호, 백틱과 별표는 뗀다. 길면 괄호 안 설명을 빼고 자른다. */
export function shortTitle(text) {
  const bare = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(NUMBERS_ONLY, '').trim();
  const lead = /^_+(?=\s*[^\s_])/.exec(/^[(（]/.test(bare) ? hideInner(bare) : '')?.[0].length ?? 0;
  const body = bare.slice(lead).trim();
  const clean = (part) => unmark(part).replace(/[\s.。·,:：]+$/, '').trim();
  const cuts = [...hideInner(body).matchAll(/[:：](?=\s|$)| — |(?<=[.?!。])(?=\s|$)/g)].map((m) => clean(body.slice(0, m.index)));
  const title = cuts.find((part) => [...part].length >= TITLE_MIN && !NUMBER_HEAD.test(part)) ?? clean(body);
  return [...title].length <= TITLE_MAX ? title : clipText(withoutNotes(title, '').replace(/\s+/g, ' ').trim(), TITLE_MAX);
}

/** 진행 파일의 제목 -> 트랙의 이름: 첫 ` — ` 의 앞. 번호만 적은 괄호는 뗀다. */
export const trackLabel = (title) => unmark(title).split(' — ')[0].replace(NUMBERS_ONLY, '').trim();

const NUMBERED = /^(.*?)(\d+)$/;

/** `의존` 칸 -> 번호들. 괄호 안 설명은 버리고 `T5~T8` 은 푼다. ids 에 있는 번호와, ids 와 같은 머리글자를 쓰는 번호만 남긴다. */
export function parseDeps(text, ids) {
  const heads = new Set(ids.map((id) => NUMBERED.exec(id)?.[1]));
  const deps = withoutNotes(text).replace(/`/g, '').split(/[\s,·]+/).flatMap((word) => {
    const [from, to] = word.split('~').map((w) => NUMBERED.exec(w));
    if (!from || !to || !['', from[1]].includes(to[1])) return [word];
    return ids.filter((id) => { const m = NUMBERED.exec(id); return m && m[1] === from[1] && +m[2] >= +from[2] && +m[2] <= +to[2]; });
  });
  return [...new Set(deps)].filter((id) => ids.includes(id) || heads.has(NUMBERED.exec(id)?.[1] ?? null));
}

const CHOICE = /(?:^|[/.?!。,;:])\s*(\*{0,2}([A-Z])\*{0,2}\s*[:：]\*{0,2})(?=\s)/g;
const ADVISED = /(?<!비)(?:권고|권장)(?!\S*지\s*(?:않|못|말)|\s+안\s|[은는이가]?\s*(?:아니|아님))/;

/**
 * 질문의 글에 적은 선택지(`A: … / B: …`) -> [{ key, text, recommended }]. 앞의 문장이나 선택지가 끝난 자리의 표시만 본다.
 * A 부터 차례로 둘 이상 이어지지 않으면 [] 다. 추천은 `(권고)` 처럼 괄호의 첫 낱말로 적은 것이 있으면 그것만이다.
 */
export function choicesOf(text) {
  const marks = [...hideInner(text).matchAll(CHOICE)].map((m) => ({ key: m[2], start: m.index + m[0].length - m[1].length, end: m.index + m[0].length }));
  if (marks.length < 2 || marks.some(({ key }, i) => key !== String.fromCharCode(65 + i))) return [];
  const parts = marks.map(({ key, end }, i) => ({ key, text: unmark(text.slice(end, marks[i + 1]?.start)).replace(/[\s/]+$/, '').trim() }));
  if (parts.some((part) => part.text === '')) return [];
  const advised = parts.filter((part) => ADVISED.test(part.text));
  const marked = advised.filter((part) => /[(（]\s*(?:권고|권장)/.test(part.text));
  return parts.map((part) => ({ ...part, recommended: (marked.length > 0 ? marked : advised).includes(part) }));
}

// ---- 태스크 표 ----

/** 「태스크」 표가 끊긴 뒤에 `|` 줄이 또 있으면 true. 병합 충돌 표시나 빈 줄이 끼면, 그 뒤의 할 일이 표에서 빠진다. */
function isTableCut(text) {
  const lines = sectionLines(hideCode(text), '## 태스크');
  const rest = lines.slice(Math.max(0, lines.findIndex((l) => l.startsWith('|'))));
  const end = rest.findIndex((l) => !l.startsWith('|'));
  return end >= 0 && rest.slice(end).some((l) => l.startsWith('|'));
}

/**
 * 할 일마다 id(보이는 번호)와 key(끝난 때를 적는 이름)를 붙인다. 번호를 적지 않은 줄의 id 는 `#<줄 번호>` 다.
 * key 는 번호이고, 없으면 할 일의 글이다. 줄 번호를 key 로 쓰면, 위에 줄을 끼울 때 다른 일의 것이 된다.
 */
function withKeys(tasks) {
  const seen = new Map();
  return tasks.map((t, i) => {
    const name = t.id || `#${t.task}`;
    const nth = (seen.get(name) ?? 0) + 1;
    seen.set(name, nth);
    return { ...t, id: t.id || `#${i + 1}`, key: nth === 1 ? name : `${name} (${nth})` };
  });
}

/**
 * before 가운데 task 와 같은 할 일, 없으면 undefined. now 는 task 가 든 지금 표다.
 * 글이 같으면 같은 일이다. 번호만 같으면, 그 글의 일이 지금 표에 없을 때만 같은 일이다. 있으면 번호를 다시 매긴 것이다.
 */
function sameTask(task, before, now) {
  const twins = before.filter((b) => b.task === task.task);
  return twins.find((b) => b.key === task.key)
    ?? twins.find((b) => !now.some((n) => n.key === b.key && n.task === b.task))
    ?? before.find((b) => b.key === task.key && !now.some((n) => n.task === b.task));
}

// ---- 끝난 때 ----

/** `<커밋>:<파일>` 들의 글. 그 커밋에 파일이 없으면 null. git 을 한 번만 부른다. */
async function readBlobs(repo, names) {
  const out = await git(repo, ['cat-file', '--batch'], { input: `${names.join('\n')}\n`, encoding: 'buffer' });
  let at = 0;
  return names.map(() => {
    const end = out.indexOf('\n', at);
    const size = /^[0-9a-f]+ blob (\d+)$/.exec(out.toString('utf8', at, end))?.[1];
    at = end + 1;
    if (size === undefined) return null;
    const text = out.toString('utf8', at, at + Number(size));
    at += Number(size) + 1;
    return text;
  });
}

/**
 * 진행 파일의 git 기록에서 keys 의 할 일이 완료로 바뀐 커밋의 시각 -> { <key>: ISO | null }. tasks: 지금 표.
 * 마지막 커밋부터 거꾸로 보고, 이어진 완료의 첫 커밋을 고른다. 처음 커밋부터 완료였으면 언제 끝났는지 몰라 null 이다.
 */
async function doneTimes({ root, path: file, tasks: now }, keys) {
  const found = Object.fromEntries(keys.map((key) => [key, null]));
  if (!root) return found; // 레포 밖의 진행 파일이다
  const name = path.relative(root, file).split(path.sep).join('/');
  const log = await git(root, ['--literal-pathspecs', 'log', '--format=%H%x09%aI', '--', name]);
  const commits = log.split(/\r?\n/).filter(Boolean).map((line) => line.split('\t'));
  const open = new Map(now.filter((t) => keys.includes(t.key)).map((t) => [t, null])); // 할 일 -> 지금까지 본, 이어진 완료의 가장 이른 시각
  for (let i = 0; i < commits.length && open.size > 0; i += BLOB_BATCH) {
    const part = commits.slice(i, i + BLOB_BATCH);
    const texts = await readBlobs(root, part.map(([oid]) => `${oid}:${name}`));
    part.forEach(([, at], n) => {
      const text = texts[n] ?? '';
      const tasks = text === '' ? [] : parseProgressTasks(text);
      if (!tasks || isTableCut(text)) return; // 표를 읽지 못하는 판은 건너뛴다
      const before = withKeys(tasks);
      for (const [task, since] of open) {
        if (sameTask(task, before, now)?.status === 'done') open.set(task, new Date(at).toISOString());
        else {
          found[task.key] = since;
          open.delete(task);
        }
      }
    });
  }
  return found;
}

/**
 * 끝난 때를 정하고 다음 상태를 만든다 -> { state, doneAt: Map(파일 항목 -> { <할 일의 key>: ISO | null }) }.
 * state = { version, tracks: { <트랙>: { <파일>: { seenAt, done: { <key>: ISO | null }, texts: { <key>: 할 일의 글 } } } } }.
 * files: [{ track, key, root, path, frozen, tasks: [{ key, task, status }] | null }]. 파일의 key 는 트랙 안에서 하나뿐인 이름이다.
 * frozen: 폴더의 파일이 옛 판일 수 있다(rebase 하는 중). 표를 읽지 못했을 때처럼, 적어 둔 것을 바꾸지 않는다.
 * 한 번 적은 때는 바꾸지 않는다. 완료가 아니게 되면 지운다. 번호를 다시 매긴 할 일은 때를 옮긴다(sameTask).
 * 직전에 본 지 freshMs 안이면 지금 끝난 것이다. 아니면 보드가 꺼진 동안 끝났으니 find(git 기록)에 묻고, 모르면 null 이다.
 */
export async function settleDone(state, files, { now, freshMs = FRESH_MS, find = doneTimes }) {
  const next = structuredClone(state);
  const doneAt = new Map();
  await Promise.all(files.map(async (file) => {
    const track = (next.tracks[file.track] ??= {});
    const prev = track[file.key];
    const known = prev?.done ?? {};
    doneAt.set(file, known);
    if (!file.tasks || file.frozen) return; // 적어 둔 것을 지우지도, 새로 적지도 않는다
    const before = Object.keys(known).map((key) => ({ key, task: prev.texts?.[key] }));
    const ended = file.tasks.filter((t) => t.status === 'done').map((t) => ({ ...t, was: sameTask(t, before, file.tasks) }));
    const fresh = ended.filter((t) => !t.was).map((t) => t.key);
    let times = {};
    if (prev && now - Date.parse(prev.seenAt) <= freshMs) times = Object.fromEntries(fresh.map((key) => [key, new Date(now).toISOString()]));
    else if (fresh.length > 0) {
      try {
        times = await find(file, fresh);
      } catch {
        return; // git 이 실패했다. null 로 굳히지 않고 다음 갱신에 다시 찾는다
      }
    }
    const done = Object.fromEntries(ended.map(({ key, was }) => [key, (was ? known[was.key] : times[key]) ?? null]));
    track[file.key] = { seenAt: new Date(now).toISOString(), done, texts: Object.fromEntries(ended.map((t) => [t.key, t.task])) };
    doneAt.set(file, done);
  }));
  return { state: next, doneAt };
}

/**
 * 답을 기다리는 창들을 처음 본 때를 적는다 -> state. waits = { <세션>: { since, seenAt } }. windows: 모든 대화형 창.
 * 더 기다리지 않는 창은 지운다. 마지막으로 본 지 freshMs 가 넘었으면 새로 센다. 그 사이에 답하고 다시 기다리는 것일 수 있다.
 */
export function settleWaits(state, windows, now, freshMs = FRESH_MS) {
  const seenAt = new Date(now).toISOString();
  const waits = windows.filter((w) => w.state === 'waiting').map(({ sessionId }) => {
    const prev = state.waits?.[sessionId];
    return [sessionId, { since: now - Date.parse(prev?.seenAt) <= freshMs ? prev.since : seenAt, seenAt }];
  });
  return { ...state, waits: Object.fromEntries(waits) };
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 상태 파일. 없거나 깨졌으면 빈 상태다. 읽기 자체가 실패하면 오류를 낸다(멀쩡한 파일을 덮어쓰지 않게 한다). */
async function readState(file) {
  const fresh = { version: 1, tracks: {} };
  const text = await readFile(file, 'utf8').catch((err) => { if (err.code === 'ENOENT') return ''; throw err; });
  try {
    const state = JSON.parse(text);
    const good = isObject(state) && state.version === 1 && isObject(state.tracks) && isObject(state.waits ?? {}) && isObject(state.pauses ?? {}) && isObject(state.rows ?? {}) && Object.values(state.rows ?? {}).every(isObject)
      && Object.values(state.tracks).every((track) => isObject(track) && Object.values(track).every((f) => isObject(f) && isObject(f.done) && isObject(f.texts ?? {})));
    return good ? state : fresh;
  } catch {
    return fresh;
  }
}

/** 파일을 통째로 바꾼다. 임시 파일에 쓰고 이름을 바꾸므로, 읽는 쪽이 반쯤 쓴 것을 보지 않는다. */
export async function writeWhole(file, text) {
  const seen = await readFile(file).catch((err) => { if (err.code === 'ENOENT') return null; throw err; });
  await replaceFile(file, text, seen);
}

// ---- 창 ----

/** 기다린 때가 이른 것부터. 때를 모르는 것은 뒤. */
const byWait = (a, b) => (a.since ?? '9').localeCompare(b.since ?? '9');

/** 열린 세션들. claude 명령이 없거나 실패하면 오류를 낸다. */
export async function readAgents() {
  const args = ['agents', '--json', '--all'];
  const text = await run('claude', args).catch((err) => {
    if (err.code !== 'ENOENT' || process.platform !== 'win32') throw err;
    return run('cmd', ['/d', '/s', '/c', 'claude', ...args]); // npm 으로 설치한 claude 는 .cmd 라 바로 부르지 못한다
  });
  const agents = JSON.parse(text);
  if (!Array.isArray(agents)) throw new Error('claude agents: 목록이 아니다');
  return agents;
}

/** 탭 이름. 없거나 herdr 가 붙인 번호뿐이면 null. */
const tabName = (labels, sessionId) => (/^\d*$/.test(labels?.get(sessionId) ?? '') ? null : labels.get(sessionId));

/** 대화형 세션을 트랙의 폴더에 맞춘다 -> { of: Map(트랙 -> 창들), loose }. 창 = { sessionId, name, tab, folder, state, waitingFor }. places: [{ id, path }]. */
export function placeWindows(agents, labels, places) {
  const of = new Map();
  const loose = [];
  for (const { kind, sessionId, name, cwd = '', status, waitingFor } of agents) {
    if (kind !== 'interactive') continue;
    const folder = path.basename(cwd);
    const tab = tabName(labels, sessionId);
    const window = { sessionId, name: tab ?? (name || folder), tab, folder, state: status, waitingFor };
    const place = cwd && places.find((p) => isInside(cwd, p.path));
    if (!place) loose.push(window);
    else of.set(place.id, [...(of.get(place.id) ?? []), window]);
  }
  return { of, loose };
}

// `claude agents` 의 waitingFor 가운데 말을 정한 것. 나머지는 적힌 그대로 보인다.
const WAITING_FOR = {
  'input needed': '그 창에서 답이나 선택을 기다립니다',
  'permission prompt': '도구 사용 허락을 기다립니다',
  'sandbox request': '도구 사용 허락을 기다립니다',
};

/** 답을 기다리는 창들 -> 「내 차례」의 줄들. 오래 기다린 것이 먼저다. waits: settleWaits 의 것. 트랙에 속하지 않는 창은 trackId 가 null 이다. */
function windowTurns({ of, loose }, waits) {
  const all = [...[...of].flatMap(([trackId, list]) => list.map((w) => ({ trackId, ...w }))), ...loose.map((w) => ({ trackId: null, ...w }))];
  return all.filter((w) => w.state === 'waiting').map(({ trackId, sessionId, name, waitingFor }) => ({
    trackId, what: '창이 답을 기다림', text: WAITING_FOR[waitingFor] ?? waitingFor ?? WAITING_FOR['input needed'],
    since: waits[sessionId] ? localMinute(new Date(waits[sessionId].since)) : null, where: name, sessionId, choices: [], id: sessionId,
  })).sort(byWait);
}

// ---- 트랙 ----

const idOf = (item) => item.suffix ?? item.name;
const sidesOf = (item) => Object.entries(item.sides ?? {}).filter(([, side]) => side).map(([repo, side]) => ({ repo, side }));

/** 원본 폴더도 아니고, 브랜치나 자기 진행 파일이 있는 행. 비교하려고 꺼내 둔 워크트리는 트랙이 아니다. */
const isTrackRow = (row) => row.suffix !== '' && sidesOf(row).some(({ side }) => side.branch || ownProgress(side).length > 0);

/** collectRows 의 결과에서 트랙이 아닌 행을 뺀다. 워크트리가 있는 트랙이면 tracks/ 에 있는 같은 이름의 파일은 보지 않는다. */
function onlyTracks(data) {
  const rows = data.rows.filter(isTrackRow);
  const names = new Set(rows.map(idOf));
  return { ...data, rows, solos: data.solos.filter((solo) => !names.has(solo.name)) };
}

/** 끊긴 태스크 표를 못 읽은 표로 바꾼다. 앞부분만 세면 남은 일이 없는 것으로 보인다. */
const dropCut = (entry) => (entry.tasks && isTableCut(entry.text) ? { ...entry, tasks: null, counts: null } : entry);

/**
 * rebase · bisect 하느라 detached 로 보이는 쪽에 원래 브랜치를 돌려준다. 그러면 진행 파일 · 상태 · MR 을 그 브랜치로 찾는다.
 * 그런 쪽과, 그런 쪽이 있는 행의 busy 는 true 다.
 */
async function withBusyBranches(row, states) {
  const sides = await Promise.all(Object.entries(row.sides).map(async ([repo, side]) => {
    const branch = side && !side.branch && !isMissing(side) && await readBusyBranch(side.path);
    return [repo, branch && states[repo]?.heads.has(branch) ? { ...side, branch, facts: factsOf(states[repo], branch), busy: true } : side];
  }));
  if (!sides.some(([, side]) => side?.busy)) return row;
  const next = { ...row, sides: Object.fromEntries(sides), busy: true };
  return { ...next, track: rowTrack(next) };
}

/** collectRows 의 결과 -> 보드가 쓰는 트랙들. 끊긴 표와 하던 rebase 를 먼저 푼다. */
async function readTracks(data) {
  const rows = await Promise.all(data.rows.map((row) => withBusyBranches({
    ...row, sides: Object.fromEntries(Object.entries(row.sides).map(([repo, side]) => [repo, side && { ...side, progress: side.progress.map(dropCut) }])),
  }, data.states)));
  return onlyTracks({ ...data, rows, solos: data.solos.map(dropCut) });
}

/** 같은 머리말(`cart-api` · `cart-web` 의 `cart-`)을 뗀 이름들 -> `api/` · `web/`. 하나뿐이면 빈 글, 이름이 겹치면 번호다. */
export function filePrefixes(names) {
  if (names.length < 2) return names.map(() => '');
  let common = names[0];
  while (!names.every((name) => name.startsWith(common))) common = common.slice(0, -1);
  const tails = names.map((name) => name.slice(common.lastIndexOf('-') + 1));
  return new Set(tails).size === names.length ? tails.map((tail) => `${tail}/`) : names.map((_, i) => `${i + 1}/`);
}

/** 트랙의 진행 파일들 -> [{ track, key, root, path, frozen, prefix, entry, tasks, at: 마지막으로 바꾼 때(ms) }]. */
async function filesOf(item) {
  const track = idOf(item);
  const own = item.sides
    ? sidesOf(item).flatMap(({ repo, side }) => ownProgress(side).map((entry) => ({ entry, key: `${repo}/${entry.file}`, root: side.path, frozen: Boolean(side.busy) })))
    : [{ entry: item, key: item.file, root: null, frozen: false }];
  const prefixes = filePrefixes(own.map(({ entry }) => entry.name));
  return Promise.all(own.map(async ({ entry, key, root, frozen }, i) => ({
    track, key, root, path: entry.path, frozen, prefix: prefixes[i], entry,
    tasks: entry.tasks && withKeys(entry.tasks),
    at: await stat(entry.path).then((s) => s.mtimeMs, () => 0),
  })));
}

/** 하던 rebase 때문에 진행 파일이 지금 폴더에 없는 트랙이면 true. 처음부터 없었는지는 알 수 없다. */
const hasHiddenPlan = (item) => sidesOf(item).some(({ side }) => side.busy && ownProgress(side).length === 0);

/** 읽지 못한 쪽이 있을 수 있는 트랙이면 true. 기획 · 시험 트랙은 레포 하나에만 있어, 행이 보이면 다 읽은 것이다. */
const isPartial = (item) => hasHiddenPlan(item) || Boolean(item.unread && !isSingleRepoTrack(item.suffix));

/** 진행 파일들의 건수 합. 표를 하나라도 읽지 못했거나, 읽지 못한 쪽이나 폴더가 없는 쪽이 있으면 null. 진행 파일이 없으면 0 이다. */
function sumCounts(files, item) {
  const sides = sidesOf(item).map(({ side }) => side);
  const broken = sides.some((side) => side.progress.some((p) => p.error));
  if (isPartial(item) || sides.some(isMissing) || files.some(({ entry }) => !entry.counts) || (files.length === 0 && broken)) return null;
  const sum = (key) => files.reduce((n, { entry }) => n + entry.counts[key], 0);
  return Object.fromEntries(['done', 'total', 'doing', 'blocked', 'waiting'].map((key) => [key, sum(key)]));
}

/**
 * 단계. 여러 개가 맞으면 뒤의 단계다. states: 쪽마다의 상태(judgeStatus 의 낱말). myTurn: 사용자의 답이나 지시를 기다린다.
 * 창이 답을 기다리면(windowWaits) 그 답 없이는 나아가지 못하므로 늘 「내 차례」다. 읽지 못한 쪽이 있으면(partial) 그 밖에는 정하지 못한다.
 * 끝: 워크트리가 없는 트랙(solo)의 할 일이 모두 끝났다. 병합: 모든 쪽이 병합됐거나 시작 전이다. 검토: 열린 MR 이 있다.
 */
export function stageOf({ states, counts, myTurn, windowWaits = false, partial = false, solo = false }) {
  if (windowWaits) return '내 차례';
  if (partial) return '?';
  if (solo && isAllDone(counts)) return '끝';
  const real = states.filter((s) => s !== STATE.detached);
  if (real.includes(STATE.merged) && real.every((s) => s === STATE.merged || s === STATE.idle)) return '병합';
  if (real.includes(MR_OPEN)) return '검토';
  if (myTurn) return '내 차례';
  if (real.some((s) => s === STATE.doing || s === STATE.pushed) || (counts && counts.done + counts.doing + counts.blocked > 0)) return '작업';
  return real.includes(STATE.unknown) || !counts ? '?' : '대기';
}

/** 마지막 근거: 이 브랜치의 마지막 커밋과 진행 파일을 바꾼 때 가운데 늦은 것 -> { at: ms, from } | null. */
function lastSign(item, files, states) {
  const commits = sidesOf(item).filter(({ side }) => side.branch && !side.facts.unknown && (!side.facts.inBase || side.facts.created)) // 받아 온 커밋은 이 트랙의 일이 아니다
    .map(({ repo, side }) => ({ at: Date.parse(states[repo]?.heads.get(side.branch)?.at), from: '커밋' }));
  const signs = [...commits, ...files.map(({ at }) => ({ at, from: '진행 파일' }))].filter(({ at }) => at > 0);
  return signs.sort((a, b) => b.at - a.at)[0] ?? null;
}

/** 트랙 하나의 보드 자료. windows 는 그 트랙의 창들이고, 창을 읽지 못했으면 null 이다. */
function boardTrack(item, { files, doneAt, windows, myTurn, mrs, baseBranch, streams, repoStates, now }) {
  const id = idOf(item);
  const sides = sidesOf(item).map(({ repo, side }) => ({ side, mr: isMissing(side) ? null : pickMr(mrs[repo], side.branch, baseBranch) }));
  const counts = sumCounts(files, item);
  const newest = [...files].sort((a, b) => b.at - a.at).map(({ entry }) => entry);
  const stage = stageOf({
    states: sides.map(({ side, mr }) => (isMissing(side) ? STATE.unknown : judgeStatus(side, side.facts, mr))), counts, myTurn,
    windowWaits: Boolean(windows?.some((w) => w.state === 'waiting')), partial: isPartial(item), solo: !item.sides,
  });
  const last = lastSign(item, files, repoStates);
  const [mr] = sides.map((s) => s.mr).filter(Boolean)
    .sort((a, b) => (b.state === 'opened') - (a.state === 'opened') || (a.updated_at < b.updated_at ? 1 : -1));
  const goal = newest.map(({ meta }) => meta.goal).find((v) => v && !/^<[^<>]*>$/.test(v));
  const label = newest.map((entry) => entry.title && trackLabel(entry.title)).find(Boolean);
  return {
    id,
    label: label ?? windows?.find((w) => w.tab)?.tab ?? id,
    goal: goal ? unmark(goal) : null,
    kind: item.track.kind === '?' ? null : item.track.kind,
    stream: streams?.find((s) => s.id === item.track.stream)?.title ?? null,
    stage,
    stalled: Boolean(windows && counts?.doing && last) && !windows.some((w) => w.state === 'busy') && now - last.at > STALL_MS,
    windows: windows && windows.map(({ sessionId, name, state }) => ({ sessionId, name, state })),
    counts,
    lastAt: last && new Date(last.at).toISOString(),
    lastFrom: last && last.from,
    mr: mr ? { id: `${mr.mark || '!'}${mr.iid}`, url: mr.web_url ?? null, state: mr.state } : null,
    tasks: files.flatMap((file) => (file.tasks ?? []).map((t) => ({
      id: file.prefix + t.id,
      title: shortTitle(t.task) || t.id,
      detail: t.task,
      status: t.status,
      deps: parseDeps(t.deps, file.tasks.map((other) => other.id)).map((dep) => file.prefix + dep),
      reason: t.reason,
      doneAt: t.status === 'done' ? doneAt.get(file)[t.key] ?? null : null,
    }))),
  };
}

/** 보이는 차례: 창이 답을 기다리는 트랙, 창이 일하는 트랙, 보통 트랙, 모두 끝난 트랙. 같은 것끼리는 가닥 순서 그대로다. */
const rankOf = ({ windows, counts, stage }) => {
  if (windows?.some((w) => w.state === 'waiting')) return 0;
  if (windows?.some((w) => w.state === 'busy')) return 1;
  return isAllDone(counts) || (stage === '병합' && counts?.total === 0) ? 3 : 2;
};

/** myTurn 의 unread 가운데 진행 파일의 표나 칸을 읽지 못한 것이면 true. 파일째 못 읽은 것은 errors 에 있고, 진행 파일이 없는 것은 실패가 아니다. */
const isUnreadPart = (text) => /\((?:진행 파일 .+ 의 .+|메타의 종류)\)$/.test(text);

const NEEDS_APPROVAL = /승인\s*필요(?!\s*(?:없|하지\s*않))/;

/**
 * 사용자가 승인해야 시작하는 할 일 -> 「내 차례」의 줄들. 글이나 상태의 괄호에 「승인 필요」가 있고, 의존 칸의 일이 모두 끝난 것이다.
 * 결정을 기다리는 줄(isPendingDecision)은 myTurn 이 「결정 대기」로 세므로 뺀다.
 */
function approvalsOf(files) {
  return files.flatMap(({ track, key, tasks }) => (tasks ?? []).filter((t) => {
    if (t.status === 'done' || isPendingDecision(t.task, t.status) || ![t.task, t.note ?? ''].some((text) => NEEDS_APPROVAL.test(text))) return false;
    return parseDeps(t.deps, tasks.map((other) => other.id)).every((id) => tasks.some((other) => other.id === id && other.status === 'done'));
  }).map((t) => {
    const more = NEEDS_APPROVAL.test(t.note ?? '') && t.note.trim() !== '승인 필요'; // 상태의 괄호에 승인할 내용을 적기도 한다
    return { name: track, what: '승인 필요', text: more ? `${t.task} (${t.note})` : t.task, since: null, id: `${key}/${t.key}` };
  }));
}

/** 기본 브랜치에 없는 커밋 수. 읽지 못하면 null. */
async function countAhead({ path: folder, head }, state, baseBranch) {
  const base = `${state?.hasRemote ? 'refs/remotes/origin' : 'refs/heads'}/${baseBranch}`;
  return git(folder, ['rev-list', '--count', head, '--not', base]).then((text) => Number(text), () => null);
}

/** 병합할 쪽들 [{ repo, branch, head, count }] -> 「병합 승인」 줄의 글. 읽지 못한 값은 null 이다. */
export const mergeText = (sides) => sides
  .map(({ repo, branch, head, count }) => `${repo} ${branch ?? '브랜치 알 수 없음'} ${head?.slice(0, 7) ?? '커밋 알 수 없음'} 까지 ${count === null ? '커밋 수 알 수 없음' : `커밋 ${count}개`}`).join(', ');

/**
 * myTurn 의 줄 -> { text, about }. text: 무엇에 답하는지 보이는 글. about: 글에 없지만, 바뀌면 다른 일이 되는 것. 둘 다 key 에 들어간다.
 * used: 앞의 줄이 쓴 진행 파일들. 이름이 같은 파일이 둘이면 줄도 둘이다.
 */
async function pointOf({ what, text, since }, item, { files, mrs, baseBranch, repoStates, used }) {
  if (what.startsWith('결정 대기')) {
    const file = files.find((f) => !used.has(f) && f.entry.counts?.decide > 0 && text === `진행 파일 ${f.entry.file}`);
    used.add(file);
    return { text: file.tasks.filter((t) => isPendingDecision(t.task, t.status)).map((t) => t.task).join(' / '), id: file.key };
  }
  if (what === '기한 지난 협의') return { text: text ?? `기한 ${since}`, about: since };
  if (what === '병합 승인') {
    const pushed = sidesOf(item).filter(({ repo, side }) => [STATE.pushed, MR_OPEN].includes(judgeStatus(side, side.facts, pickMr(mrs[repo], side.branch, baseBranch))));
    const sides = await Promise.all(pushed.map(async ({ repo, side }) => ({ repo, branch: side.branch, head: side.head, count: await countAhead(side, repoStates[repo], baseBranch) })));
    return { text: mergeText(sides), about: sides.map(({ head }) => head) };
  }
  if (what.startsWith('눈 확인') || what === '커밋 · 푸시') return { text, about: sidesOf(item).map(({ side }) => side.head) };
  return { text };
}

/**
 * 「내 차례」의 줄마다 key 와 tooLong 을 붙인다. key 는 답을 그 줄에만 잇는 데 쓴다. 갱신해도 같고, 줄이 가리키는 것(글과 about)이 바뀌면 달라진다.
 * 글이 같은 줄이 둘이면 id 를 더해 가린다. 번호로 가리면, 앞의 것이 끝났을 때 뒤의 것이 그 번호를 물려받는다.
 */
function withTurnKeys(turns) {
  const hashOf = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('base64url').slice(0, 12);
  const all = turns.map(({ about = null, id = null, ...turn }) => ({ turn, id, key: hashOf(turn.trackId, turn.what, turn.text, about) }));
  const twins = Map.groupBy(all, ({ key }) => key);
  return all.map(({ turn, id, key }) => ({ ...turn, tooLong: [...(turn.text ?? '')].length > ANSWER_MAX, key: twins.get(key).length > 1 ? hashOf(key, id) : key }));
}

/** 결정 기록의 열린 질문들 -> 「이슈」의 승인 대기 · 다른 팀 답 대기. */
const questionsOf = (decisions) => decisions.filter((d) => d.log).flatMap(({ name, log }) => openQuestions(log).map((q) => ({
  trackId: name, id: q.id, title: shortTitle(q.text), detail: q.text, status: q.to ? 'waiting_other' : 'approval', since: q.at, to: q.to ?? null,
})));

/**
 * 결정 기록에 적은 이슈들 -> { issues, unread: [{ name, message }] }. 해결한 지 RESOLVED_MS 가 넘은 것은 뺀다.
 * status 는 open · review · resolved 다. since 는 그 상태가 된 때, note 는 검토 글이나 해결의 근거다.
 */
function issuesOf(decisions, now) {
  const from = localMinute(new Date(now - RESOLVED_MS));
  const unread = [];
  const issues = decisions.filter((d) => d.log).flatMap(({ name, text }) => {
    try {
      return [...parseIssues(text).values()].filter(({ resolved }) => !resolved || resolved.at >= from).map(({ id, at, title, detail, review, resolved }) => {
        const last = resolved ?? review ?? { at, text: null };
        return { trackId: name, id, title, detail, status: resolved ? 'resolved' : review ? 'review' : 'open', since: last.at, note: last.text };
      });
    } catch (err) {
      unread.push({ name: `이슈 기록 ${name}`, message: err.message });
      return [];
    }
  });
  return { issues, unread };
}

/** 메인 창 -> { sessionId, name }. 그 세션이 자료에 열린 창으로 없으면 null. 다른 창으로 대신하지 않는다. */
export function mainOf({ tracks, looseWindows }, sessionId) {
  const hit = [...tracks.flatMap((t) => t.windows ?? []), ...looseWindows].find((w) => w.sessionId === sessionId);
  return hit ? { sessionId: hit.sessionId, name: hit.name } : null;
}

/**
 * 작업공간의 보드 자료. 꼴은 board-view.mjs 가 그리는 것과 같다.
 * unread: 읽지 못한 것이 있나. windows 는 열린 창, records 는 레포 · 진행 파일 · 결정 기록이다. true 면 빈 칸이 「없음」이 아니다.
 * told: 부르는 쪽이 알림에 넣을 줄들.
 * mr: noMrs() 의 상태. 되풀이해 부를 때 같은 것을 넘기면 MR 을 정한 간격으로만 읽는다.
 * look(적어 둔 { pauses, rows }, 이번에 보인 줄들) -> 지금의 { pauses, rows }. 상태 파일에 적는다(board-server.mjs 의 boardCells).
 * stateFile: 끝난 때를 적어 두는 파일. 폴더는 있어야 한다. intervalSec: 되풀이하는 간격, 한 번이면 null.
 */
export async function collectBoard(workspace, {
  mr = noMrs(), stateFile = path.join(tracksDir(workspace.name), '..', 'board-state.json'), now = Date.now(), intervalSec = null, agents: listAgents = readAgents, told = [],
  look = async (saved) => saved,
} = {}) {
  const settings = boardSettings(workspace);
  const notices = [...told];
  const [all, agents, labels] = await Promise.all([
    collectRows(workspace),
    listAgents().catch(() => { notices.push('열린 창을 읽지 못했습니다. claude agents 명령이 없거나 실패했습니다.'); return null; }),
    readTabs(tabLabelsBySession),
    refreshMrs(mr, settings, now),
  ]);
  const data = await readTracks(all);
  // rebase 하는 중인 트랙에 커밋 · 푸시나 병합을 하라고 하지 않는다. myTurn 은 읽지 못한 행에 그 줄을 만들지 않는다
  const turn = boardTurn({ ...data, rows: data.rows.map((row) => (row.busy ? { ...row, unread: true } : row)) }, { mrs: mr.mrs, baseBranch: settings.baseBranch, today: localDay(new Date(now)) });
  const questions = questionsOf(data.decisions);
  const written = issuesOf(data.decisions, now);
  const items = arrangeTracks(data.rows, data.solos, workspace.streams).groups.flatMap((g) => g.items);
  const files = new Map(await Promise.all(items.map(async (item) => [item, await filesOf(item)])));

  const places = data.rows.flatMap((row) => sidesOf(row).map(({ side }) => ({ id: row.suffix, path: side.path })));
  const windows = placeWindows(agents ?? [], labels, places);
  const everyWindow = [...[...windows.of.values()].flat(), ...windows.loose];
  const windowsOf = (id) => (agents ? windows.of.get(id) ?? [] : null);

  const allFiles = [...files.values()].flat();
  const itemOf = new Map(items.map((item) => [idOf(item), item]));
  const used = new Set();
  const asks = (await Promise.all([
    ...turn.turns.map(async (line) => {
      const item = itemOf.get(line.name); // 트랙이 없는 결정 기록의 질문이면 undefined 다
      return { ...line, ...await pointOf(line, item, { files: files.get(item), mrs: mr.mrs, baseBranch: settings.baseBranch, repoStates: data.states, used }) };
    }),
    ...approvalsOf(allFiles),
  ])).map(({ name, what, text, about, id, since }) => {
    const trackId = name.replace(/ \(트랙 없음\)$/, '');
    const asked = questions.find((q) => q.trackId === trackId && what === `질문 ${q.id}`);
    const where = windowsOf(trackId)?.map((w) => w.name).join(', ') || null;
    return { trackId, what, text, about, id, since: asked?.since ?? since, where, sessionId: null, choices: asked ? choicesOf(asked.detail) : [] };
  }).sort(byWait);
  const turnsAt = (waits) => withTurnKeys([...windowTurns(windows, waits), ...asks]);
  /** 그 작업의 줄이 보이지 않는 까닭이 읽지 못한 것일 수 있으면 true. */
  const blind = (trackId) => data.errors.length > 0 || turn.unread.some((text) => text.startsWith(`${trackId} (`))
    || data.rows.some((row) => row.suffix === trackId && Boolean(row.busy || row.unread));

  let doneAt;
  let turns;
  const freshMs = Math.max(FRESH_MS, 2000 * (intervalSec ?? 0));
  const settle = (state) => settleDone(state, allFiles, { now, freshMs });
  try {
    const settled = await settle(await readState(stateFile));
    doneAt = settled.doneAt;
    const next = agents ? settleWaits(settled.state, everyWindow, now, freshMs) : settled.state;
    turns = turnsAt(next.waits ?? {});
    const kept = await look({ pauses: next.pauses ?? {}, rows: next.rows ?? null }, { at: new Date(now).toISOString(), turns, blind });
    await writeWhole(stateFile, `${JSON.stringify({ ...next, ...kept }, null, 1)}\n`);
  } catch (err) {
    notices.push(`보드의 상태 파일을 쓰지 못했습니다: ${err.message}`);
    doneAt ??= (await settle({ version: 1, tracks: {} })).doneAt;
    turns ??= turnsAt({});
  }

  const waiting = new Set(asks.map((t) => t.trackId));
  const tracks = items.map((item) => boardTrack(item, {
    files: files.get(item), doneAt, windows: windowsOf(idOf(item)), myTurn: waiting.has(idOf(item)), mrs: mr.mrs, baseBranch: settings.baseBranch,
    streams: workspace.streams, repoStates: data.states, now,
  }));

  const busy = (agents ?? []).filter((a) => a.kind === 'interactive' && a.status === 'busy').length;
  if (busy > WINDOW_LIMIT) notices.unshift(`작업 중인 창이 ${busy}개입니다. ${WINDOW_LIMIT}개까지를 권합니다.`);
  if (mr.mrFailed.length > 0) notices.push(`병합 요청 목록을 읽지 못했습니다: ${mr.mrFailed.join(', ')}`);
  notices.push(...[...data.errors, ...written.unread].map(({ name, message }) => `읽지 못했습니다. ${name}: ${message}`));
  const unread = turn.unread.filter(isUnreadPart);
  if (unread.length > 0) notices.push(`읽지 못한 칸이 있습니다: ${unread.join(', ')}`);
  const hidden = data.rows.filter(hasHiddenPlan).map(idOf);
  if (hidden.length > 0) notices.push(`rebase 하는 중이라 진행 파일을 찾지 못했습니다: ${hidden.join(', ')}`);
  return {
    workspace: workspace.name,
    generatedAt: new Date(now).toISOString(),
    intervalSec,
    notices,
    turns,
    tracks: tracks.map((track) => ({ track, rank: rankOf(track) })).sort((a, b) => a.rank - b.rank).map(({ track }) => track),
    looseWindows: windows.loose.map(({ sessionId, name, folder, state }) => ({ sessionId, name, folder, state })),
    issues: [...questions, ...written.issues],
    main: null, // 부르는 쪽이 mainOf 로 채운다
    unread: { windows: !agents, records: data.errors.length + written.unread.length + unread.length + hidden.length > 0 },
  };
}
