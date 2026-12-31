// 작업 보드의 버튼이 쓰는 길: 세션 번호로 Claude Code 창 하나를 찾아 글과 키를 보낸다. herdr 의 명령을 부른다.
// 보낼 수 있는지 모르면 보내지 않는다. 스스로 다시 보내지 않는다. 결과는 모두 { ok, message } 이고, message 는 화면에 그대로 보일 말이다. 창에 들어갔는지 모르면 unsure: true 가 붙는다.
import { execFile } from 'node:child_process';
import { readAgents } from './board-data.mjs';

const CALL_MS = 10 * 1000;
const LOOK_MS = 6 * 1000; // 화면은 15초까지 기다린다. problem 과 states 를 이어 불러도 그 안이다
const STOP_WAIT_MS = 5 * 1000;
const STOP_POLL_MS = 250;

const NOT_SENT = '보내지 않았습니다.';
export const SAY = {
  noHerdr: `herdr 가 답하지 않아 ${NOT_SENT}`,
  noAgents: `창이 승인을 기다리는지 읽지 못해 ${NOT_SENT}`,
  gone: `그 창을 찾지 못해 ${NOT_SENT} 창이 닫혔을 수 있습니다.`,
  twins: `같은 세션을 연 창이 둘 이상이라 ${NOT_SENT}`,
  asking: `그 창에 승인이나 선택 창이 떠 있어 ${NOT_SENT} 그 창에서 직접 답해 주세요.`,
  shell: `그 창의 입력 칸이 셸 명령 상태(!)라 ${NOT_SENT} 그 창에서 ! 를 지워 주세요.`,
  draft: '그 창의 입력 칸에 쓰다 만 글이 있습니다. 창에서 보내거나 지운 뒤 다시 눌러 주세요.',
  noInput: `그 창의 입력 칸을 확인하지 못해 ${NOT_SENT} 창을 확인해 주세요.`,
  unknown: `그 창의 상태를 알 수 없어 ${NOT_SENT} 창을 확인해 주세요.`,
  notBusy: `그 창은 지금 일하는 중이 아니라 ${NOT_SENT}`,
  busy: `그 창은 이미 일하는 중이라 ${NOT_SENT}`,
  unsure: '보냈는지 알 수 없습니다. 창을 확인해 주세요.',
};
const no = (message) => ({ ok: false, message });

/** herdr 를 셸 없이 부른다 -> stdout. 오류에는 stderr 를 붙인다. */
const runHerdr = (args) => new Promise((resolve, reject) => {
  execFile('herdr', args, { windowsHide: true, timeout: CALL_MS, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err) reject(Object.assign(err, { stderr }));
    else resolve(stdout);
  });
});

/** 보내는 명령의 오류 -> 결과. 보내기 전에 거절된 것이 분명할 때만 보내지 않았다고 한다. */
function sendError(err) {
  if (err.code === 'ENOENT') return no(SAY.noHerdr);
  let code = null;
  try {
    ({ code } = JSON.parse(err.stderr).error);
  } catch { /* herdr 의 오류 꼴이 아니다 */ }
  const why = { agent_blocked: SAY.asking, agent_not_found: SAY.gone }[code];
  return why ? no(why) : { ...no(SAY.unsure), unsure: true };
}

/** 색 표시(SGR)의 숫자들이 글자를 흐리게나 회색으로 바꾸면 true, 보통이나 다른 색으로 바꾸면 false, 글자의 색을 바꾸지 않으면 null. */
function isFaint(sgr) {
  const codes = sgr.split(/[;:]/).map(Number);
  let faint = null;
  while (codes.length > 0) {
    const code = codes.shift();
    if (code === 38 || code === 48 || code === 58) { // 글자색 · 바탕색 · 밑줄색. 뒤에 색의 숫자가 온다
      const color = codes.splice(0, codes[0] === 5 ? 2 : 4).slice(1);
      if (code !== 38) continue;
      if (color.length === 1) faint = color[0] === 8 || color[0] >= 232;
      else faint = Math.max(...color) - Math.min(...color) <= 8 && color[0] >= 40 && color[0] <= 215; // 검정이나 하양에 가까운 것은 보통 글이다
    } else if (code === 2 || code === 90) faint = true;
    else if (code === 0 || code === 22 || (code >= 30 && code <= 39) || (code >= 91 && code <= 97)) faint = false;
  }
  return faint;
}

/** 색 표시가 든 화면 -> 줄마다 { text: 모든 글, plain: 흐리지 않은 글 }. */
function readLines(screen) {
  let faint = false;
  return screen.split(/\r?\n/).map((line) => {
    const out = { text: '', plain: '' };
    for (const [, sgr, text] of line.matchAll(/\x1b\[([\d;:]*)m|\x1b\[[\d;:?]*[A-Za-z]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|([^\x1b]+)/g)) {
      if (sgr !== undefined) faint = isFaint(sgr) ?? faint;
      out.text += text ?? '';
      if (!faint) out.plain += text ?? '';
    }
    return out;
  });
}

/**
 * 색 표시가 든 화면 -> 입력 칸의 상태. 입력 칸은 마지막 두 가로줄 사이다.
 * 'empty': 비었다. Claude Code 는 빈 칸에 흐린 안내 글을 보이기도 한다. 'draft': 쓰다 만 글이 있다. 'shell': 셸 명령 상태(`!`)다. 'unknown': 찾지 못했다.
 */
export function inputState(screen) {
  const lines = readLines(screen);
  const rules = lines.flatMap(({ text }, i) => (/^\s*─{3}/.test(text) ? [i] : []));
  if (rules.length < 2) return 'unknown';
  const [first, ...more] = lines.slice(rules.at(-2) + 1, rules.at(-1));
  const mark = first?.text.trimStart()[0];
  if (mark === '!') return 'shell';
  if (mark !== '❯') return 'unknown';
  return [first.plain.replace('❯', ''), ...more.map(({ plain }) => plain)].some((text) => text.trim() !== '') ? 'draft' : 'empty';
}

/**
 * 창으로 가는 길. herdr(인자 배열) -> stdout. agents() -> `claude agents` 의 목록.
 * agents 도 보는 까닭: herdr 0.9.5 는 `/model` 같은 선택 창이 뜬 창을 쉬는 창(idle)으로 알린다.
 */
export function windowLink({ herdr = runHerdr, agents = readAgents, stopWaitMs = STOP_WAIT_MS, pollMs = STOP_POLL_MS, lookMs = LOOK_MS } = {}) {
  /** 읽기를 lookMs 까지만 기다린다. 실패했거나 늦으면 다른 값이다. */
  const orElse = async (reading, other) => {
    let timer;
    const late = new Promise((resolve) => { timer = setTimeout(resolve, lookMs, other); });
    return Promise.race([reading.catch(() => other), late]).finally(() => clearTimeout(timer));
  };

  const listWindows = async () => {
    const list = JSON.parse(await herdr(['agent', 'list'])).result.agents;
    if (!Array.isArray(list)) throw new Error('herdr agent list: 목록이 아니다');
    return list;
  };

  /** 세션 번호가 정확히 같은 창 하나 -> { pane, status, seq } 또는 { refusal }. */
  async function find(sessionId) {
    let hits;
    try {
      hits = (await listWindows()).filter((a) => a.agent_session?.value === sessionId);
    } catch {
      return { refusal: SAY.noHerdr };
    }
    if (hits.length !== 1) return { refusal: hits.length === 0 ? SAY.gone : SAY.twins };
    return { pane: hits[0].pane_id, status: hits[0].agent_status, seq: hits[0].state_change_seq };
  }

  /** 글이나 키를 받을 수 있는 창 -> { pane, status } 또는 { refusal }. want: 'busy' 면 일하는 창만, 'idle' 이면 쉬는 창만. */
  async function findReady(sessionId, want) {
    let agent;
    try {
      agent = (await agents()).find((a) => a.sessionId === sessionId);
    } catch { /* 아래에서 거절한다 */ }
    if (!agent) return { refusal: SAY.noAgents };
    if (agent.status === 'waiting') return { refusal: SAY.asking };
    const found = await find(sessionId); // 보내기 바로 앞에서 읽는다
    if (found.refusal) return found;
    if (found.status === 'blocked') return { refusal: SAY.asking };
    const busy = found.status === 'working';
    if (!busy && found.status !== 'idle' && found.status !== 'done') return { refusal: SAY.unknown };
    if (want === 'busy' && !busy) return { refusal: SAY.notBusy };
    if (want === 'idle' && busy) return { refusal: SAY.busy };
    return found;
  }

  /** 그 창의 입력 칸의 상태(inputState). 보내기 바로 앞에서 읽는다. 상태를 본 뒤에 뜬 승인 창에는 입력 칸이 없다. */
  const readInput = (pane) => herdr(['agent', 'read', pane, '--source', 'visible', '--ansi']).then(inputState).catch(() => 'unknown');

  /** 보내는 명령을 한 번 부른다 -> 실패의 결과 또는 null. */
  const deliver = (args) => herdr(args).then(() => null, sendError);

  async function send(sessionId, text, { want } = {}) {
    const { pane, status, refusal } = await findReady(sessionId, want);
    if (refusal) return no(refusal);
    // 쓰다 만 글이 있으면 그 뒤에 붙어 함께 들어간다. 그 글은 사용자의 것이라 지우지 않는다
    const input = await readInput(pane);
    if (input !== 'empty') return no({ draft: SAY.draft, shell: SAY.shell, unknown: SAY.noInput }[input]);
    const failed = await deliver(['agent', 'prompt', pane, text]);
    if (failed) return failed;
    return { ok: true, message: status === 'working' ? '보냈습니다. 지금 하는 일 다음에 읽습니다.' : '보냈습니다.' };
  }

  /** Esc 를 한 번 보내고 멈췄는지 본다. 두 번 보내면 되감기 창이 뜬다. 쓰다 만 글이나 `!` 는 Esc 뒤에도 남는다. 성공하면 멈춘 것을 본 때의 seq 를 함께 준다. */
  async function stop(sessionId) {
    const { pane, refusal } = await findReady(sessionId, 'busy');
    if (refusal) return no(refusal);
    if (await readInput(pane) === 'unknown') return no(SAY.noInput);
    const failed = await deliver(['agent', 'send-keys', pane, 'esc']);
    if (failed) return failed;
    for (const end = Date.now() + stopWaitMs; Date.now() < end;) {
      await new Promise((resolve) => setTimeout(resolve, pollMs));
      const { status, seq } = await find(sessionId);
      if (status === 'idle' || status === 'done') return { ok: true, message: '멈췄습니다. 뒤에서 돌던 명령이 끝나면 다시 움직일 수 있습니다.', seq };
    }
    return no('멈춘 것을 보지 못했습니다. 기다리던 글이 이어서 실행됐을 수 있습니다. 창을 확인해 주세요.');
  }

  async function focus(sessionId) {
    const { pane, refusal } = await find(sessionId);
    if (refusal) return no(refusal.replace(NOT_SENT, '옮기지 않았습니다.'));
    return herdr(['agent', 'focus', pane]).then(() => ({ ok: true, message: 'herdr 에서 그 창으로 옮겼습니다.' }), () => no('그 창으로 옮기지 못했습니다.'));
  }

  /**
   * 창마다의 지금 상태 -> [{ sessionId, can, seq }]. herdr 를 읽지 못하면 []. 여기에 없는 창은 'unknown' 과 같다.
   * can: 'busy' 일하는 중, 'idle' 쉬는 중, 'dialog' 승인이나 선택 창이 떠 있음, 'unknown' 모름. 뒤의 둘에는 focus 만 된다.
   * seq: herdr 의 state_change_seq. 일하기 시작할 때와 멈출 때 바뀐다. 선택 창이 뜨거나, 글을 쓰거나, 그 창을 볼 때는 바뀌지 않는다(herdr 0.9.5 실측).
   * `claude agents` 만으로는 모자란다. 멈춘 창도 뒤에서 도는 명령이 있으면 busy 로 알린다.
   */
  async function states() {
    const [mine, list] = await Promise.all([orElse(agents(), []), orElse(listWindows(), [])]);
    const statusOf = new Map(mine.map((a) => [a.sessionId, a.status]));
    const bySession = Map.groupBy(list.filter((a) => a.agent_session?.value), (a) => a.agent_session.value);
    return [...bySession].map(([sessionId, [first, ...twins]]) => {
      if (twins.length > 0 || !statusOf.has(sessionId)) return { sessionId, can: 'unknown' };
      if (statusOf.get(sessionId) === 'waiting') return { sessionId, can: 'dialog' };
      return { sessionId, can: { blocked: 'dialog', working: 'busy', idle: 'idle', done: 'idle' }[first.agent_status] ?? 'unknown', seq: first.state_change_seq };
    });
  }

  // 한 창의 일은 차례로 한다. 멈춤 둘이 함께 오면 둘 다 「일하는 중」을 보고 Esc 를 두 번 보낸다.
  const lines = new Map();
  const inLine = (act) => (sessionId, ...rest) => {
    const next = (lines.get(sessionId) ?? Promise.resolve()).then(() => act(sessionId, ...rest));
    lines.set(sessionId, next.catch(() => {}));
    return next;
  };

  return {
    /** 버튼을 쓸 수 없는 까닭. 쓸 수 있으면 null. */
    problem: () => orElse(listWindows().then(() => null), 'herdr 가 없거나 답하지 않아 버튼을 숨겼습니다.'),
    states,
    send: inLine(send),
    stop: inLine(stop),
    focus: inLine(focus),
  };
}
