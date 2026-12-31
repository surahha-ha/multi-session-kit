// 「내 차례」: 사용자가 할 일을 모든 트랙에서 모은다. 결정 기록과 요구 표를 읽는 규칙도 여기에 둔다.
// 순수 함수만 둔다. 파일은 pair-status.mjs 와 decide.mjs 가 읽는다.
// 읽지 못한 것은 「못 읽음」으로 따로 돌려준다. 확인하지 못한 것을 「없음」으로 보이지 않는다.
import { hideCode, isAllDone, isMissing, isUpstreamGone, rowProgress, sectionLines, sectionTable, STATE } from './track-state.mjs';

// ---- 결정 기록 ----

const AT = String.raw`(?<at>\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]) (?:[01]\d|2[0-3]):[0-5]\d)`;
const QUESTION = new RegExp(String.raw`^- (?<id>Q[1-9]\d*) · ${AT}(?: · 상대 (?<to>[^—·]+))? — (?<text>\S.*)$`);
const DECISION = new RegExp(String.raw`^- (?<id>D[1-9]\d*) · ${AT}(?: · (?<answers>Q\d+) 의 답)?(?: · (?<replaces>D\d+) 대체)? — (?<text>\S.*)$`);

// 이슈만 인용(`>`)으로 적는다. 창마다 키트의 판이 다르고, 옛 판의 parseDecisions 는 `- I1` 에서 멈추지만 인용은 건너뛴다
const ISSUE = new RegExp(String.raw`^> (?<id>I[1-9]\d*) · ${AT}(?: · (?<step>검토|해결))? — (?<text>\S.*)$`);

/** 기록에 적을 수 있는 시각(`YYYY-MM-DD HH:mm`)이면 true. */
export const isRecordTime = (at) => new RegExp(`^${AT}$`).test(at);

/** 기록에 붙는 말. 예: ['Q3 의 답', 'D2 대체']. */
export const recordNotes = ({ to, answers, replaces, step }) => (
  [to && `상대 ${to}`, answers && `${answers} 의 답`, replaces && `${replaces} 대체`, step].filter(Boolean));

/** 기록 -> 파일의 한 줄. 기록 = { id, at, text, to(질문의 상대), answers, replaces, step(이슈의 검토 · 해결) }. */
export const recordLine = (record) => `${record.id.startsWith('I') ? '>' : '-'} ${[record.id, record.at, ...recordNotes(record)].join(' · ')} — ${record.text}`;

/**
 * log(Map: 번호 -> 기록)에 기록 하나를 더한다. 답한 질문에는 answeredBy, 대체된 결정에는 replacedBy 를 적는다.
 * 기록끼리 맞지 않으면 까닭을 든 오류를 낸다. 읽을 때와 적을 때가 같은 규칙을 쓴다.
 */
export function addRecord(log, record) {
  const { id, answers, replaces } = record;
  if (log.has(id)) throw new Error(`번호가 겹친다: ${id}`);
  const pointed = (target, kind) => {
    if (!target.startsWith(kind) || !log.has(target)) throw new Error(`없는 번호다: ${target}`);
    return log.get(target);
  };
  const question = answers && pointed(answers, 'Q');
  if (question && question.answeredBy) throw new Error(`이미 답한 질문이다: ${answers} (답 ${question.answeredBy})`);
  const old = replaces && pointed(replaces, 'D');
  if (old && old.replacedBy) {
    let valid = old;
    while (valid.replacedBy) valid = log.get(valid.replacedBy);
    throw new Error(`이미 대체된 결정이다: ${replaces}. 지금 유효한 번호는 ${valid.id} 다`);
  }
  if (question) question.answeredBy = id;
  if (old) old.replacedBy = id;
  log.set(id, { ...record });
}

/**
 * 결정 기록 파일의 내용 -> Map(번호 -> 기록). 적은 순서다.
 * 빈 줄 · 제목(`#`) · 인용(`>`)이 아닌 줄은 모두 기록이어야 한다. 아니면 줄 번호(err.line)가 든 오류를 낸다.
 */
export function parseDecisions(text) {
  const log = new Map();
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const bad = (line, why) => Object.assign(new Error(`${line}번째 줄: ${why}`), { line });
  if (!text.endsWith('\n')) throw bad(lines.length, '줄바꿈으로 끝나지 않는다. 쓰다가 멈춘 줄일 수 있다');
  lines.forEach((line, i) => {
    if (/^(?:#|>|\s*$)/.test(line)) return;
    const found = QUESTION.exec(line) ?? DECISION.exec(line);
    if (!found) throw bad(i + 1, '결정 기록의 꼴이 아니다');
    try {
      addRecord(log, { ...found.groups });
    } catch (err) {
      throw bad(i + 1, err.message);
    }
  });
  return log;
}

/** 아직 답하지 않은 질문. */
export const openQuestions = (log) => [...log.values()].filter((r) => r.id.startsWith('Q') && !r.answeredBy);

/** 결정. 대체된 것도 든다. */
export const decisionsOf = (log) => [...log.values()].filter((r) => r.id.startsWith('D'));

// ---- 이슈 ----

/** 이슈의 본문 -> { title: 첫 ` — ` 의 앞, detail: 그 뒤, 없으면 빈 글 }. */
export function issueParts(text) {
  const [title, ...rest] = text.split(' — ');
  return { title, detail: rest.join(' — ') };
}

/**
 * issues(Map: 번호 -> { id, at, title, detail, review, resolved })에 이슈 기록 하나를 더한다. review 와 resolved 는 { at, text } 나 null 이다.
 * 맞지 않으면 까닭을 든 오류를 낸다. 읽을 때와 적을 때가 같은 규칙을 쓴다.
 */
export function addIssue(issues, { id, at, step, text }) {
  const issue = issues.get(id);
  if (!step) {
    if (issue) throw new Error(`번호가 겹친다: ${id}`);
    issues.set(id, { id, at, ...issueParts(text), review: null, resolved: null });
    return;
  }
  if (!issue) throw new Error(`없는 번호다: ${id}`);
  if (issue.resolved) throw new Error(`이미 해결한 이슈다: ${id}. 다시 났으면 issue 로 새로 적는다`);
  issue[step === '검토' ? 'review' : 'resolved'] = { at, text };
}

/**
 * 결정 기록 파일의 내용 -> 이슈의 Map. 적은 순서다. `> I<숫자>` 로 시작하는 줄만 본다. 꼴이 틀리면 줄 번호(err.line)가 든 오류를 낸다.
 * parseDecisions 와 따로 읽는다. 이슈 줄이 깨져도 질문과 결정은 읽게 한다. 쓰다가 멈춘 파일은 parseDecisions 가 거른다.
 */
export function parseIssues(text) {
  const issues = new Map();
  text.split(/\r?\n/).forEach((line, i) => {
    if (!/^> I\d/.test(line)) return;
    try {
      const found = ISSUE.exec(line);
      if (!found) throw new Error('이슈 기록의 꼴이 아니다');
      addIssue(issues, found.groups);
    } catch (err) {
      throw Object.assign(new Error(`${i + 1}번째 줄: ${err.message}`), { line: i + 1 });
    }
  });
  return issues;
}

/** 해결하지 않은 이슈. 검토 중인 것도 든다. */
export const openIssues = (issues) => [...issues.values()].filter((issue) => !issue.resolved);

// ---- 요구 표 ----

const GOALS = '## 완료 기준';

/**
 * 「완료 기준」 절의 요구 표 -> [{ id, text, byUser: 사용자가 확인한다, blank: 결과가 비었다 }].
 * 표가 없으면 null(옛 체크 목록), 표를 읽지 못하면 '?' 다.
 * 결과의 `-` · `—` · `<...>` 자리표시와 「미확인」으로 시작하는 글도 빈 것이다.
 */
export function parseRequirements(text) {
  const table = sectionTable(hideCode(text), GOALS);
  if (!table) return null;
  if (table.length === 0) return '?';
  const [header, ...rows] = table;
  const at = ['R', '요구', '확인 방법', '결과'].map((name) => header.indexOf(name));
  if (at.includes(-1) || rows.some((cells) => cells.length !== header.length)) return '?';
  return rows.map((cells) => {
    const [id, want, how, result] = at.map((i) => cells[i]);
    return { id, text: want, byUser: how.replace(/`/g, '').trim().startsWith('사용자'), blank: /^(?:[-—]|<[^<>]*>|미확인.*)?$/.test(result) };
  });
}

/** 「완료 기준」 절의 비어 있는 체크 칸 수. 요구 표가 없는 옛 진행 파일에 쓴다. */
export const countOpenChecks = (text) => sectionLines(hideCode(text), GOALS).filter((line) => /^[-*] \[ \]/.test(line)).length;

// ---- 내 차례 ----

/** 날짜 사이의 날 수. */
const daysFrom = (since, today) => Math.round((Date.parse(today) - Date.parse(since)) / 86400000);

const agoText = (since, today) => (daysFrom(since, today) > 0 ? `${daysFrom(since, today)}일 전` : '오늘');

const nameOf = (item) => (item.sides ? item.suffix : item.name);

const lastDay = (dates) => dates.filter(Boolean).sort().at(-1) ?? null;

/** 트랙이 쓰는 진행 파일 항목들. 읽지 못한 파일은 뺀다. */
const ownOf = (item) => (item.sides ? rowProgress(item) : [item].filter((p) => !p.error));

/** 읽지 못한 진행 파일 항목들. 이 트랙의 것일 수 있다. */
const brokenOf = (item) => (item.sides ? Object.values(item.sides).filter(Boolean).flatMap((side) => side.progress) : [item]).filter((p) => p.error);

const isDone = (own) => own.length > 0 && own.every((p) => isAllDone(p.counts));

/** 상태로는 할 일을 정하지 못하는 쪽들과 그 까닭. 예: `web 의 폴더 없음`. detached 는 시험 트랙에서만 정상이다. */
function sideProblems(sides, kind) {
  const why = ({ side, state }) => {
    if (state === STATE.unknown) return isMissing(side) ? '폴더 없음' : '상태';
    return state === STATE.detached && kind !== '시험' ? '브랜치 없음' : null;
  };
  return sides.filter(why).map((s) => `${s.repo} 의 ${why(s)}`);
}

/** 자기 진행 파일에 결과가 빈 요구가 없으면 true. */
const isMet = ({ requirements, openChecks }) => (requirements === null ? openChecks === 0 : requirements !== '?' && !requirements.some((r) => r.blank));

/** 결과가 빈 것 가운데 사용자가 확인할 것이 아닌 것. 없으면 null. */
function leftText({ requirements, openChecks }) {
  if (requirements === null) return openChecks > 0 ? `빈 항목 ${openChecks}개` : null;
  const ids = requirements === '?' ? [] : requirements.filter((r) => r.blank && !r.byUser).map((r) => r.id);
  return ids.length > 0 ? `빈 결과 ${ids.join(', ')}` : null;
}

/**
 * 트랙 하나의 할 일. 자기 진행 파일만 본다. -> { turns, unread }.
 * sides: [{ repo, side, state }]. asks: 그 트랙에 사용자의 답을 기다리는 질문이 있거나, 있는지 모른다.
 */
function trackTurns(item, { today, sides, asks }) {
  const name = nameOf(item);
  const { kind, due, party } = item.track;
  const own = ownOf(item);
  const broken = brokenOf(item);
  const turns = [];
  const unread = broken.map((p) => `${name} (진행 파일 ${p.file})`);
  const lastCommit = (list) => lastDay(list.map((s) => s.side.date));
  const add = (what, since, text, when = since && agoText(since, today)) => turns.push({ name, what, since, when, text });
  const missed = (p, part) => unread.push(`${name} (진행 파일 ${p.file} 의 ${part})`);
  if (kind === '?' && own.length > 0) unread.push(`${name} (메타의 종류)`);
  for (const p of own) {
    if (!p.counts) missed(p, '태스크 표');
    else if (p.counts.decide > 0) add(`결정 대기 ${p.counts.decide}건`, null, `진행 파일 ${p.file}`);
    if (p.requirements === '?') missed(p, '요구 표');
  }
  const done = isDone(own);
  if (kind === '협의' && !done) {
    if (due === '?') own.forEach((p) => missed(p, '기한'));
    else if (due && due < today) add('기한 지난 협의', due, party && `상대 ${party}`, `${daysFrom(due, today)}일 지남`);
  }
  if (!done) return { turns, unread };

  for (const p of own) {
    if (Array.isArray(p.requirements)) {
      for (const r of p.requirements) if (r.byUser && r.blank) add(`눈 확인 ${r.id}`, lastCommit(sides), r.text);
    }
    const left = leftText(p);
    if (left) add('마무리 필요', null, own.length > 1 ? `${left} (${p.file})` : left);
  }
  if (asks || item.unread || broken.length > 0 || sideProblems(sides, kind).length > 0 || !own.every(isMet)) return { turns, unread };

  // 일은 끝났고 사용자의 지시만 남았다. 커밋이나 푸시를 할 쪽이 있으면 그것이 먼저다
  const doing = sides.filter((s) => s.state === STATE.doing);
  const pushed = sides.filter((s) => s.state === STATE.pushed);
  if (doing.length > 0) add('커밋 · 푸시', null, doing.map(({ repo, side }) => repo + (isUpstreamGone(side) ? '(원격 브랜치 지워짐)' : '')).join(', '));
  else if (pushed.length > 0) add('병합 승인', lastCommit(pushed), null);
  return { turns, unread };
}

/**
 * 어느 줄에도 없는 트랙을 빼도 되는지 마지막에 한 번 본다 -> 판정하지 못한 까닭들. 빼도 되면 [] 다.
 * 태스크가 남은 트랙과, 모든 쪽이 병합됨 · 시작 전인 트랙은 빼도 된다.
 */
function whyAbsent(item, sides) {
  const own = ownOf(item);
  if (own.length > 0 && !isDone(own)) return [];
  const why = sideProblems(sides, item.track.kind);
  const open = why.length > 0 || sides.some(({ state }) => state === STATE.doing || state === STATE.pushed);
  if (!open && own.length === 0) return [];
  if (item.unread) why.push('읽지 못한 레포 있음');
  if (why.length > 0 || !open) return why;
  return ['진행 파일 없음']; // 진행 파일이 있고 끝난 트랙이면 커밋 · 푸시나 병합 승인이 이미 적혔다
}

/** 기다린 날이 오래된 것부터. 날이 없는 것은 뒤. */
const byWait = (a, b) => (a.since ?? '9').localeCompare(b.since ?? '9');

/**
 * collectRows 의 결과에서 사용자가 할 일을 모은다.
 * today: `YYYY-MM-DD`. stateOf(side, <쪽>): 그 쪽의 상태.
 * -> { turns: 내 차례, waits: 상대의 답을 기다리는 질문, unread: 못 읽은 것 }. 줄 하나 = { name, what, since, when, text }.
 */
export function myTurn({ rows, solos, decisions, lost }, { today, stateOf }) {
  const items = [...rows.filter((r) => r.suffix !== ''), ...solos];
  const names = new Set(items.map(nameOf));
  const turns = [];
  const waits = [];
  const unread = [];
  const asking = new Set();
  const told = new Set(); // 결정 기록의 줄이 있는 트랙
  for (const { name, log, error } of decisions) {
    const title = names.has(name) || lost ? name : `${name} (트랙 없음)`; // 읽지 못한 트랙이 있으면 없다고 하지 않는다
    if (error) {
      asking.add(name);
      told.add(name);
      unread.push(`${title} (결정 기록${error.line ? ` ${error.line}번째 줄` : ''})`);
      continue;
    }
    for (const q of openQuestions(log)) {
      told.add(name);
      const since = q.at.slice(0, 10);
      const line = { name: title, since, when: agoText(since, today), text: q.text };
      if (q.to) waits.push({ ...line, what: `${q.id} → ${q.to}` });
      else {
        asking.add(name);
        turns.push({ ...line, what: `질문 ${q.id}` });
      }
    }
  }
  for (const item of items) {
    const name = nameOf(item);
    const sides = Object.entries(item.sides ?? {}).filter(([, side]) => side).map(([repo, side]) => ({ repo, side, state: stateOf(side, repo) }));
    const found = trackTurns(item, { today, sides, asks: asking.has(name) });
    turns.push(...found.turns);
    unread.push(...found.unread);
    if (!told.has(name) && found.turns.length + found.unread.length === 0) unread.push(...whyAbsent(item, sides).map((why) => `${name} (${why})`));
  }
  return { turns: turns.sort(byWait), waits: waits.sort(byWait), unread };
}

const turnLine = ({ name, what, when, text }) => `  ${[name, what, when].filter(Boolean).join(' · ')}${text ? `: ${text}` : ''}`;

/** myTurn 의 결과 -> 줄들. failed: 읽지 못한 레포나 파일이 있다. max: 보일 「내 차례」 줄 수. */
export function turnLines({ turns, waits, unread }, { failed, max = Infinity }) {
  const missed = failed || unread.length > 0;
  const lines = [turns.length > 0 ? `내 차례 ${turns.length}건` : `내 차례 없음${missed ? ' (못 읽은 것 있음)' : ''}`];
  lines.push(...turns.slice(0, max).map(turnLine));
  if (turns.length > max) lines.push(`  … 외 ${turns.length - max}건`);
  if (waits.length > 0) lines.push(`상대 답 대기 ${waits.length}건`, ...waits.map(turnLine));
  if (unread.length > 0) lines.push(`못 읽음: ${unread.join(', ')}`);
  return lines;
}
