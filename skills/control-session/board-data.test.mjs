import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { choicesOf, collectBoard, filePrefixes, mainOf, mergeText, parseDeps, placeWindows, settleDone, settleWaits, shortTitle, stageOf, trackLabel } from './board-data.mjs';
import { renderBoard } from './board-view.mjs';
import { localMinute } from './track-state.mjs';

// ---- 제목 ----

test('shortTitle: 첫 `: ` · ` — ` · 문장 끝의 앞에서 자르고, 백틱과 별표를 뗀다', () => {
  const cases = {
    '쿠폰 칸: 할인 금액을 결제 화면에 보인다': '쿠폰 칸',
    '**장바구니 합계** — 배송비를 더한다. 쿠폰은 뺀다': '장바구니 합계',
    '주문 표를 고친다. 색인은 그대로 둔다': '주문 표를 고친다',
    '`buildAction(cart: Cart).run()` 을 두 화면이 함께 부르게 한다. 시험도 고친다': 'buildAction(cart: Cart).run() 을 두 화면이 함께 부르게 한다',
    '판 0.40.0 을 낸다: 표를 고친다': '판 0.40.0 을 낸다',
    '할인 규칙(예: 3개 이상. 한 번만)을 옮긴다. 끝': '할인 규칙(예: 3개 이상. 한 번만)을 옮긴다',
    'V0: 빈 장바구니로 결제를 누른다: 막힌다': 'V0: 빈 장바구니로 결제를 누른다',
    '(승인 필요) 배포한다 — 밤에만': '배포한다',
    '질문 1번: 쿠폰을 몇 장까지 쓰나. 지금은 한 장이다': '질문 1번: 쿠폰을 몇 장까지 쓰나', // 번호만으로는 무엇인지 모른다
    '질문 13번(다시 물음): 주문을 취소하면 쿠폰을 돌려주나': '질문 13번(다시 물음): 주문을 취소하면 쿠폰을 돌려주나',
    '1번(다시 물음): 장바구니를 비우나 — 결제 뒤에': '1번(다시 물음): 장바구니를 비우나',
    '쿠폰 2번 쓰기: 막는다': '쿠폰 2번 쓰기',
    '환불 칸을 없앤다(D16 · D22)': '환불 칸을 없앤다',
    '배송 칸(W-1~W-10)을 옮긴다': '배송 칸을 옮긴다',
    '[주문 문서](docs/order.md)를 고친다': '주문 문서를 고친다',
    '배송': '배송',
    '': '',
  };
  for (const [text, want] of Object.entries(cases)) assert.equal(shortTitle(text), want, text);
});

test('shortTitle: 60자를 넘으면 괄호 설명을 빼고, 그래도 길면 빈칸에서 자른다', () => {
  assert.equal(shortTitle(`틀 3개(${'가'.repeat(60)})를 만든다`), '틀 3개를 만든다');
  assert.equal(shortTitle('주문 '.repeat(30)), `${'주문 '.repeat(19).trim()}…`);
  assert.equal([...shortTitle('가'.repeat(80))].length, 60);
});

test('trackLabel: 제목의 앞부분만 이름이다. 번호만 적은 괄호는 떼고 설명 괄호는 둔다', () => {
  assert.equal(trackLabel('쿠폰 발급 2차 — web(W-1~W-10)'), '쿠폰 발급 2차');
  assert.equal(trackLabel('장바구니(B-2) 합계'), '장바구니 합계');
  assert.equal(trackLabel('`coupon` 발급(모바일)'), 'coupon 발급(모바일)');
});

test('parseDeps: 번호만 읽는다. 괄호 안은 버리고 범위는 푼다. 표에 없는 같은 꼴의 번호는 남긴다', () => {
  const ids = ['T1', 'T2', 'T3', 'T3b', 'T10', 'T0-1'];
  assert.deepEqual(parseDeps('-', ids), []);
  assert.deepEqual(parseDeps('T1, T2 · T3', ids), ['T1', 'T2', 'T3']);
  assert.deepEqual(parseDeps('T2~T10', ids), ['T2', 'T3', 'T10']);
  assert.deepEqual(parseDeps('T1~3 · T0-1', ids), ['T1', 'T2', 'T3', 'T0-1']);
  assert.deepEqual(parseDeps('T1, `feat/cart`(T2 포함)의 병합, 승인, D3', ids), ['T1']);
  assert.deepEqual(parseDeps('T3b · T1 · T1 · T99', ids), ['T3b', 'T1', 'T99']);
});

test('filePrefixes: 진행 파일이 둘 이상이면 다른 부분을 붙인다', () => {
  assert.deepEqual(filePrefixes(['cart']), ['']);
  assert.deepEqual(filePrefixes(['cart-api', 'cart-web']), ['api/', 'web/']);
  assert.deepEqual(filePrefixes(['cart', 'cart-api']), ['cart/', 'cart-api/']);
  assert.deepEqual(filePrefixes(['cart', 'cart']), ['1/', '2/']);
});

test('choicesOf: 질문에 적은 A · B 선택지를 나눈다. 추천은 권고나 권장이라고 적은 것이다', () => {
  assert.deepEqual(choicesOf('쿠폰이 없을 때 무엇을 보이나(D1)? 지금은 빈 칸이다. A: 표시만 걷는다(권고). 안내창이 이미 말한다 / B: 문구와 「다시 시도」 버튼을 넣는다'), [
    { key: 'A', text: '표시만 걷는다(권고). 안내창이 이미 말한다', recommended: true },
    { key: 'B', text: '문구와 「다시 시도」 버튼을 넣는다', recommended: false },
  ]);
  const advised = (text) => choicesOf(text).filter((c) => c.recommended).map((c) => c.key).join('');
  assert.equal(advised('몇 장? A: 한 장 / B: 두 장(권장. 뒤의 결정으로 줄었다) / C: 모두 뺀다'), 'B');
  assert.equal(advised('몇 장? A: 한 장. 권고하지 않는다 / B: 두 장'), '');
  assert.equal(advised('몇 장? A: 한 장(권고) / B: 두 장(지난번의 권고)'), 'A'); // 다른 권고를 말한 것이다
});

test('choicesOf: 확실하지 않으면 나누지 않는다', () => {
  for (const text of [
    '쿠폰을 몇 장까지 쓰나? 1장을 권한다', '고르나? A: 한 장', '고르나? B: 한 장 / C: 두 장', '고르나? A: 한 장 / C: 두 장', '고르나? A: 한 장 / B: ',
    '계획 A: 한 장으로 하고 계획 B: 두 장으로 하나?', '표기(A: 앞, B: 뒤)를 바꾸나?', '`? A: x / B: y` 를 그대로 두나?', 'T1: 앞, T2: 뒤 가운데 무엇인가?',
  ]) assert.deepEqual(choicesOf(text), [], text);
});

// ---- 단계 ----

test('stageOf: 여러 개가 맞으면 뒤의 단계다. 판정하지 못하면 ?', () => {
  const none = { done: 0, doing: 0, blocked: 0, waiting: 2, total: 2 };
  const some = { ...none, done: 1 };
  const stage = (states, more = {}) => stageOf({ states, counts: none, myTurn: false, ...more });
  assert.equal(stage(['시작 전', '시작 전']), '대기');
  assert.equal(stage([]), '대기');
  assert.equal(stage([], { counts: some }), '작업');
  assert.equal(stage(['시작 전', '진행']), '작업');
  assert.equal(stage(['푸시됨'], { myTurn: true }), '내 차례');
  assert.equal(stage(['MR 열림', '진행'], { myTurn: true }), '검토');
  assert.equal(stage(['병합됨', 'MR 열림']), '검토');
  assert.equal(stage(['병합됨', '진행']), '작업');
  assert.equal(stage(['병합됨', '시작 전'], { myTurn: true }), '병합');
  assert.equal(stage(['병합됨', '?']), '?');
  assert.equal(stage(['시작 전'], { counts: null }), '?');
  assert.equal(stage(['-'], { counts: some }), '작업');
  for (const states of [['시작 전'], ['MR 열림'], ['병합됨'], ['?']]) assert.equal(stage(states, { windowWaits: true }), '내 차례', states[0]);
});

test('stageOf: 읽지 못한 쪽이 있으면 ? 다. 워크트리가 없는 트랙은 할 일을 모두 끝내면 끝이다', () => {
  const all = { done: 2, doing: 0, blocked: 0, waiting: 0, total: 2 };
  const stage = (states, more = {}) => stageOf({ states, counts: all, myTurn: false, ...more });
  for (const states of [['병합됨'], ['MR 열림'], ['진행']]) assert.equal(stage(states, { partial: true, myTurn: true }), '?', states[0]);
  assert.equal(stage(['병합됨'], { partial: true, windowWaits: true }), '내 차례'); // 창이 기다리는 것은 읽어서 안다
  assert.equal(stage([], { solo: true }), '끝');
  assert.equal(stage([], { solo: true, counts: { ...all, done: 1, waiting: 1 } }), '작업');
  assert.equal(stage([], { solo: true, counts: { ...all, done: 0, total: 0 } }), '대기');
  assert.equal(stage(['시작 전']), '작업'); // 워크트리가 있으면 병합까지 본다
});

// ---- 창 ----

test('placeWindows: 폴더로 트랙을 찾는다. 이름은 탭 이름, 탭이 번호뿐이면 세션 이름이다. 대화형 창만 센다', () => {
  const root = path.join(os.tmpdir(), 'no-such-shop');
  const session = (sessionId, folder, more = {}) => ({ kind: 'interactive', sessionId, name: `세션 ${sessionId}`, cwd: path.join(root, folder), status: 'idle', ...more });
  const labels = new Map([['a', '쿠폰'], ['b', '2']]);
  const { of, loose } = placeWindows([
    session('a', 'shop-web-coupon', { status: 'busy' }),
    session('b', path.join('shop-web-coupon', 'src'), { status: 'waiting', waitingFor: 'input needed' }),
    session('c', 'shop-web-coupon-old'), // 이름이 앞부분만 같은 다른 폴더다
    session('d', 'shop-web-coupon', { kind: 'background' }),
    { kind: 'interactive', sessionId: 'e' },
  ], labels, [{ id: 'coupon', path: path.join(root, 'shop-web-coupon') }]);
  assert.deepEqual([...of], [['coupon', [
    { sessionId: 'a', name: '쿠폰', tab: '쿠폰', folder: 'shop-web-coupon', state: 'busy', waitingFor: undefined },
    { sessionId: 'b', name: '세션 b', tab: null, folder: 'src', state: 'waiting', waitingFor: 'input needed' },
  ]]]);
  assert.deepEqual(loose.map((w) => [w.name, w.folder]), [['세션 c', 'shop-web-coupon-old'], ['', '']]);
});

// ---- 끝난 때 ----

const EMPTY = { version: 1, tracks: {} };
const at = (hour, minute = 0) => Date.UTC(2026, 0, 10, hour, minute);
const iso = (hour, minute = 0) => new Date(at(hour, minute)).toISOString();
const file = (tasks) => ({ track: 'cart', key: 'web/cart.progress.md', root: 'x', path: 'x', tasks: tasks && Object.entries(tasks).map(([key, status]) => ({ key, task: `${key} 일`, status })) });
const never = () => assert.fail('git 기록을 읽지 않아야 한다');

/** settleDone 한 번 -> { state, done }. tasks: { <key>: 상태 } 나 파일 항목. */
async function settle(state, tasks, options) {
  const f = tasks?.key ? tasks : file(tasks);
  const { state: next, doneAt } = await settleDone(state, [f], options);
  return { state: next, done: doneAt.get(f) };
}

test('settleDone: 보는 동안 끝난 일은 처음 본 때다. 다음 갱신에서 바꾸지 않는다', async () => {
  const one = await settle(EMPTY, { T1: 'doing' }, { now: at(9), find: never });
  assert.deepEqual(one.done, {});
  const two = await settle(one.state, { T1: 'done' }, { now: at(9, 1), find: never });
  assert.deepEqual(two.done, { T1: iso(9, 1) });
  const three = await settle(two.state, { T1: 'done', T2: 'waiting' }, { now: at(18), find: never });
  assert.deepEqual(three.done, { T1: iso(9, 1) });
});

test('settleDone: 완료에서 되돌아가면 지우고, 다시 끝나면 새 때를 적는다', async () => {
  const one = await settle(EMPTY, { T1: 'done' }, { now: at(9), find: async () => ({ T1: iso(3) }) });
  assert.deepEqual(one.done, { T1: iso(3) });
  const two = await settle(one.state, { T1: 'doing' }, { now: at(9, 1), find: never });
  assert.deepEqual(two.done, {});
  const three = await settle(two.state, { T1: 'done' }, { now: at(9, 2), find: never });
  assert.deepEqual(three.done, { T1: iso(9, 2) });
});

test('settleDone: 꺼진 동안 끝난 일은 git 기록에서 찾는다. 못 찾으면 null 로 적고 다시 찾지 않는다', async () => {
  const one = await settle(EMPTY, { T1: 'doing', T2: 'doing' }, { now: at(9), find: never });
  const asked = [];
  const two = await settle(one.state, { T1: 'done', T2: 'done' }, { now: at(12), find: async (_, ids) => { asked.push(ids); return { T1: iso(10), T2: null }; } });
  assert.deepEqual(asked, [['T1', 'T2']]);
  assert.deepEqual(two.done, { T1: iso(10), T2: null });
  const three = await settle(two.state, { T1: 'done', T2: 'done' }, { now: at(20), find: never });
  assert.deepEqual(three.done, { T1: iso(10), T2: null });
});

test('settleDone: git 이 실패하거나 표를 읽지 못하면 적어 둔 것을 바꾸지 않는다', async () => {
  const one = await settle(EMPTY, { T1: 'done' }, { now: at(9), find: async () => ({ T1: iso(3) }) });
  const failed = await settle(one.state, { T1: 'done', T2: 'done' }, { now: at(12), find: async () => { throw new Error('git'); } });
  assert.deepEqual([failed.state, failed.done], [one.state, { T1: iso(3) }]);
  const unread = await settle(one.state, null, { now: at(12), find: never });
  assert.deepEqual([unread.state, unread.done], [one.state, { T1: iso(3) }]);
});

test('settleDone: 번호를 다시 매기면 끝난 때도 옮긴다. 글만 고친 일의 때는 그대로다', async () => {
  const row = (key, task, status) => ({ key, task, status });
  const table = (...tasks) => ({ ...file({}), tasks });
  const one = await settle(EMPTY, table(row('T1', '쿠폰', 'done'), row('T2', '할인', 'done')), { now: at(9), find: async () => ({ T1: iso(3), T2: iso(4) }) });
  const two = await settle(one.state, table(row('T1', '배송', 'done'), row('T2', '쿠폰', 'done'), row('T3', '할인', 'done')), { now: at(9, 1), find: never });
  assert.deepEqual(two.done, { T1: iso(9, 1), T2: iso(3), T3: iso(4) }); // 끼워 넣은 배송만 지금 끝난 일이다
  const three = await settle(two.state, table(row('T1', '배송', 'done'), row('T2', '쿠폰 칸', 'done'), row('T3', '할인', 'done')), { now: at(9, 2), find: never });
  assert.deepEqual(three.done, two.done);
});

test('settleDone: 글이 같은 일이 둘이면 번호로 가린다', async () => {
  const row = (key, status) => ({ key, task: '시험', status });
  const table = (...tasks) => ({ ...file({}), tasks });
  const one = await settle(EMPTY, table(row('T1', 'done'), row('T2', 'doing')), { now: at(9), find: async () => ({ T1: iso(3) }) });
  const two = await settle(one.state, table(row('T1', 'done'), row('T2', 'done')), { now: at(9, 1), find: never });
  assert.deepEqual(two.done, { T1: iso(3), T2: iso(9, 1) });
});

test('settleDone: 글을 적지 않던 옛 상태 파일은 번호로 잇는다', async () => {
  const old = { version: 1, tracks: { cart: { 'web/cart.progress.md': { seenAt: iso(9), done: { T1: iso(3), T2: null } } } } };
  const { done } = await settle(old, { T1: 'done', T2: 'done', T3: 'done' }, { now: at(9, 1), find: never });
  assert.deepEqual(done, { T1: iso(3), T2: null, T3: iso(9, 1) });
});

test('settleWaits: 답을 기다리는 창을 처음 본 때를 지킨다. 기다리지 않게 되면 지운다', () => {
  const one = settleWaits(EMPTY, [{ sessionId: 'a', state: 'waiting' }, { sessionId: 'b', state: 'busy' }], at(9));
  assert.deepEqual(one, { ...EMPTY, waits: { a: { since: iso(9), seenAt: iso(9) } } });
  const two = settleWaits(one, [{ sessionId: 'a', state: 'waiting' }, { sessionId: 'b', state: 'waiting' }], at(9, 4));
  assert.deepEqual(two.waits, { a: { since: iso(9), seenAt: iso(9, 4) }, b: { since: iso(9, 4), seenAt: iso(9, 4) } });
  assert.deepEqual(settleWaits(two, [{ sessionId: 'a', state: 'idle' }], at(9, 5)).waits, {});
});

test('settleWaits: 5분 넘게 보지 못했으면 새로 센다. 그 사이에 답했을 수 있다', () => {
  const since = (state, now) => settleWaits(state, [{ sessionId: 'a', state: 'waiting' }], now).waits.a.since;
  const one = settleWaits(EMPTY, [{ sessionId: 'a', state: 'waiting' }], at(9));
  assert.equal(since(one, at(9, 5)), iso(9));
  assert.equal(since(one, at(9, 6)), iso(9, 6));
  assert.equal(since({ ...EMPTY, waits: { a: iso(9) } }, at(9, 1)), iso(9, 1)); // 본 때를 적지 않던 옛 꼴
});

// ---- collectBoard: 임시 폴더의 버리는 레포만 쓴다. 원격도 네트워크도 없다 ----

// 떠 있는 herdr · claude 를 부르지 않게 git 만 찾게 한다
process.env.PATH = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();
delete process.env.GITHUB_TOKEN;

const CLEAN = { recursive: true, force: true, maxRetries: 20, retryDelay: 50 };

function gitIn(cwd, when, ...args) {
  const env = { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when };
  return execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env, windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const progress = (title, meta, tasks) => [
  `# ${title} — 진행 파일`, '', '## 메타', '', '| 항목 | 값 |', '| - | - |', ...Object.entries(meta).map(([k, v]) => `| ${k} | ${v} |`), '',
  '## 태스크', '', '| ID | 태스크 | 의존 | 상태 | 결과 |', '| - | - | - | - | - |', ...tasks.map((cells) => `| ${cells.join(' | ')} |`), '',
].join('\n');

const NOW = Date.parse('2026-01-10T12:00:00Z');
const WHEN = '2026-01-10T12:00:00Z';

/** 레포 shop-web 과 워크트리 coupon(트랙) · base(비교용)를 만든다. */
async function inShop(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'board-data-'));
  try {
    const web = path.join(root, 'shop-web');
    const coupon = path.join(root, 'shop-web-coupon');
    const tracks = path.join(root, 'shop', 'tracks');
    mkdirSync(web);
    mkdirSync(tracks, { recursive: true });
    const first = '2026-01-05T00:00:00Z';
    gitIn(web, first, 'init', '-q', '-b', 'develop');
    gitIn(web, first, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    gitIn(web, first, 'worktree', 'add', '-q', '-b', 'feat/coupon', coupon);
    gitIn(web, first, 'worktree', 'add', '-q', '--detach', path.join(root, 'shop-web-base'));
    const plan = path.join(coupon, 'docs', 'plans', 'coupon.progress.md');
    mkdirSync(path.dirname(plan), { recursive: true });
    process.env.SESSION_KIT_CONFIG = path.join(root, 'config.json'); // tracksDir 가 이 옆이다
    const workspace = { name: 'shop', root, repos: [{ name: 'shop-web', side: 'web' }], streams: [{ id: 'pay', title: '결제' }] };
    let writes = 0;
    // 크기와 시각이 모두 같으면 git 이 바뀐 줄 모른다. 쓸 때마다 1초씩 늦춘다
    const writePlan = (tasks, when = Date.parse('2026-01-10T00:00:00Z') + 1000 * ++writes) => {
      writeFileSync(plan, progress('쿠폰 발급', { 목표: '쿠폰을 **하나** 준다', 가닥: 'pay', 브랜치: '`feat/coupon`' }, tasks));
      utimesSync(plan, new Date(when), new Date(when));
    };
    const commit = (when) => { gitIn(coupon, when, 'add', '-A'); gitIn(coupon, when, 'commit', '-q', '--no-verify', '-m', 'x'); };
    const collect = ({ repos = workspace.repos, ...more } = {}) => collectBoard({ ...workspace, repos }, { now: NOW, agents: async () => [], ...more });
    await fn({ root, web, coupon, tracks, plan, writePlan, commit, collect, state: path.join(root, 'shop', 'board-state.json') });
  } finally {
    await rm(root, CLEAN);
  }
}

test('collectBoard: 트랙 · 할 일 · 내 차례 · 이슈를 모은다. 비교용 워크트리는 넣지 않는다', () => inShop(async ({ coupon, tracks, writePlan, commit, collect }) => {
  writePlan([['T1', '쿠폰 표: 칸을 만든다', '-', '진행', ''], ['T2', '할인', 'T1', '대기', '']], '2026-01-08T00:00:00Z');
  commit('2026-01-08T00:00:00Z');
  writePlan([['T1', '쿠폰 표: 칸을 만든다', '-', '완료', ''], ['T2', '할인', 'T1', '막힘(답 대기)', '']], '2026-01-09T00:00:00Z');
  commit('2026-01-09T00:00:00Z');
  writeFileSync(path.join(tracks, 'price.progress.md'), progress('가격 협의', { 종류: '협의', 상대: '결제팀' }, [['T1', '수수료를 묻는다', '-', '완료', '']]));
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), '- Q1 · 2026-01-09 10:00 — 쿠폰을 몇 장까지 쓰나? 1장을 권한다\n- Q2 · 2026-01-09 11:00 · 상대 결제팀 — 수수료는 얼마인가?\n');
  const agents = async () => [{ kind: 'interactive', sessionId: 'a', name: '쿠폰 창', cwd: coupon, status: 'idle' }, { kind: 'interactive', sessionId: 'b', name: '다른 창', cwd: tracks, status: 'busy' }];
  const data = await collect({ agents, intervalSec: 60 });

  assert.deepEqual(data.tracks.map((t) => t.id), ['coupon', 'price']); // 모두 끝난 트랙이 뒤다
  assert.deepEqual(data.tracks[0], {
    id: 'coupon', label: '쿠폰 발급', goal: '쿠폰을 하나 준다', kind: '코드', stream: '결제', stage: '내 차례', stalled: false,
    windows: [{ sessionId: 'a', name: '쿠폰 창', state: 'idle' }], counts: { done: 1, total: 2, doing: 0, blocked: 1, waiting: 0 },
    lastAt: '2026-01-09T00:00:00.000Z', lastFrom: '커밋', mr: null,
    tasks: [
      { id: 'T1', title: '쿠폰 표', detail: '쿠폰 표: 칸을 만든다', status: 'done', deps: [], reason: null, doneAt: '2026-01-09T00:00:00.000Z' },
      { id: 'T2', title: '할인', detail: '할인', status: 'blocked', deps: ['T1'], reason: '답 대기', doneAt: null },
    ],
  });
  const [, price] = data.tracks;
  assert.deepEqual([price.label, price.kind, price.stream, price.windows, price.tasks[0].doneAt], ['가격 협의', '협의', null, [], null]); // git 밖의 파일이라 끝난 때를 모른다
  assert.deepEqual(data.turns, [{ trackId: 'coupon', what: '질문 Q1', text: '쿠폰을 몇 장까지 쓰나? 1장을 권한다', since: '2026-01-09 10:00', where: '쿠폰 창', sessionId: null, choices: [], tooLong: false, key: data.turns[0].key }]);
  assert.match(data.turns[0].key, /^[\w-]{12}$/);
  assert.equal(data.main, null);
  assert.deepEqual(data.issues, [
    { trackId: 'coupon', id: 'Q1', title: '쿠폰을 몇 장까지 쓰나?', detail: '쿠폰을 몇 장까지 쓰나? 1장을 권한다', status: 'approval', since: '2026-01-09 10:00', to: null },
    { trackId: 'coupon', id: 'Q2', title: '수수료는 얼마인가?', detail: '수수료는 얼마인가?', status: 'waiting_other', since: '2026-01-09 11:00', to: '결제팀' },
  ]);
  assert.deepEqual(data.looseWindows, [{ sessionId: 'b', name: '다른 창', folder: 'tracks', state: 'busy' }]);
  assert.deepEqual([data.workspace, data.generatedAt, data.intervalSec, data.notices], ['shop', new Date(NOW).toISOString(), 60, []]);
  assert.deepEqual(data.unread, { windows: false, records: false });
  assert.equal(price.stage, '끝');
}));

test('collectBoard: 끝난 때를 상태 파일에 적는다. 되돌아가면 지우고, 깨진 상태 파일은 버린다', () => inShop(async ({ writePlan, commit, collect, state }) => {
  const doneAt = async (more) => (await collect(more)).tracks[0].tasks.map((t) => t.doneAt);
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '진행', '']]);
  commit('2026-01-08T00:00:00Z');
  assert.deepEqual(await doneAt(), [null, null]); // 처음 커밋부터 완료였다. 언제 끝났는지 모른다
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '완료', '']]);
  assert.deepEqual(await doneAt({ now: NOW + 60_000 }), [null, '2026-01-10T12:01:00.000Z']);
  assert.deepEqual(JSON.parse(readFileSync(state, 'utf8')).tracks.coupon['web/coupon.progress.md'], {
    seenAt: '2026-01-10T12:01:00.000Z', done: { T1: null, T2: '2026-01-10T12:01:00.000Z' }, texts: { T1: '쿠폰', T2: '할인' },
  });
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '진행', '']]);
  assert.deepEqual(await doneAt({ now: NOW + 120_000 }), [null, null]);
  assert.deepEqual(JSON.parse(readFileSync(state, 'utf8')).tracks.coupon['web/coupon.progress.md'].done, { T1: null });

  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '완료', '']]);
  commit('2026-01-09T00:00:00Z');
  for (const broken of ['{ "version": 1, "tra', '{"version":1,"tracks":{"coupon":{"web/coupon.progress.md":7}}}', '[]']) {
    writeFileSync(state, broken);
    assert.deepEqual(await doneAt(), [null, '2026-01-09T00:00:00.000Z'], broken);
    assert.equal(JSON.parse(readFileSync(state, 'utf8')).version, 1);
  }
}));

test('collectBoard: 꺼진 동안 끝난 일은 커밋한 때를 쓴다. 커밋하지 않았으면 null 이다', () => inShop(async ({ writePlan, commit, collect }) => {
  writePlan([['T1', '쿠폰', '-', '진행', ''], ['T2', '할인', '-', '진행', '']]);
  commit('2026-01-08T00:00:00Z');
  await collect();
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '진행', '']]);
  commit('2026-01-10T15:00:00Z');
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '완료', '']]);
  const { tracks: [track] } = await collect({ now: NOW + 6 * 60 * 60 * 1000 });
  assert.deepEqual(track.tasks.map((t) => t.doneAt), ['2026-01-10T15:00:00.000Z', null]);
}));

test('collectBoard: 태스크 표가 깨지고 claude 명령이 없어도 보드를 만들고 알린다', () => inShop(async ({ plan, tracks, collect }) => {
  writeFileSync(plan, progress('쿠폰 발급', { 브랜치: 'feat/coupon' }, [['T1', '쿠폰', '-', '보류', '']]));
  mkdirSync(path.join(tracks, 'price.progress.md')); // 읽을 수 없는 진행 파일
  const data = await collect({ agents: undefined }); // PATH 에 claude 가 없다
  const [coupon] = data.tracks;
  assert.deepEqual([coupon.id, coupon.counts, coupon.tasks, coupon.windows, coupon.stalled], ['coupon', null, [], null, false]);
  assert.deepEqual(data.unread, { windows: true, records: true });
  assert.equal(data.notices.length, 3);
  assert.match(data.notices[0], /claude agents/);
  assert.match(data.notices[1], /price\.progress\.md/);
  assert.match(data.notices[2], /coupon \(진행 파일 coupon\.progress\.md 의 태스크 표\)/);
}));

test('collectBoard: 멈춘 것 같음 — 진행 중인데 일하는 창이 없고 2시간 동안 커밋도 진행 파일 변경도 없다', () => inShop(async ({ coupon, writePlan, collect }) => {
  const stalled = async (more) => (await collect(more)).tracks[0].stalled;
  const agents = (status) => async () => [{ kind: 'interactive', sessionId: 'a', name: '창', cwd: coupon, status }];
  writePlan([['T1', '쿠폰', '-', '진행', '']], '2026-01-10T09:59:00Z');
  assert.equal(await stalled(), true);
  assert.equal(await stalled({ agents: agents('idle') }), true);
  assert.equal(await stalled({ agents: agents('busy') }), false);
  assert.equal(await stalled({ agents: async () => { throw new Error('x'); } }), false); // 창을 모르면 멈췄다고 하지 않는다
  writePlan([['T1', '쿠폰', '-', '진행', '']], '2026-01-10T10:01:00Z');
  assert.equal(await stalled(), false);
  writePlan([['T1', '쿠폰', '-', '대기', '']], '2026-01-10T01:00:00Z');
  assert.equal(await stalled(), false);
}));

test('collectBoard: 답을 기다리는 창은 「내 차례」의 맨 위에 온다. 트랙에 속하지 않는 창도 넣는다', () => inShop(async ({ root, coupon, tracks, collect }) => {
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), '- Q1 · 2026-01-01 10:00 — 쿠폰을 몇 장까지 쓰나?\n');
  const session = (sessionId, cwd, waitingFor) => ({ kind: 'interactive', sessionId, name: `창 ${sessionId}`, cwd, status: 'waiting', waitingFor });
  const first = await collect({ agents: async () => [session('a', coupon, 'input needed')] });
  assert.equal(first.tracks[0].stage, '내 차례');
  assert.deepEqual(first.turns.map((t) => t.what), ['창이 답을 기다림', '질문 Q1']);
  const next = await collect({ now: NOW + 3_600_000, agents: async () => [session('b', root, 'permission prompt'), session('c', root, 'dialog open'), session('a', coupon, 'input needed')] });
  const later = localMinute(new Date(NOW + 3_600_000)); // 한 시간 동안 보지 못했다. 창 a 도 새로 센다
  assert.equal(new Set(next.turns.map((t) => t.key)).size, 4);
  assert.deepEqual(next.turns.slice(0, 3).map(({ key, tooLong, ...turn }) => turn), [
    { trackId: 'coupon', what: '창이 답을 기다림', text: '그 창에서 답이나 선택을 기다립니다', since: later, where: '창 a', sessionId: 'a', choices: [] },
    { trackId: null, what: '창이 답을 기다림', text: '도구 사용 허락을 기다립니다', since: later, where: '창 b', sessionId: 'b', choices: [] },
    { trackId: null, what: '창이 답을 기다림', text: 'dialog open', since: later, where: '창 c', sessionId: 'c', choices: [] },
  ]);
  const soon = await collect({ now: NOW + 3_660_000, agents: async () => [session('a', coupon, 'input needed')] });
  assert.equal(soon.turns[0].since, later); // 1분 뒤에도 기다리면 처음 본 때를 지킨다
}));

test('collectBoard: 진행 파일이 없는 트랙은 할 일 0건이고, 알림에 적지 않는다', () => inShop(async ({ coupon, collect }) => {
  gitIn(coupon, '2026-01-06T00:00:00Z', 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'x');
  const data = await collect();
  assert.deepEqual([data.tracks[0].counts.total, data.tracks[0].label, data.notices], [0, 'coupon', []]);
}));

test('collectBoard: 일하는 창이 있는 트랙이 먼저다. 창이 4개를 넘게 일하면 알린다', () => inShop(async ({ root, web, collect }) => {
  const cart = path.join(root, 'shop-web-cart');
  gitIn(web, '2026-01-05T00:00:00Z', 'worktree', 'add', '-q', '-b', 'feat/cart', cart);
  const busy = (n) => async () => Array.from({ length: n }, (_, i) => ({ kind: 'interactive', sessionId: `${i}`, name: `창 ${i}`, cwd: path.join(root, 'shop-web-coupon'), status: 'busy' }));
  assert.deepEqual((await collect()).tracks.map((t) => [t.id, t.stage]), [['cart', '대기'], ['coupon', '대기']]);
  const one = (cwd, status) => ({ kind: 'interactive', sessionId: cwd, name: '창', cwd, status });
  const both = await collect({ agents: async () => [one(path.join(root, 'shop-web-cart'), 'busy'), one(path.join(root, 'shop-web-coupon'), 'waiting')] });
  assert.deepEqual(both.tracks.map((t) => t.id), ['coupon', 'cart']); // 답을 기다리는 창이 일하는 창보다 먼저다
  const four = await collect({ agents: busy(4) });
  assert.deepEqual([four.tracks.map((t) => t.id), four.notices], [['coupon', 'cart'], []]);
  assert.match((await collect({ agents: busy(5) })).notices[0], /5개/);
}));

// ---- 읽지 못한 것은 「없음」이나 「끝남」이 아니다 ----

const merge = (web) => gitIn(web, '2026-01-09T00:00:00Z', 'merge', '-q', '--no-ff', '--no-verify', '-m', 'merge', 'feat/coupon');

test('collectBoard: 레포 하나를 읽지 못하면 그 트랙의 단계와 할 일 수를 모른다고 한다', () => inShop(async ({ root, web, writePlan, commit, collect }) => {
  writePlan([['T1', '쿠폰', '-', '완료', '']]);
  commit('2026-01-08T00:00:00Z');
  merge(web);
  gitIn(web, '2026-01-09T00:00:00Z', 'worktree', 'add', '-q', '-b', 'feat/plan-cart', path.join(root, 'shop-web-plan-cart'));
  const repos = [{ name: 'shop-web', side: 'web' }, { name: 'shop-api', side: 'api' }]; // shop-api 는 없는 폴더다
  const seen = async (more) => {
    const data = await collect(more);
    return [Object.fromEntries(data.tracks.map((t) => [t.id, [t.stage, t.counts && t.counts.total]])), data.unread.records, data.notices.length];
  };
  assert.deepEqual(await seen({ repos }), [{ coupon: ['?', null], 'plan-cart': ['대기', 0] }, true, 1]); // 기획 트랙은 레포 하나에만 있다
  assert.deepEqual(await seen(), [{ coupon: ['병합', 1], 'plan-cart': ['대기', 0] }, false, 0]);
}));

test('collectBoard: 워크트리 폴더가 깨졌으면 할 일이 0건이라고 하지 않는다', () => inShop(async ({ coupon, writePlan, collect }) => {
  writePlan([['T1', '쿠폰', '-', '완료', '']]);
  await rm(path.join(coupon, '.git'));
  const { tracks: [track] } = await collect();
  assert.deepEqual([track.id, track.stage, track.counts], ['coupon', '?', null]);
}));

test('collectBoard: 읽은 것이 하나도 없으면 화면이 「없습니다」라고 하지 않는다', () => inShop(async ({ collect }) => {
  const html = renderBoard(await collect({ repos: [{ name: 'shop-api', side: 'api' }] }));
  assert.doesNotMatch(html, /열린 작업이 없습니다|답하실 일이 없습니다/);
  assert.match(html, /다만 못 읽은 것이 있습니다/);
}));

test('collectBoard: 결정 기록이 깨지면 내 차례가 없다고 하지 않는다', () => inShop(async ({ tracks, collect }) => {
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), '- Q1 · 2026-01-09 10:00 — 쿠폰을 몇 장까지 쓰나?\n- Q2 쿠폰\n');
  const data = await collect();
  assert.deepEqual([data.turns, data.unread], [[], { windows: false, records: true }]);
  assert.doesNotMatch(renderBoard(data), /답하실 일이 없습니다/);
}));

test('collectBoard: 이슈를 미해결 · 검토 중 · 해결로 나눈다. 해결한 것은 7일까지만 넣는다', () => inShop(async ({ tracks, collect }) => {
  const minutesAgo = (n) => localMinute(new Date(NOW - n * 60_000));
  const week = 7 * 24 * 60;
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), [
    '- Q1 · 2026-01-09 10:00 — 쿠폰을 몇 장까지 쓰나?',
    '> I1 · 2025-11-01 09:00 — 쿠폰이 두 번 빠진다 — 결제를 다시 누르면 난다',
    ...[2, 3, 4].map((n) => `> I${n} · 2025-11-01 09:00 — 옛 이슈 ${n}`),
    '> I2 · 2026-01-02 09:00 · 검토 — 주문 창이 다시 해 보는 중이다',
    '> I2 · 2026-01-03 09:00 · 검토 — 주문 창이 고치는 중이다',
    `> I3 · ${minutesAgo(week)} · 해결 — a1b2c3d`,
    `> I4 · ${minutesAgo(week + 1)} · 해결 — a1b2c3d`,
    '',
  ].join('\n'));
  const { issues, turns, notices, unread } = await collect();
  assert.deepEqual(issues.map((x) => x.id), ['Q1', 'I1', 'I2', 'I3']);
  assert.deepEqual(issues.slice(1), [
    { trackId: 'coupon', id: 'I1', title: '쿠폰이 두 번 빠진다', detail: '결제를 다시 누르면 난다', status: 'open', since: '2025-11-01 09:00', note: null },
    { trackId: 'coupon', id: 'I2', title: '옛 이슈 2', detail: '', status: 'review', since: '2026-01-03 09:00', note: '주문 창이 고치는 중이다' },
    { trackId: 'coupon', id: 'I3', title: '옛 이슈 3', detail: '', status: 'resolved', since: minutesAgo(week), note: 'a1b2c3d' },
  ]);
  assert.deepEqual([turns.map((t) => t.what), notices, unread.records], [['질문 Q1'], [], false]); // 이슈는 「내 차례」가 아니다
}));

test('collectBoard: 이슈 줄이 깨져도 그 트랙의 질문과 다른 트랙의 이슈는 보이고, 못 읽었다고 알린다', () => inShop(async ({ tracks, collect }) => {
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), '- Q1 · 2026-01-09 10:00 — 쿠폰을 몇 장까지 쓰나?\n> I1 · 2026-01-09 11:00 — 쿠폰이 두 번 빠진다\n> I2 깨진 줄\n');
  writeFileSync(path.join(tracks, 'price.decisions.md'), '> I1 · 2026-01-09 11:00 — 값이 틀린다\n');
  const data = await collect();
  assert.deepEqual(data.turns.map((t) => t.what), ['질문 Q1']);
  assert.deepEqual(data.issues.map((x) => [x.trackId, x.id]), [['coupon', 'Q1'], ['price', 'I1']]);
  assert.deepEqual(data.notices, ['읽지 못했습니다. 이슈 기록 coupon: 3번째 줄: 이슈 기록의 꼴이 아니다']);
  assert.equal(data.unread.records, true);
  const html = renderBoard(data);
  assert.match(html, /<ul class="notice"><li>읽지 못했습니다\. 이슈 기록 coupon: 3번째 줄/);
  assert.doesNotMatch(html.slice(html.indexOf('<h2>이슈</h2>')), />없습니다</);
}));

test('collectBoard: rebase 하는 중인 트랙은 그 브랜치의 진행 파일로 센다. 끝난 때와 할 일을 잃지 않는다', () => inShop(async ({ web, coupon, writePlan, commit, collect, state }) => {
  const write = (dir, text) => writeFileSync(path.join(dir, 'price.txt'), text);
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '진행', '']]);
  commit('2026-01-06T00:00:00Z');
  write(coupon, 'coupon\n');
  writePlan([['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '완료', '']]);
  commit('2026-01-07T00:00:00Z');
  write(web, 'develop\n');
  gitIn(web, '2026-01-07T00:00:00Z', 'add', '-A');
  gitIn(web, '2026-01-07T00:00:00Z', 'commit', '-q', '--no-verify', '-m', 'x');
  await collect();
  const before = JSON.parse(readFileSync(state, 'utf8')).tracks;

  assert.throws(() => gitIn(coupon, '2026-01-08T00:00:00Z', 'rebase', 'develop')); // price.txt 가 충돌한다
  assert.equal(gitIn(coupon, NOW, 'branch', '--show-current').trim(), '');
  const { tracks: [track], turns, notices } = await collect({ now: NOW + 60_000 });
  assert.deepEqual([track.id, track.label, track.stage, track.counts?.total], ['coupon', '쿠폰 발급', '작업', 2]);
  assert.deepEqual([turns, notices], [[], []]); // 커밋이나 푸시를 하라고 하지 않는다
  assert.deepEqual(JSON.parse(readFileSync(state, 'utf8')).tracks, before);
}));

test('collectBoard: rebase 하는 중에 진행 파일이 아직 없으면 모른다고 하고 알린다', () => inShop(async ({ web, coupon, writePlan, commit, collect }) => {
  const write = (dir, text) => writeFileSync(path.join(dir, 'price.txt'), text);
  write(coupon, 'coupon\n');
  commit('2026-01-06T00:00:00Z'); // 충돌하는 커밋이 진행 파일의 커밋보다 먼저다
  writePlan([['T1', '쿠폰', '-', '완료', '']]);
  commit('2026-01-07T00:00:00Z');
  write(web, 'develop\n');
  gitIn(web, '2026-01-07T00:00:00Z', 'add', '-A');
  gitIn(web, '2026-01-07T00:00:00Z', 'commit', '-q', '--no-verify', '-m', 'x');
  assert.throws(() => gitIn(coupon, '2026-01-08T00:00:00Z', 'rebase', 'develop'));
  const { tracks: [track], notices, unread } = await collect();
  assert.deepEqual([track.id, track.stage, track.counts, unread.records], ['coupon', '?', null, true]);
  assert.match(notices.join('\n'), /rebase 하는 중이라 진행 파일을 찾지 못했습니다: coupon/);
}));

test('collectBoard: 태스크 표가 중간에 끊기면 못 읽은 표다. 되돌아와도 옛 일이 오늘 끝난 일이 되지 않는다', () => inShop(async ({ plan, writePlan, commit, collect }) => {
  const rows = [['T1', '쿠폰', '-', '완료', ''], ['T2', '할인', '-', '완료', ''], ['T3', '배송', '-', '진행', '']];
  writePlan([rows[0], ['T2', '할인', '-', '진행', ''], rows[2]]);
  commit('2026-01-06T00:00:00Z');
  writePlan(rows);
  commit('2026-01-07T00:00:00Z');
  const doneAt = (track) => track.tasks.map((t) => t.doneAt);
  const old = [null, '2026-01-07T00:00:00.000Z', null];
  assert.deepEqual(doneAt((await collect()).tracks[0]), old);

  const whole = readFileSync(plan, 'utf8');
  for (const cut of ['<<<<<<< HEAD\n', '\n']) {
    writeFileSync(plan, whole.replace('| T2 |', `${cut}| T2 |`));
    const { tracks: [track], notices, unread } = await collect({ now: NOW + 60_000 });
    assert.deepEqual([track.counts, track.stage, track.tasks, unread.records], [null, '작업', [], true], cut);
    assert.match(notices.join('\n'), /coupon \(진행 파일 coupon\.progress\.md 의 태스크 표\)/);
  }
  writeFileSync(plan, whole);
  assert.deepEqual(doneAt((await collect({ now: NOW + 120_000 })).tracks[0]), old);
}));

test('collectBoard: 번호 칸이 없는 표에 줄을 끼워도 끝난 때가 다른 일로 밀리지 않는다', () => inShop(async ({ plan, collect }) => {
  const write = (...rows) => writeFileSync(plan, `# 쿠폰 — 진행 파일\n\n## 메타\n\n| 항목 | 값 |\n| - | - |\n| 브랜치 | feat/coupon |\n\n## 태스크\n\n| 태스크 | 상태 |\n| - | - |\n${rows.map(([text, status]) => `| ${text} | ${status} |\n`).join('')}`);
  const seen = async (minutes) => (await collect({ now: NOW + minutes * 60_000 })).tracks[0].tasks.map((t) => [t.id, t.title, t.doneAt]);
  write(['쿠폰', '완료'], ['할인', '진행']);
  await seen(0);
  write(['쿠폰', '완료'], ['할인', '완료']);
  const ended = '2026-01-10T12:01:00.000Z';
  assert.deepEqual(await seen(1), [['#1', '쿠폰', null], ['#2', '할인', ended]]);
  write(['배송', '대기'], ['쿠폰', '완료'], ['할인', '완료']);
  assert.deepEqual(await seen(2), [['#1', '배송', null], ['#2', '쿠폰', null], ['#3', '할인', ended]]);
}));

test('collectBoard: 할 일을 모두 끝낸 단발 트랙은 끝이다. 병합이 남았다고 하지 않는다', () => inShop(async ({ tracks, collect }) => {
  writeFileSync(path.join(tracks, 'report.progress.md'), progress('매출 표', { 종류: '단발' }, [['T1', '표를 만든다', '-', '완료', '']]));
  const data = await collect();
  assert.equal(data.tracks.find((t) => t.id === 'report').stage, '끝');
  const html = renderBoard(data);
  assert.doesNotMatch(html, /병합은 아직입니다/);
  assert.match(html, /<b class="stage">끝<\/b>/);
}));

// ---- 승인 필요 ----

test('collectBoard: 승인이 필요한 할 일은 앞의 일이 끝나면 「내 차례」에 나온다', () => inShop(async ({ writePlan, collect }) => {
  const rows = (t4, t7) => [
    ['T4', '색인을 만든다', '-', t4, ''],
    ['T7', '시험 서버에 넣는다(승인 필요). T5 보다 먼저 한다', 'T4', t7, ''],
    ['T5', '운영 서버에 넣는다(승인 필요)', 'T4 · T7', '대기', ''],
    ['T6', '알린다', 'T4', '대기(승인 필요)', ''],
    ['T8', '옛 표를 지운다. 승인 필요 없음', '-', '대기', ''],
    ['T9', '새 표를 연다(승인 필요)', 'T99', '대기', ''], // 표에 없는 번호는 끝났는지 모른다
  ];
  const asked = async () => {
    const { turns, tracks: [track] } = await collect();
    return [turns.map((t) => [t.trackId, t.what, t.text, t.since, t.sessionId]), track.stage];
  };
  writePlan(rows('진행', '대기'));
  assert.deepEqual(await asked(), [[], '작업']);
  writePlan(rows('완료', '대기'));
  const notice = ['coupon', '승인 필요', '알린다', null, null];
  assert.deepEqual(await asked(), [[['coupon', '승인 필요', '시험 서버에 넣는다(승인 필요). T5 보다 먼저 한다', null, null], notice], '내 차례']);
  writePlan(rows('완료', '완료'));
  assert.deepEqual(await asked(), [[['coupon', '승인 필요', '운영 서버에 넣는다(승인 필요)', null, null], notice], '내 차례']);
}));

test('collectBoard: 「내 차례」 줄의 key 는 갱신해도 같고, 글이 바뀌면 달라진다. 글이 같은 줄도 겹치지 않는다', () => inShop(async ({ writePlan, collect }) => {
  const keys = async (tasks) => { writePlan(tasks); return (await collect()).turns.map((t) => t.key); };
  const sell = ['T1', '표를 지운다: 옛 쿠폰만(승인 필요)', '-', '대기', ''];
  const [a, b, ...rest] = await keys([sell, ['T2', '값을 바꾼다(승인 필요)', '-', '대기', '']]);
  assert.deepEqual([new Set([a, b]).size, rest], [2, []]);
  assert.deepEqual(await keys([['T8', '값을 바꾼다(승인 필요)', '-', '대기', ''], ['T9', ...sell.slice(1)]]), [b, a]); // 순서와 번호가 바뀌어도 같다
  const [changed] = await keys([['T1', '표를 지운다: 모든 쿠폰(승인 필요)', '-', '대기', '']]); // 할 일의 짧은 제목은 같다
  assert.notEqual(changed, a);
  const twin = ['T3', ...sell.slice(1)];
  const twins = await keys([sell, twin]);
  assert.equal(new Set(twins).size, 2);
  assert.deepEqual(await keys([sell, twin]), twins);
  const [left] = await keys([['T1', sell[1], '-', '완료', ''], twin]); // 앞의 것이 끝났다. 남은 줄이 그 답을 물려받지 않는다
  assert.notEqual(left, twins[0]);
}));

test('collectBoard: 승인할 내용은 줄이지 않는다. 상태의 괄호에 적은 것도 넣는다. 1,000자가 넘으면 tooLong 이다', () => inShop(async ({ writePlan, collect }) => {
  const row = async (task, status = '대기') => { writePlan([['T1', task, '-', status, '']]); const { turns: [t] } = await collect(); return [t.text, t.tooLong]; };
  const task = '문구 고치기(승인 필요): 단추의 색을 바꾼다. 그리고 쿠폰 표의 지난 줄을 모두 지운다';
  assert.deepEqual(await row(task), [task, false]);
  assert.deepEqual(await row('쿠폰 표를 비운다', '대기(승인 필요: 지난 달 것까지)'), ['쿠폰 표를 비운다 (승인 필요: 지난 달 것까지)', false]);
  assert.deepEqual(await row('쿠폰 표를 비운다', '대기(승인 필요)'), ['쿠폰 표를 비운다', false]);
  const long = `승인 필요 ${'😀'.repeat(994)}`; // 1,000자
  assert.deepEqual(await row(long), [long, false]);
  assert.deepEqual(await row(`${long}끝`), [`${long}끝`, true]);
}));

test('collectBoard: 「결정 대기」 줄은 무엇을 정하는지 보인다. 정할 것이 바뀌면 다른 줄이다', () => inShop(async ({ writePlan, collect }) => {
  const row = async (...tasks) => {
    writePlan([...tasks.map((task, i) => [`T${i + 1}`, task, '-', '막힘', '']), ['T9', '할인', '-', '진행', '']]);
    const { turns } = await collect();
    assert.equal(turns.length, 1);
    return turns[0];
  };
  const first = await row('D3 옛 표를 남기나', 'D4 할인율은 얼마인가');
  assert.deepEqual([first.what, first.text], ['결정 대기 2건', 'D3 옛 표를 남기나 / D4 할인율은 얼마인가']);
  assert.equal((await row('D3 옛 표를 남기나', 'D4 할인율은 얼마인가')).key, first.key);
  assert.notEqual((await row('D3 옛 표를 지우나', 'D4 할인율은 얼마인가')).key, first.key);
}));

test('collectBoard: 「병합 승인」 줄은 무엇을 병합하는지 보인다. 커밋이 늘면 다른 줄이다', () => inShop(async ({ coupon, writePlan, commit, collect }) => {
  const push = () => {
    const head = gitIn(coupon, WHEN, 'rev-parse', 'HEAD').trim();
    gitIn(coupon, WHEN, 'update-ref', 'refs/remotes/origin/feat/coupon', head);
    return head.slice(0, 7);
  };
  const row = async () => { const { turns } = await collect(); assert.deepEqual(turns.map((t) => t.what), ['병합 승인']); return turns[0]; };
  writePlan([['T1', '쿠폰', '-', '완료', '']]);
  commit('2026-01-08T00:00:00Z');
  const one = push();
  const first = await row();
  assert.equal(first.text, `web feat/coupon ${one} 까지 커밋 1개`);
  assert.equal((await row()).key, first.key);
  writeFileSync(path.join(coupon, 'a.txt'), 'a\n');
  commit('2026-01-09T00:00:00Z');
  const two = push();
  const next = await row();
  assert.equal(next.text, `web feat/coupon ${two} 까지 커밋 2개`);
  assert.notEqual(next.key, first.key);
}));

test('collectBoard: 「커밋 · 푸시」 줄도 커밋이 늘면 다른 줄이다', () => inShop(async ({ writePlan, commit, collect }) => {
  const row = async () => (await collect()).turns.map((t) => [t.what, t.text, t.key]);
  writePlan([['T1', '쿠폰', '-', '완료', '']]);
  commit('2026-01-08T00:00:00Z');
  const [[what, text, key]] = await row();
  assert.deepEqual([what, text], ['커밋 · 푸시', 'web']);
  writePlan([['T1', '쿠폰', '-', '완료', '끝']]);
  assert.deepEqual(await row(), [[what, text, key]]);
  commit('2026-01-09T00:00:00Z');
  assert.notEqual((await row())[0][2], key);
}));

test('mergeText: 쪽마다 쓴다. 모르는 값은 모른다고 쓴다', () => {
  const web = { repo: 'web', branch: 'feat/coupon', head: 'a1b2c3d4e5', count: 4 };
  assert.equal(mergeText([web, { repo: 'api', branch: 'feat/coupon', head: 'b2c3d4e5f6', count: null }]), 'web feat/coupon a1b2c3d 까지 커밋 4개, api feat/coupon b2c3d4e 까지 커밋 수 알 수 없음');
  assert.equal(mergeText([{ repo: 'web', branch: null, head: null, count: null }]), 'web 브랜치 알 수 없음 커밋 알 수 없음 까지 커밋 수 알 수 없음');
});

test('collectBoard: 상대가 없는 「기한 지난 협의」는 기한을 보인다. 기한이 바뀌면 다른 줄이다', () => inShop(async ({ tracks, collect }) => {
  const row = async (meta) => {
    writeFileSync(path.join(tracks, 'price.progress.md'), progress('가격 협의', { 종류: '협의', ...meta }, [['T1', '수수료를 묻는다', '-', '진행', '']]));
    return (await collect()).turns[0];
  };
  const alone = await row({ 기한: '2026-01-05' });
  assert.deepEqual([alone.what, alone.text, alone.since], ['기한 지난 협의', '기한 2026-01-05', '2026-01-05']);
  const asked = await row({ 상대: '결제팀', 기한: '2026-01-05' });
  assert.equal(asked.text, '상대 결제팀');
  assert.notEqual((await row({ 상대: '결제팀', 기한: '2026-01-06' })).key, asked.key);
}));

test('mainOf: 메인 창은 그 세션 번호의 열린 창이다. 보이지 않으면 null 이다', () => inShop(async ({ root, coupon, collect }) => {
  const agents = async () => [{ kind: 'interactive', sessionId: 'a', name: '쿠폰 창', cwd: coupon, status: 'idle' }, { kind: 'interactive', sessionId: 'm', name: '메인 창', cwd: root, status: 'idle' }];
  const data = await collect({ agents });
  assert.deepEqual(mainOf(data, 'm'), { sessionId: 'm', name: '메인 창' });
  assert.deepEqual(mainOf(data, 'a'), { sessionId: 'a', name: '쿠폰 창' });
  for (const none of ['x', null, undefined, '']) assert.equal(mainOf(data, none), null);
  assert.equal(mainOf(await collect({ agents: async () => { throw new Error('no claude'); } }), 'm'), null);
}));

test('collectBoard: 멈춤과 줄이 처음 보인 때를 상태 파일에 적고 다음에 돌려준다. 넘기지 않으면 적어 둔 것을 지키고, 깨졌으면 버린다', () => inShop(async ({ collect, state }) => {
  const seen = [];
  const lookOf = (next) => async (saved) => { seen.push(saved); return next; };
  const [none, some] = [{ pauses: {}, rows: null }, { pauses: { a: { over: true } }, rows: { q: { at: '2026-01-09T00:00:00.000Z', trackId: 'coupon' } } }];
  await collect({ look: lookOf(some) });
  await collect();
  await collect({ look: lookOf(none) });
  assert.deepEqual(seen, [none, some]);
  const { pauses, rows } = JSON.parse(readFileSync(state, 'utf8'));
  assert.deepEqual({ pauses, rows }, none);
  for (const broken of ['"pauses": []', '"rows": []', '"rows": { "q": null }']) {
    writeFileSync(state, `{ "version": 1, "tracks": {}, ${broken} }`);
    await collect({ look: lookOf(none) });
    assert.deepEqual(seen.pop(), none);
  }
}));

test('collectBoard: 보인 줄들과, 줄을 읽지 못했을 수 있는 작업을 알려 준다', () => inShop(async ({ plan, web, coupon, tracks, writePlan, commit, collect }) => {
  const see = async (more = {}) => {
    let seen;
    const data = await collect({ ...more, look: async (saved, now) => { seen = now; return saved; } });
    return { data, ...seen, lost: ['coupon', 'cart'].map(seen.blind) };
  };
  writePlan([['T1', '쿠폰(승인 필요)', '-', '대기', '']]);
  const good = await see();
  assert.deepEqual([good.at, good.turns, good.lost], [new Date(NOW).toISOString(), good.data.turns, [false, false]]);
  assert.deepEqual([good.data.generatedAt, good.turns.map((t) => t.trackId)], [good.at, ['coupon']]); // 답의 dataAt 과 견주는 때다
  assert.deepEqual((await see({ repos: [{ name: 'shop-web', side: 'web' }, { name: 'shop-api', side: 'was' }] })).lost, [true, true]); // 없는 레포는 읽지 못한다. 거기에 있던 줄도 빠진다
  writeFileSync(plan, readFileSync(plan, 'utf8').replace('대기', '기다림')); // 태스크 표를 읽지 못한다
  assert.deepEqual((await see()).lost, [true, false]);
  writePlan([['T1', '쿠폰', '-', '진행', '']]);
  commit('2026-01-08T00:00:00Z');
  writeFileSync(path.join(web, 'a.txt'), 'web\n');
  gitIn(web, WHEN, 'add', '-A');
  gitIn(web, WHEN, 'commit', '-q', '--no-verify', '-m', 'x');
  writeFileSync(path.join(coupon, 'a.txt'), 'coupon\n');
  commit('2026-01-09T00:00:00Z');
  assert.deepEqual((await see()).lost, [false, false]);
  assert.throws(() => gitIn(coupon, WHEN, 'rebase', 'develop')); // a.txt 가 충돌한다
  assert.deepEqual((await see()).lost, [true, false]);
  writeFileSync(path.join(tracks, 'cart.decisions.md'), '- Q1 결정 기록의 꼴이 아니다\n'); // 어느 작업의 것이든 빠졌을 수 있다
  assert.deepEqual((await see()).lost, [true, true]);
}));

test('collectBoard: 결정을 기다리는 줄은 「결정 대기」로만 센다', () => inShop(async ({ writePlan, collect }) => {
  writePlan([['T1', 'D3 할인율(승인 필요)', '-', '막힘(승인 필요)', '']]);
  assert.deepEqual((await collect()).turns.map((t) => t.what), ['결정 대기 1건']);
}));

test('collectBoard: 질문에 선택지가 있으면 나누어 준다', () => inShop(async ({ tracks, collect }) => {
  writeFileSync(path.join(tracks, 'coupon.decisions.md'), '- Q1 · 2026-01-09 10:00 — 쿠폰을 몇 장까지 쓰나? A: 한 장(권고) / B: 두 장\n');
  assert.deepEqual((await collect()).turns.map((t) => t.choices), [[{ key: 'A', text: '한 장(권고)', recommended: true }, { key: 'B', text: '두 장', recommended: false }]]);
}));
