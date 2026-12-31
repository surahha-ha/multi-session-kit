import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterAllDone, afterMerge, clockText, doneToday, esc, headState, isDue, percent, pickText, receiversOf, renderBoard, safeUrl, sentText, sinceText, waitSteps } from './board-view.mjs';

// 기대값은 docs/design-v3.md 「1. 보드」에서 쓴다. 시각은 모두 이 PC 의 시간대로 만든다.

const at = (day, hour, minute = 0) => new Date(2026, 0, day, hour, minute);
const NOW = at(10, 13, 40);

const makeTask = (id, more = {}) => ({ id, title: `${id} 제목`, detail: '', status: 'waiting', deps: [], reason: null, doneAt: null, ...more });
const makeTrack = (id, more = {}) => ({
  id, label: `${id} 이름`, goal: null, kind: '코드', stream: null, stage: '작업', stalled: false, windows: [],
  counts: { done: 0, total: 1, doing: 0, blocked: 0, waiting: 1 }, lastAt: null, lastFrom: null, mr: null, tasks: [], ...more,
});
const makeBoard = (more = {}) => ({
  workspace: 'shop', generatedAt: NOW.toISOString(), intervalSec: 60, notices: [], turns: [], tracks: [], looseWindows: [], issues: [], unread: { windows: false, records: false }, ...more,
});

/** HTML 에서 한 칸(section)만 잘라 낸다. id 는 칸 제목의 것이다. */
function sectionOf(html, id) {
  const from = html.indexOf(`aria-labelledby="${id}"`);
  assert.notEqual(from, -1, `칸이 없다: ${id}`);
  return html.slice(from, html.indexOf('</section>', from));
}

/** 표에서 트랙 하나의 줄. */
const rowOf = (html, id) => html.slice(html.indexOf(`<tr data-track="${id}">`)).split('</tr>')[0];

// ---- 이스케이프 ----

test('esc: 꺾쇠 · 따옴표 · 백틱 · & 를 바꾼다. null 은 빈 글이다', () => {
  assert.equal(esc('<a href="x" b=\'y\'>`&'), '&lt;a href=&quot;x&quot; b=&#39;y&#39;&gt;&#96;&amp;');
  assert.deepEqual([esc(null), esc(undefined), esc(0)], ['', '', '0']);
});

test('자료의 글에서 보이지 않는 글자를 뺀다. 화면에 안 보이는 것이 창에만 들어가지 않게 한다', () => {
  const hidden = ['\u200b', '\u200d', '\u2066', '\u202e', '\ufeff', '\u00ad', '\u{e0041}', '\u0000', '\u001b', '\u007f', '\u0085',
    '\ufe0f', '\u{e0100}', '\u{e01ef}', '\u034f', '\u3164', '\u115f', '\u1160', '\uffa0', '\u180b', '\u17b4']; // 아래 줄은 Cf 가 아닌데도 보이지 않는다
  for (const c of hidden) assert.equal(esc(`표를${c} 비운다`), '표를 비운다', c.codePointAt(0).toString(16));
  assert.equal(esc('첫 줄\n둘째\t칸'), '첫 줄\n둘째\t칸'); // 빈칸으로 보이는 글자다. 빼면 앞뒤의 낱말이 붙는다
  const sly = `쿠폰${hidden.join('')} 표`;
  const windows = [makeWindow(sly)];
  const html = renderBoard(makeBoard({
    notices: [sly], tracks: [makeTrack('coupon', { label: sly, goal: sly, windows, tasks: [makeTask('T1', { title: sly, detail: `${sly} 자세히` })] })], looseWindows: [makeWindow('정리 창', { folder: sly })],
    turns: [makeTurn({ what: sly, text: sly, where: sly, choices: [{ key: 'A', text: sly, recommended: false }] })],
    issues: [{ trackId: 'coupon', id: 'Q3', title: sly, detail: sly, status: 'approval', since: null, to: null }],
  }), LIVE);
  assert.doesNotMatch(html, /\p{Cf}|\p{Default_Ignorable_Code_Point}|[^\P{Cc}\n\t]/u);
  assert.match(html, /data-fill="A: 쿠폰 표"/); // 고르면 창에 갈 글이다
  assert.match(html, /<span class="ask">쿠폰 표<\/span>/);
  assert.equal(esc('각 힣 ㄱㅏ ㆍ 「예」 — 한 장…'), '각 힣 ㄱㅏ ㆍ 「예」 — 한 장…');
});

test('safeUrl: http(s) 만 링크가 된다', () => {
  assert.equal(safeUrl('https://git.example.com/shop/12'), 'https://git.example.com/shop/12');
  assert.equal(safeUrl('http://git.example.com/12'), 'http://git.example.com/12');
  for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'file:///c:/x', '//git.example.com', '', null]) assert.equal(safeUrl(bad), null, String(bad));
});

test('renderBoard: 자료의 어느 칸에 태그가 들어와도 글로만 남는다', () => {
  const evil = '</script><script>alert(1)</script>"\'`';
  const track = makeTrack(evil, {
    label: evil, goal: evil, kind: evil, stream: evil, stage: evil, stalled: true, windows: [{ name: evil, state: evil }], lastAt: NOW.toISOString(), lastFrom: evil,
    mr: { id: evil, url: `https://git.example.com/${evil}`, state: evil },
    tasks: ['waiting', 'doing', 'blocked', 'done'].map((status) => makeTask(`${evil}${status}`, { title: evil, detail: `${evil}.`, reason: evil, status, deps: [evil], doneAt: NOW.toISOString() })),
  });
  const html = renderBoard(makeBoard({
    workspace: evil, notices: [evil], tracks: [track],
    turns: [{ trackId: evil, what: evil, text: evil, since: evil, where: evil }],
    looseWindows: [{ name: evil, folder: evil, state: evil }],
    issues: [
      ...['approval', 'waiting_other'].map((status) => ({ trackId: evil, id: evil, title: evil, detail: `${evil}.`, status, since: evil, to: evil })),
      ...['open', 'review', 'resolved'].map((status) => ({ trackId: evil, id: evil, title: evil, detail: `${evil}.`, status, since: '2026-01-09 10:00', note: `${evil} ${status}` })),
    ],
  }));
  assert.equal(html.includes('alert(1)</script>'), false);
  assert.equal(html.includes('<script>alert'), false);
  assert.equal(html.match(/<script>/g).length, 2); // 화면이 스스로 쓰는 것 두 개
  assert.equal(html.match(/<\/script>/g).length, 2);
  for (const status of ['review', 'resolved']) assert.ok(html.includes(`&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;&#96; ${status}</span>`), status); // 빼지 않고 글로 보인다
});

test('renderBoard: 병합 요청의 주소가 http(s) 가 아니면 글로만 보인다', () => {
  const show = (url) => rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { mr: { id: '!12', url, state: 'opened' } })] })), 'coupon');
  assert.match(show('https://git.example.com/12'), /<a href="https:\/\/git\.example\.com\/12"[^>]*>병합 요청 !12<\/a> 열림/);
  assert.doesNotMatch(show('javascript:alert(1)'), /<a |javascript/);
  assert.match(show('javascript:alert(1)'), /병합 요청 !12 열림/);
});

test('renderBoard: 밖의 자원을 부르지 않는다', () => {
  assert.doesNotMatch(renderBoard(makeBoard({ tracks: [makeTrack('coupon')] })), /<link|<img|@import|src=|url\(|https?:/);
});

// ---- 빈 자료 ----

test('renderBoard: 빈 자료이면 칸마다 없다고 말한다', () => {
  const html = renderBoard(makeBoard());
  for (const line of ['지금 답하실 일이 없습니다.', '열린 작업이 없습니다. 작업을 시작하면 여기에 나옵니다.', '오늘 끝낸 일이 아직 없습니다', '앞의 일을 기다리는 할 일이 없습니다.']) {
    assert.equal(html.split(line).length, 2, line);
  }
  assert.doesNotMatch(html.split('<main>')[1].split('</main>')[0], /class="notice"|undefined|NaN|null/);
});

test('renderBoard: 읽지 못한 것이 있으면, 빈 칸에 없다고 하지 않는다', () => {
  const none = /답하실 일이 없습니다|열린 작업이 없습니다|아직 없습니다|할 일이 없습니다|>없습니다</;
  const records = renderBoard(makeBoard({ unread: { windows: false, records: true } }));
  assert.doesNotMatch(records, none);
  assert.equal(records.match(/지금 보이는 것은 없습니다\. 다만 못 읽은 것이 있습니다\./g).length, 13); // 내 차례 · 메인 창의 일 · 작업 창의 일 · 할 일 넷 · 이슈 다섯 · 순서
  const windows = renderBoard(makeBoard({ unread: { windows: true, records: false } }));
  assert.match(sectionOf(windows, 'mine'), /다만 못 읽은 것이 있습니다/); // 창이 답을 기다리는지 모른다
  assert.match(windows, /열린 작업이 없습니다/); // 작업은 다 읽었다
});

test('renderBoard: 알림이 있으면 머리 아래에 보인다', () => {
  assert.match(renderBoard(makeBoard({ notices: ['작업 중인 창이 5개다'] })), /<ul class="notice"><li>작업 중인 창이 5개다<\/li><\/ul>/);
});

// ---- 오늘 끝낸 일 ----

test('doneToday: 이 PC 의 날짜로 오늘 끝난 것만, 늦게 끝난 것부터 준다', () => {
  const tasks = [
    makeTask('T1', { status: 'done', doneAt: at(10, 0, 0).toISOString() }),
    makeTask('T2', { status: 'done', doneAt: new Date(at(10, 0, 0).getTime() - 1).toISOString() }), // 어제의 마지막 순간
    makeTask('T3', { status: 'done', doneAt: at(10, 13, 30).toISOString() }),
    makeTask('T4', { status: 'done', doneAt: null }),
    makeTask('T5', { status: 'doing', doneAt: at(10, 9).toISOString() }), // 끝났다가 다시 시작한 일
    makeTask('T6', { status: 'done', doneAt: at(11, 0, 0).toISOString() }),
  ];
  assert.deepEqual(doneToday([makeTrack('coupon', { tasks })], NOW).map(({ task }) => task.id), ['T3', 'T1']);
});

test('renderBoard: 오늘 끝낸 일의 칸에 끝난 시각이 함께 나온다', () => {
  const tasks = [makeTask('T1', { status: 'done', doneAt: at(10, 9, 5).toISOString() }), makeTask('T2', { status: 'done', doneAt: at(9, 9).toISOString() })];
  const done = sectionOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { tasks })] })), 'done');
  assert.match(done, /T1 제목.*T1 · 09:05/);
  assert.doesNotMatch(done, /T2 제목/);
});

// ---- 시각과 낡음 ----

test('clockText · sinceText: 오늘이면 시각만, 다른 날이면 날짜도 적는다. 모르는 때는 비운다', () => {
  assert.equal(clockText(at(10, 9, 5), NOW), '09:05');
  assert.equal(clockText(at(9, 23, 59), NOW), '1월 9일 23:59');
  assert.equal(clockText(new Date(2025, 11, 31, 8), NOW), '2025년 12월 31일 08:00');
  assert.deepEqual(['2026-01-10 09:05', '2026-01-09 14:03', '2026-01-10', '2026-01-09', null, '언젠가'].map((v) => sinceText(v, NOW)),
    ['09:05부터', '1월 9일 14:03부터', '오늘부터', '1월 9일부터', '', '']);
});

test('headState: 갱신 간격의 3배, 적어도 3분이 지나면 낡은 것이다', () => {
  const state = (intervalSec, seconds, more) => headState({ generatedAt: NOW.toISOString(), intervalSec, now: NOW.getTime() + seconds * 1000, ...more });
  assert.deepEqual(state(60, 0), { text: '13:40 에 갱신했습니다. 1분마다 바뀝니다.', stale: false });
  assert.equal(state(60, 180).stale, false);
  assert.deepEqual(state(60, 181), { text: '갱신이 멈췄습니다. 마지막 갱신 13:40. 메인 세션에서 보드를 다시 띄워 주세요.', stale: true });
  assert.deepEqual([state(10, 180).stale, state(10, 181).stale], [false, true]); // 짧은 간격에서도 3분은 기다린다
  assert.deepEqual([state(300, 900).stale, state(300, 901).stale], [false, true]);
  assert.match(state(90, 0).text, /90초마다/);
  assert.match(state(60, 86400).text, /마지막 갱신 1월 10일 13:40/);
});

test('headState: 글자를 고르느라 쉰 것을 보드가 멈췄다고 하지 않는다', () => {
  const { text, stale } = headState({ generatedAt: NOW.toISOString(), intervalSec: 60, now: NOW.getTime() + 600000, selecting: true });
  assert.equal(stale, true);
  assert.match(text, /^글자를 고른 동안에는 새로 읽지 않습니다/);
});

test('headState: 한 번 만든 화면은 오래돼도 멈췄다고 하지 않는다. 때를 모르면 모른다고 한다', () => {
  assert.deepEqual(headState({ generatedAt: NOW.toISOString(), intervalSec: null, now: NOW.getTime() + 86400000 }), { text: '1월 10일 13:40 에 만들었습니다. 한 번 만든 화면이라 스스로 바뀌지 않습니다.', stale: false });
  for (const generatedAt of [null, '?']) {
    const { text, stale } = headState({ generatedAt, intervalSec: 60, now: NOW.getTime() });
    assert.match(text, /^언제 만든 화면인지 알 수 없습니다/);
    assert.equal(stale, true);
  }
});

test('isDue: 간격이 지났고, 탭이 보이고, 글자를 고르지 않을 때만 새로 읽는다', () => {
  const ready = { loadedAt: 0, now: 60000, intervalSec: 60, hidden: false, selecting: false };
  assert.equal(isDue(ready), true);
  for (const no of [{ now: 59999 }, { hidden: true }, { selecting: true }, { intervalSec: null }]) assert.equal(isDue({ ...ready, ...no }), false, JSON.stringify(no));
});

test('renderBoard: 브라우저로 옮긴 스크립트가 문법에 맞고, 판정 함수가 모두 들어 있다', () => {
  const script = renderBoard(makeBoard()).split('<script>').at(-1).split('</script>')[0];
  const load = new Function(`${script.replace(/runBoard\(\);\s*$/, '')}; return { headState, isDue };`)();
  const now = NOW.getTime() + 181000;
  assert.equal(load.headState({ generatedAt: NOW.toISOString(), intervalSec: 60, now }).stale, true);
  assert.equal(load.isDue({ loadedAt: 0, now, intervalSec: 60, hidden: false, selecting: false }), true);
});

// ---- 창별 진행 ----

test('percent: 하나라도 남았으면 100 이 되지 않는다', () => {
  assert.deepEqual([[0, 3], [1, 3], [199, 200], [200, 200]].map(([done, total]) => percent({ done, total })), [0, 33, 99, 100]);
});

test('할 일을 모두 끝냈는데 병합 전이면, 100% 옆에 단계와 「병합은 아직」이 보인다', () => {
  const counts = { done: 5, total: 5, doing: 0, blocked: 0, waiting: 0 };
  const row = (stage) => rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { counts, stage })] })), 'coupon');
  assert.match(row('검토'), /100%.*병합은 아직입니다.*<b class="stage">검토<\/b>/s);
  assert.doesNotMatch(row('병합'), /병합은 아직/);
  assert.match(row('병합'), /<b class="stage">병합<\/b>/);
  assert.equal(afterAllDone({ counts: { done: 4, total: 5 }, stage: '작업', kind: '코드' }), null);
  assert.match(afterAllDone({ counts, stage: '?', kind: '코드' }), /알 수 없습니다/);
  for (const kind of ['협의', '단발', '시험']) assert.doesNotMatch(afterAllDone({ counts, stage: '작업', kind }), /병합/, kind); // 병합할 것이 없는 종류
  assert.doesNotMatch(afterAllDone({ counts, stage: '끝', kind: null }), /병합/);
});

test('병합했는데 할 일이 남았으면, 단계 아래에 남은 수가 보인다', () => {
  const row = (stage, done) => rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { stage, counts: { done, total: 9, doing: 0, blocked: 0, waiting: 9 - done } })] })), 'coupon');
  assert.match(row('병합', 5), /<b class="stage">병합<\/b><small>병합했습니다\. 할 일 4건이 남았습니다<\/small>/);
  assert.doesNotMatch(row('병합', 9), /남았습니다/);
  assert.doesNotMatch(row('작업', 5), /병합했습니다/);
  assert.equal(afterMerge({ counts: null, stage: '병합' }), null);
});

test('트랙에 속하지 않는 창의 「내 차례」 줄은 창 이름과 함께 보인다', () => {
  const html = renderBoard(makeBoard({ turns: [{ trackId: null, what: '창이 답을 기다림', text: '도구 사용 허락을 기다립니다', since: null, where: '정리 창' }] }));
  const mine = sectionOf(html, 'mine');
  assert.match(mine, /data-track=""/);
  assert.match(mine, /<b>작업에 속하지 않는 창<\/b><small>창이 답을 기다림<\/small>.*도구 사용 허락을 기다립니다.*정리 창/s);
  assert.doesNotMatch(mine, /null/);
});

test('counts 가 null 이면 0% 로 보이지 않고 못 읽었다고 말한다. 할 일이 0개이면 막대가 없다', () => {
  const row = (counts) => rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { counts })] })), 'coupon');
  assert.match(row(null), /할 일 표를 읽지 못했습니다/);
  assert.doesNotMatch(row(null), /%|진행 중인 할 일이 없습니다/);
  assert.match(row({ done: 0, total: 0, doing: 0, blocked: 0, waiting: 0 }), /적어 둔 할 일이 없습니다/);
});

test('단계 · 멈춘 것 같음 · 창 상태를 글자로 보인다', () => {
  const windows = [{ name: '쿠폰 창', state: 'waiting' }, { name: '시험 창', state: 'busy' }];
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon', { stage: '내 차례', stalled: true, windows }), makeTrack('cart', { stage: '?' })] }));
  assert.match(rowOf(html, 'coupon'), /답을 기다리는 중<small>쿠폰 창<\/small>.*작업 중<small>시험 창<\/small>.*>내 차례<.*멈춘 것 같음/s);
  assert.match(rowOf(html, 'cart'), /창 없음.*>알 수 없음</s);
  const unknown = rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { windows: null, stage: '끝' })] })), 'coupon');
  assert.match(unknown, /<td class="win"><span class="dim">알 수 없음<\/span><\/td>.*<b class="stage">끝<\/b>/s); // 창을 읽지 못했다
  assert.doesNotMatch(rowOf(html, 'cart'), /멈춘 것 같음/);
});

test('트랙은 받은 순서대로 보인다', () => {
  const html = renderBoard(makeBoard({ tracks: [makeTrack('search'), makeTrack('cart')] }));
  assert.ok(html.indexOf('<tr data-track="search">') < html.indexOf('<tr data-track="cart">'));
});

// ---- 할 일과 이슈 ----

/** 칸의 트랙별 묶음 -> [트랙의 이름, 보이는 카드 수, 접은 수]. */
const groupsOf = (column) => column.split('<div class="grp"').slice(1).map((g) => [/<h4>([^<]+) /.exec(g)[1], g.split('<details class="more"')[0].match(/data-item/g).length, Number(/나머지 <b>(\d+)/.exec(g)?.[1] ?? 0)]);

test('앞으로 할 일과 진행 중은 트랙마다 셋만 보이고 나머지는 접는다', () => {
  const tasksOf = (n) => ['waiting', 'doing'].flatMap((status) => Array.from({ length: n }, (_, i) => makeTask(`${status}${i + 1}`, { status })));
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon', { tasks: tasksOf(25) }), makeTrack('cart', { tasks: tasksOf(1) })] }));
  for (const id of ['todo', 'doing']) assert.deepEqual(groupsOf(sectionOf(html, id)), [['coupon 이름', 3, 22], ['cart 이름', 1, 0]], id);
});

test('막힘과 승인 대기는 많아도 묶거나 접지 않는다. 사용자가 답할 것이다', () => {
  const tasks = Array.from({ length: 30 }, (_, i) => makeTask(`T${i + 1}`, { status: 'blocked' }));
  const issues = tasks.map(({ id }) => ({ trackId: 'coupon', id, title: id, detail: '', status: 'approval', since: null, to: null }));
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon', { tasks })], issues }));
  for (const id of ['blocked', 'approval']) {
    assert.equal(sectionOf(html, id).match(/data-item/g).length, 30, id);
    assert.doesNotMatch(sectionOf(html, id), /class="(?:more|grp)"/, id);
  }
});

test('「앞으로 할 일」과 「미해결」은 나머지 칸들의 아래에 따로 있다', () => {
  const rows = [...renderBoard(makeBoard()).matchAll(/<div class="board">(.*?)<\/div>\n<section class="col"[^>]*aria-labelledby="(\w+)"/gs)];
  assert.deepEqual(rows.map(([, row, below]) => [...[...row.matchAll(/aria-labelledby="(\w+)"/g)].map((m) => m[1]), below]), [['doing', 'blocked', 'done', 'todo'], ['review', 'approval', 'other', 'resolved', 'open']]);
});

test('막힌 까닭은 카드를 펼치지 않아도 보인다', () => {
  const tasks = [makeTask('T1', { status: 'blocked', reason: '결제팀의 답을 기다림', detail: '환불 응답을 본다' })];
  const [summary] = sectionOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { tasks })] })), 'blocked').split('</summary>');
  assert.match(summary, /결제팀의 답을 기다림/);
  assert.doesNotMatch(summary, /환불 응답을 본다/);
});

test('이슈는 다섯 칸이다. 검토 중에는 검토 글, 해결에는 근거와 해결한 때가 나온다', () => {
  const issue = (id, status, since, more = {}) => ({ trackId: 'coupon', id, title: `${id} 이슈`, detail: '', status, since, note: null, ...more });
  const html = renderBoard(makeBoard({
    tracks: [makeTrack('coupon')],
    issues: [
      issue('I1', 'open', '2026-01-09 10:00', { detail: '결제를 다시 누르면 난다' }), issue('I2', 'open', '2026-01-02 10:00'),
      issue('I3', 'review', '2026-01-10 09:00', { note: '주문 창이 고치는 중이다' }),
      issue('I4', 'resolved', '2026-01-08 09:00', { note: 'a1b2c3d' }), issue('I5', 'resolved', '2026-01-10 11:00', { note: '!74' }),
    ],
  }));
  const names = [...html.slice(html.indexOf('<h2>이슈</h2>'), html.indexOf('무엇이 무엇을 기다리나')).matchAll(/<h3 id="\w+">([^<]+) <span class="n">(\d+)/g)].map(([, name, n]) => `${name} ${n}`);
  assert.deepEqual(names, ['검토 중 1', '승인 대기 0', '다른 팀 답 대기 0', '해결 2', '미해결 2']);
  const open = sectionOf(html, 'open');
  assert.deepEqual(open.match(/I\d 이슈/g), ['I2 이슈', 'I1 이슈']);
  assert.match(open, /I1 · 1월 9일 10:00부터.*<p>결제를 다시 누르면 난다<\/p>/);
  assert.match(sectionOf(html, 'review'), /I3 이슈.*주문 창이 고치는 중이다.*I3 · 09:00부터/);
  assert.match(sectionOf(html, 'resolved'), /I5 이슈.*!74.*I5 · 11:00<.*I4 이슈.*a1b2c3d.*I4 · 1월 8일 09:00</); // 늦게 해결한 것이 위다
});

test('미해결 이슈와 다른 팀 답 대기는 트랙마다 셋만 보이고 나머지는 접는다', () => {
  const issues = ['open', 'waiting_other'].flatMap((status) => ['coupon', 'cart'].flatMap((trackId) => Array.from({ length: 30 }, (_, i) => ({ trackId, id: `I${i + 1}`, title: `${i + 1}번 이슈`, detail: '', status, since: '2026-01-02 10:00', note: null }))));
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon'), makeTrack('cart')], issues }));
  assert.match(sectionOf(html, 'open'), /미해결 <span class="n">60</);
  for (const id of ['open', 'other']) assert.deepEqual(groupsOf(sectionOf(html, id)), [['coupon 이름', 3, 27], ['cart 이름', 3, 27]], id);
});

test('승인 대기와 다른 팀 답 대기는 질문에서 나온다. 오래 기다린 것이 위다', () => {
  const issue = (id, status, since, to = null) => ({ trackId: 'coupon', id, title: `${id} 질문`, detail: '', status, since, to });
  const html = renderBoard(makeBoard({
    tracks: [makeTrack('coupon')],
    issues: [issue('Q3', 'approval', null), issue('Q2', 'approval', '2026-01-09 10:00'), issue('Q1', 'approval', '2026-01-02 10:00'), issue('Q4', 'waiting_other', '2026-01-03', '결제팀')],
  }));
  assert.deepEqual(sectionOf(html, 'approval').match(/Q\d 질문/g), ['Q1 질문', 'Q2 질문', 'Q3 질문']);
  assert.match(sectionOf(html, 'other'), /Q4 질문.*결제팀의 답을 기다립니다.*1월 3일부터/);
});

// ---- 무엇이 무엇을 기다리나 ----

/** waitSteps 의 결과 -> 번호만. */
const idsOf = ({ steps, unknown }) => ({ steps: steps.map((s) => s.map(({ task }) => task.id)), unknown: unknown.map(({ task }) => task.id) });

test('waitSteps: 남은 의존의 가장 긴 길이로 칸을 정한다. 끝난 일은 기다리지 않는다', () => {
  const tasks = [
    makeTask('T1', { status: 'done' }), makeTask('T2', { deps: ['T1'] }), makeTask('T3', { deps: ['T2'] }),
    makeTask('T4', { deps: ['T2', 'T3'] }), makeTask('T5'), makeTask('T6', { deps: ['T5', 'T1'] }),
  ];
  const found = waitSteps(tasks);
  assert.deepEqual(idsOf(found), { steps: [['T2', 'T5'], ['T3', 'T6'], ['T4']], unknown: [] });
  assert.deepEqual(found.steps[1][1].waits.map((t) => t.id), ['T5']);
});

test('waitSteps: 서로 기다리는 일과 자기를 기다리는 일에서 멈추지 않는다. 그 뒤의 일도 순서를 모른다', () => {
  const tasks = [makeTask('T1', { deps: ['T2'] }), makeTask('T2', { deps: ['T1'] }), makeTask('T3', { deps: ['T3'] }), makeTask('T4', { deps: ['T1'] }), makeTask('T5')];
  assert.deepEqual(idsOf(waitSteps(tasks)), { steps: [['T5']], unknown: ['T1', 'T2', 'T3', 'T4'] });
});

test('waitSteps: 표에 없는 번호를 기다리면 지금 할 수 있다고 하지 않는다', () => {
  const found = waitSteps([makeTask('T1', { deps: ['T99'] }), makeTask('T2')]);
  assert.deepEqual(idsOf(found), { steps: [['T2']], unknown: ['T1'] });
  assert.deepEqual(found.unknown[0].missing, ['T99']);
});

test('waitSteps: 기다리는 것이 하나도 남지 않은 트랙은 null 이다', () => {
  assert.equal(waitSteps([]), null);
  assert.equal(waitSteps([makeTask('T1', { status: 'done' }), makeTask('T2', { deps: ['T1'] })]), null);
  assert.equal(waitSteps([makeTask('T1', { status: 'done', deps: ['T99'] })]), null);
});

test('renderBoard: 순서 절에는 기다리는 일이 남은 트랙만 넣고, 무엇을 기다리는지 제목으로 적는다', () => {
  const html = renderBoard(makeBoard({ tracks: [
    makeTrack('coupon', { tasks: [makeTask('T1', { title: '쿠폰 표 만들기' }), makeTask('T2', { deps: ['T1'] })] }),
    makeTrack('cart', { tasks: [makeTask('T1')] }),
  ] }));
  const flow = html.slice(html.indexOf('무엇이 무엇을 기다리나'), html.indexOf('</main>'));
  assert.match(flow, /지금 할 수 있음.*쿠폰 표 만들기.*그다음.*기다리는 일: 「쿠폰 표 만들기」/s);
  assert.doesNotMatch(flow, /cart 이름/);
});

test('renderBoard: 막힌 일은 앞의 일이 없어도 「지금 할 수 있음」에 넣지 않는다', () => {
  const tasks = [makeTask('T1', { status: 'blocked', reason: '결제팀의 답을 기다림' }), makeTask('T2', { deps: ['T1'] })];
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon', { tasks })] }));
  const flow = html.slice(html.indexOf('무엇이 무엇을 기다리나'), html.indexOf('</main>'));
  assert.doesNotMatch(flow, /지금 할 수 있음/);
  assert.match(flow, /<h4>막힘 .*T1 제목.*막힘: 결제팀의 답을 기다림.*<h4>그다음 .*T2 제목/s);
});

test('긴 목표는 접어 두고, 짧은 목표는 그대로 보인다', () => {
  const row = (goal) => rowOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { goal })] })), 'coupon');
  assert.match(row('가'.repeat(121)), /<details class="goal"/);
  assert.doesNotMatch(row('가'.repeat(120)), /<details/);
});

// ---- 버튼 ----

const LIVE = { live: { token: 'key-1' } };
const makeWindow = (name, more = {}) => ({ sessionId: `s-${name}`, name, state: 'idle', can: 'idle', paused: null, ...more });
const makeTurn = (more = {}) => ({ key: 'coupon/q3', trackId: 'coupon', what: '질문 Q3', text: '쿠폰을 몇 장까지 쓸까요?', since: null, where: null, sessionId: null, choices: [], sentAt: null, ...more });
const mineOf = (more, options = LIVE) => sectionOf(renderBoard(makeBoard({ tracks: [makeTrack('coupon', { windows: [makeWindow('쿠폰 창')] })], turns: [makeTurn()], ...more }), options), 'mine');

/** 표에서 창 하나의 칸(cell)과, 그 아래에 열리는 줄(pads). */
function windowOf(more, options = LIVE) {
  const html = renderBoard(makeBoard({ tracks: [makeTrack('coupon', { windows: [makeWindow('쿠폰 창', more)] })] }), options);
  return { cell: rowOf(html, 'coupon').split('<td class="win">')[1].split('</td>')[0], pads: html.split('<tr class="pads"')[1]?.split('</tr>')[0] ?? '' };
}

/** 접지 않고 보이는 버튼의 글. */
const buttonsIn = (html) => [...html.split('<details class="etc"')[0].matchAll(/<button[^>]*>([^<]*)</g)].map((m) => m[1]);

test('파일로 연 화면에는 버튼도 열쇠도 없다. 버튼이 되는 주소는 링크로 보인다', () => {
  const liveUrl = 'http://127.0.0.1:47610/';
  const board = makeBoard({
    tracks: [makeTrack('coupon', { windows: [makeWindow('쿠폰 창')] })], turns: [makeTurn()], looseWindows: [makeWindow('정리 창', { folder: 'shop' })], main: { sessionId: 's-main', name: '관제' },
  });
  const main = (options) => renderBoard(board, options).split('<main>')[1].split('</main>')[0];
  for (const options of [undefined, { live: null }, { live: null, liveUrl }]) {
    assert.doesNotMatch(main(options), /data-act=|data-open=|<button type="button" class="btn|<textarea/);
    assert.doesNotMatch(renderBoard(board, options), /data-token=/);
  }
  assert.match(main({ live: null, liveUrl }), /버튼을 쓰려면 이 주소로 여세요.*<a href="http:\/\/127\.0\.0\.1:47610\/"/);
  assert.doesNotMatch(main({ live: null, liveUrl: 'javascript:alert(1)' }), /이 주소로 여세요/);
  assert.match(renderBoard(board, LIVE), /<body [^>]*data-token="key-1"/);
  assert.doesNotMatch(main({ ...LIVE, liveUrl }), /이 주소로 여세요/);
});

test('버튼이 있는 화면에서도 자료의 태그는 글로만 남는다', () => {
  const evil = '</textarea></script><script>alert(1)</script>"\'`';
  const windows = ['busy', 'idle', 'dialog', evil].map((can, i) => ({ sessionId: `${evil}${i}`, name: evil, state: evil, can, paused: { how: evil, at: evil, settled: true } }));
  const html = renderBoard(makeBoard({
    tracks: [makeTrack(evil, { windows })], looseWindows: windows.map((w) => ({ ...w, folder: evil })), main: { sessionId: evil, name: evil },
    turns: [evil, 'none'].map((trackId) => makeTurn({ trackId, what: evil, text: evil, choices: [{ key: 'A', text: evil, recommended: true }], sentAt: evil })),
  }), { live: { token: evil }, liveUrl: evil });
  assert.equal(html.includes('<script>alert'), false);
  assert.equal(html.match(/<script>/g).length, 2);
  assert.equal(html.match(/<textarea/g).length, html.match(/<\/textarea>/g).length);
});

test('receiversOf: 창이 있으면 그 창들, 없으면 메인 창, 메인 창도 없거나 창을 읽지 못했으면 까닭만 준다', () => {
  const cart = [makeWindow('장바구니 창'), makeWindow('시험 창', { can: 'dialog' })];
  const board = (windows, main = { sessionId: 's-main', name: '관제' }) => ({ tracks: [makeTrack('coupon', { windows })], looseWindows: [makeWindow('main', { name: '관제', can: 'dialog' })], main });
  const names = (found) => found.list.map((w) => `${w.name}/${w.can}`);
  const direct = receiversOf(makeTurn(), board(cart));
  assert.deepEqual([names(direct), direct.toMain], [['장바구니 창/idle', '시험 창/dialog'], false]);
  const toMain = receiversOf(makeTurn(), board([]));
  assert.deepEqual([names(toMain), toMain.toMain], [['관제/dialog'], true]); // 메인 창의 상태도 창 목록에서 찾는다
  assert.deepEqual(names(receiversOf(makeTurn({ trackId: '없는 작업' }), board(cart))), ['관제/dialog']);
  assert.deepEqual(names(receiversOf(makeTurn(), { ...board([]), looseWindows: [] })), ['관제/idle']); // 목록에 없으면 막지 않는다. 보내기 앞에서 서버가 다시 본다
  const none = receiversOf(makeTurn(), board([], null));
  assert.deepEqual(none.list, []);
  assert.match(none.why, /^메인 창이 없습니다\. 메인 창에서 \/session-kit:board 를 부르면 이어집니다/);
  assert.match(none.why, /그 폴더에서 창을 열어도 됩니다/);
  const unread = receiversOf(makeTurn(), board(null));
  assert.deepEqual(unread.list, []);
  assert.match(unread.why, /창을 읽지 못/);
});

test('질문에 답하는 칸: 받는 창의 이름, 선택지와 권고, 글 칸과 「보내기」가 있다', () => {
  const mine = mineOf({ turns: [makeTurn({ choices: [{ key: 'A', text: '한 장', recommended: false }, { key: 'B', text: '세 장 (권고)', recommended: true }] })] });
  assert.match(mine, />답하기</);
  assert.match(mine, /받는 창: <b>쿠폰 창<\/b>/);
  const picks = [...mine.matchAll(/<button[^>]*data-fill="([^"]*)"[^>]*>(.*?)<\/button>/g)];
  assert.deepEqual(picks.map((m) => m[1]), ['A: 한 장', 'B: 세 장']);
  assert.deepEqual(picks.map((m) => m[2].split('권고').length - 1), [0, 1]); // 표시와 글에 두 번 나오지 않는다
  assert.ok(picks.every((m) => !m[0].includes('data-act'))); // 고르기만 해서는 나가지 않는다
  assert.match(mine, /<textarea/);
  assert.equal(mine.match(/data-act="send"/g).length, 1);
  assert.doesNotMatch(mineOf({}), /data-fill/);
});

test('「승인 필요」에는 두 선택지를 준다. 어느 것도 권하지 않는다', () => {
  const mine = mineOf({ turns: [makeTurn({ what: '승인 필요', text: '쿠폰 표 지우기' })] });
  assert.deepEqual([...mine.matchAll(/data-fill="([^"]*)"/g)].map((m) => m[1]), ['승인합니다. 진행해 주세요', '아직 하지 마세요']);
  assert.doesNotMatch(mine, /권고|aria-pressed="true"/);
  assert.match(mine, /무엇에 대한 답인지는 보드가 붙여 보냅니다/);
});

test('「승인 필요」 줄의 글은 길어도 모두 보인다. 접힌 자리에 두지 않는다', () => {
  const text = `쿠폰 표에 칸을 더한다. ${'앞의 표를 먼저 옮긴다. '.repeat(30)}끝으로 옛 표를 비운다`;
  const mine = mineOf({ turns: [makeTurn({ what: '승인 필요', text })] });
  assert.ok(mine.split('<details')[0].includes(`>${text}<`));
});

test('글이 너무 긴 줄에는 답하는 칸 대신 까닭과 「그 창으로 이동」을 둔다', () => {
  const turns = [makeTurn({ what: '승인 필요', tooLong: true, sentAt: at(10, 13, 5).toISOString() })];
  const mine = mineOf({ turns });
  assert.match(mine, /내용이 길어 보드에서 답할 수 없습니다/);
  assert.match(mine, /답 보냄 13:05/);
  assert.deepEqual(buttonsIn(mine), ['그 창으로 이동']);
  assert.match(mine, /data-session="s-쿠폰 창"/);
  assert.doesNotMatch(mine, /<textarea/);

  const two = mineOf({ turns, tracks: [makeTrack('coupon', { windows: [makeWindow('쿠폰 창'), makeWindow('시험 창', { can: 'dialog' }), makeWindow('검색 창', { can: 'unknown' })] })] });
  assert.deepEqual([...two.matchAll(/data-session="([^"]*)"[^>]*>.*?data-act="focus"/g)].map((m) => m[1]), ['s-쿠폰 창', 's-시험 창']); // 이동할 창마다 따로 둔다
  assert.match(two, /쿠폰 창.*시험 창/s);
  const none = mineOf({ turns, tracks: [makeTrack('coupon', { windows: [] })] });
  assert.deepEqual(buttonsIn(none), []);
  assert.match(none, /내용이 길어 보드에서 답할 수 없습니다/);
});

test('글이 없는 줄(「병합 승인」)은 작업 이름과 종류로 무엇인지 보이고, 답할 수 있다', () => {
  const mine = mineOf({ turns: [makeTurn({ what: '병합 승인', text: null })] });
  assert.match(mine, /<b>coupon 이름<\/b>.*<span class="ask">병합 승인<\/span>/s);
  assert.doesNotMatch(mine, /null/);
  assert.deepEqual(buttonsIn(mine), ['답하기', '보내기', '닫기']);
  assert.match(mine, /aria-label="답하기: coupon 이름 병합 승인"/);
});

test('줄에 답하는 칸은 화면을 그릴 때의 「답 보낸 때」를 지닌다. 그 뒤에 다른 답이 나갔는지 서버가 안다', () => {
  const sentAt = at(10, 13, 5).toISOString();
  const seen = (more) => /data-turn="coupon\/q3"[^>]* data-seen="([^"]*)"/.exec(mineOf({ turns: [makeTurn(more)] }))[1];
  assert.deepEqual([seen({ sentAt }), seen({ sentAt: null }), seen({ sentAt, sentUnsure: true })], [sentAt, '', sentAt]);
});

test('같은 작업의 「승인 필요」 두 줄은 key 로 가른다. 칸도, 답을 보낸 때도 섞이지 않는다', () => {
  const turns = ['T1', 'T2'].map((id) => makeTurn({ key: `coupon/${id}`, what: '승인 필요', text: '쿠폰 표 지우기', sentAt: id === 'T1' ? at(10, 13, 5).toISOString() : null }));
  const rows = mineOf({ turns }).split('<li ').slice(1);
  assert.deepEqual(rows.map((row) => /data-pad="[^"]*"[^>]* data-turn="([^"]*)"/.exec(row)[1]), ['coupon/T1', 'coupon/T2']);
  assert.equal(new Set(rows.map((row) => /data-pad="([^"]*)"/.exec(row)[1])).size, 2);
  assert.deepEqual(rows.map((row) => row.includes('답 보냄')), [true, false]);
});

test('「내 차례」와 상관없이 창에 보내는 칸에는 줄의 key 가 없다', () => {
  assert.match(windowOf({ can: 'idle' }).pads, /data-pad="[^"]*"[^>]* data-turn=""/);
});

test('줄의 key 를 모르면 답하는 칸 대신 까닭을 적는다', () => {
  const mine = mineOf({ turns: [makeTurn({ key: undefined })] });
  assert.deepEqual(buttonsIn(mine), []);
  assert.match(mine, /어느 줄인지 알 수 없/);
});

test('「창이 답을 기다림」 줄에서는 글을 보낼 수 없다. 까닭과 「그 창으로 이동」만 있다', () => {
  const mine = mineOf({ turns: [makeTurn({ what: '창이 답을 기다림', sessionId: 's-쿠폰 창' })] });
  assert.deepEqual(buttonsIn(mine), ['그 창으로 이동']);
  assert.match(mine, /data-session="s-쿠폰 창"/);
  assert.match(mine, /여기서는 답을 보낼 수 없습니다/);
  assert.doesNotMatch(mine, /<textarea/);
});

test('받는 창이 둘 이상이면 고르게 하고, 먼저 고르지 않는다. 글을 받을 수 없는 창은 고를 수 없다', () => {
  const windows = [makeWindow('쿠폰 창'), makeWindow('시험 창', { can: 'busy' }), makeWindow('검색 창', { can: 'dialog' })];
  const mine = mineOf({ tracks: [makeTrack('coupon', { windows })] });
  const radios = [...mine.matchAll(/<input type="radio"[^>]*>/g)].map((m) => m[0]);
  assert.deepEqual(radios.map((r) => / disabled/.test(r)), [false, false, true]);
  assert.ok(radios.every((r) => !/ checked/.test(r)));
  assert.match(mine, /시험 창.*지금 하는 일 다음에 읽습니다/s);
});

test('받는 창이 하나인데 글을 받을 수 없으면 칸 대신 까닭을 적는다', () => {
  const mine = (can) => mineOf({ tracks: [makeTrack('coupon', { windows: [makeWindow('쿠폰 창', { can })] })] });
  assert.deepEqual(buttonsIn(mine('dialog')), ['그 창으로 이동']);
  assert.match(mine('dialog'), /쿠폰 창.*승인이나 선택 창이 떠 있/s);
  assert.deepEqual(buttonsIn(mine('unknown')), []);
  assert.match(mine('unknown'), /상태를 알 수 없/);
});

test('작업에 열린 창이 없으면 메인 창으로 보낸다고 적는다. 메인 창도 모르면 버튼 대신 까닭을 적는다', () => {
  const tracks = [makeTrack('coupon', { windows: [] })];
  assert.match(mineOf({ tracks, main: { sessionId: 's-main', name: '관제' } }), /열린 창이 없어 메인 창으로 보냅니다.*받는 창: <b>관제<\/b>/s);
  const none = mineOf({ tracks });
  assert.deepEqual(buttonsIn(none), []);
  assert.match(none, /메인 창이 없습니다/);
});

test('보낸 답은 때와 함께 보이고, 줄과 「답하기」는 남는다', () => {
  assert.equal(sentText(at(10, 14, 55).toISOString(), NOW), '답 보냄 14:55 · 창이 기록하면 사라집니다');
  assert.equal(sentText(null, NOW), '');
  const turns = [makeTurn({ sentAt: at(10, 13, 5).toISOString() })];
  assert.match(mineOf({ turns }), /쿠폰을 몇 장까지 쓸까요\?.*>답하기<.*답 보냄 13:05/s);
  assert.match(mineOf({ turns }, undefined), /답 보냄 13:05/); // 파일로 연 화면에도 보인다
});

test('보냈는지 모르는 답을 「답 보냄」이라고 하지 않는다', () => {
  const sentAt = at(10, 13, 5).toISOString();
  assert.equal(sentText(sentAt, NOW, true), '13:05 에 보냈는지 알 수 없습니다. 창을 확인해 주세요');
  for (const options of [LIVE, undefined]) {
    const mine = mineOf({ turns: [makeTurn({ sentAt, sentUnsure: true })] }, options);
    assert.match(mine, /13:05 에 보냈는지 알 수 없습니다/);
    assert.doesNotMatch(mine, /답 보냄/);
  }
});

test('창마다 주 버튼은 하나다. 나머지는 접는다', () => {
  const paused = { how: 'soft', at: at(10, 13, 5).toISOString(), settled: true };
  assert.deepEqual(buttonsIn(windowOf({ can: 'busy' }).cell), ['멈춤']);
  assert.deepEqual(buttonsIn(windowOf({ can: 'idle' }).cell), ['글 보내기']);
  assert.deepEqual(buttonsIn(windowOf({ can: 'idle', paused }).cell), ['다시 시작']);
  assert.deepEqual(buttonsIn(windowOf({ can: 'dialog' }).cell), ['그 창으로 이동']);
  assert.deepEqual(buttonsIn(windowOf({ can: 'unknown' }).cell), []);
  assert.match(windowOf({ can: 'unknown' }).cell, /상태를 알 수 없/);
  for (const more of [{ can: 'busy' }, { can: 'idle', paused }]) assert.match(windowOf(more).cell.split('<details class="etc"')[1], />글 보내기<.*>그 창으로 이동</s);
  assert.match(windowOf({ can: 'busy' }).pads, /지금 하는 일 다음에 읽습니다/);
});

test('「멈춤」은 두 가지를 고르게 한다. 하던 단계까지 마치는 쪽을 권한다', () => {
  const { pads } = windowOf({ can: 'busy' });
  assert.match(pads, /data-act="pause"[^>]*>하던 단계까지 마치고 멈추기<.*권함.*data-act="stop"[^>]*>바로 멈추기<.*돌던 명령이 끊길 수 있습니다/s);
  assert.doesNotMatch(windowOf({ can: 'idle' }).pads, /data-act="(?:pause|stop)"/);
});

test('멈춘 창에는 멈춘 때와, 다시 움직일 수 있다는 말이 보인다. 아직 멈추지 않았으면 「멈추는 중」이다', () => {
  const pausedAt = at(10, 13, 5).toISOString();
  const settled = windowOf({ state: 'busy', can: 'idle', paused: { how: 'hard', at: pausedAt, settled: true } }).cell;
  assert.match(settled, /멈춤.*13:05.*뒤에서 돌던 명령이 끝나면 다시 움직일 수 있습니다/s);
  assert.doesNotMatch(settled, /작업 중|멈추는 중/);
  const waiting = windowOf({ state: 'busy', can: 'busy', paused: { how: 'soft', at: pausedAt, settled: false } });
  assert.match(waiting.cell, /멈추는 중/);
  assert.deepEqual(buttonsIn(waiting.cell), ['멈춤']); // 일하는 창은 「다시 시작」을 거절한다. 바로 멈추는 길은 남긴다
});

test('작업에 속하지 않는 창에도 버튼이 있다', () => {
  const html = renderBoard(makeBoard({ looseWindows: [makeWindow('정리 창', { folder: 'shop' })] }), LIVE);
  assert.match(html.split('<ul class="loose">')[1], /정리 창.*data-session="s-정리 창".*>글 보내기</s);
});

// ---- 표의 두 묶음 ----

/** 표의 묶음 하나 -> { head: 머리 줄, body: 그 아래의 줄들 }. */
function groupOf(more, name, options = LIVE) {
  const group = renderBoard(makeBoard(more), options).split(`<tbody data-group="${name}">`)[1].split('</tbody>')[0];
  const cut = group.indexOf('</tr>');
  return { head: group.slice(0, cut), body: group.slice(cut) };
}
const MAIN = { sessionId: 's-관제', name: '관제' };
const cellOf = (html, id) => rowOf(html, id).split('<td class="win">')[1].split('</td>')[0];

test('표는 메인 창이 맡은 일과 작업 창이 맡은 일로 나뉜다. 메인 창의 이름 · 상태 · 버튼은 머리 줄에 한 번만 있다', () => {
  const board = {
    tracks: [makeTrack('cart', { windows: [makeWindow('장바구니 창')] }), makeTrack('memo', { kind: '단발' }), makeTrack('coupon', { kind: '기획' }), makeTrack('ask', { kind: '협의' })],
    looseWindows: [makeWindow('관제', { state: 'busy', can: 'busy', folder: 'shop' }), makeWindow('정리 창', { folder: 'shop' })], main: MAIN,
  };
  const main = groupOf(board, 'main');
  const work = groupOf(board, 'work');
  const ids = (html) => [...html.matchAll(/<tr data-track="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual([ids(main.body), ids(work.body)], [['memo', 'ask'], ['cart', 'coupon']]); // 묶음 안의 차례는 받은 그대로다
  assert.match(main.head, /메인 창이 맡은 일.*작업 중.*관제/s);
  assert.deepEqual(buttonsIn(main.head), ['멈춤']);
  assert.match(work.head, /작업 창이 맡은 일/);
  assert.doesNotMatch(main.head + work.head, /맡은 일이 없습니다/);
  const html = renderBoard(makeBoard(board), LIVE);
  assert.ok(html.indexOf('<tbody data-group="main">') < html.indexOf('<tbody data-group="work">'));
  assert.equal(cellOf(html, 'memo'), '메인 창');
  assert.match(cellOf(html, 'coupon'), /창 없음/);
  const loose = html.split('<ul class="loose">')[1].split('</ul>')[0];
  assert.match(loose, /정리 창/);
  assert.doesNotMatch(loose, /관제/);
  assert.equal(html.match(/data-pad="stop:s-관제"/g).length, 1);
});

test('메인 창밖에 없으면 「어느 작업에도 속하지 않는 창」은 나오지 않는다. 맡은 일이 없으면 머리 줄만 보인다', () => {
  const board = { tracks: [makeTrack('coupon')], looseWindows: [makeWindow('관제', { folder: 'shop' })], main: MAIN };
  assert.doesNotMatch(renderBoard(makeBoard(board), LIVE), /어느 작업에도 속하지 않는 창/);
  const main = groupOf(board, 'main');
  assert.match(main.head, /쉬는 중.*관제.*맡은 일이 없습니다/s);
  assert.doesNotMatch(main.body, /<tr data-track/);
  assert.match(groupOf({ ...board, tracks: [makeTrack('memo', { kind: '단발' })] }, 'work').head, /맡은 일이 없습니다/);
  assert.match(groupOf({ ...board, tracks: [] }, 'main').head, /관제.*맡은 일이 없습니다/s); // 작업이 하나도 없어도 메인 창은 보인다
  assert.doesNotMatch(groupOf({ ...board, unread: { windows: false, records: true } }, 'main').head, /맡은 일이 없습니다/); // 못 읽은 것이 있다
});

test('메인 창이 없는 것과 창을 읽지 못한 것을 구별한다', () => {
  const none = { tracks: [makeTrack('memo', { kind: '단발' })], main: null };
  assert.match(groupOf(none, 'main').head, /메인 창이 없습니다\. 메인 창에서 \/session-kit:board 를 부르면 이어집니다/);
  assert.match(cellOf(renderBoard(makeBoard(none), LIVE), 'memo'), /창 없음/);
  const unread = { tracks: [makeTrack('memo', { kind: '단발', windows: null })], main: null, unread: { windows: true, records: false } };
  assert.match(groupOf(unread, 'main').head, /알 수 없음/);
  assert.doesNotMatch(groupOf(unread, 'main').head, /메인 창이 없습니다/);
  assert.match(cellOf(renderBoard(makeBoard(unread), LIVE), 'memo'), /알 수 없음/);
});

test('메인 창이 작업의 폴더에 있으면 버튼은 그 작업의 줄에 두고, 머리 줄은 어디에 있는지 알린다', () => {
  const board = { tracks: [makeTrack('coupon', { windows: [makeWindow('관제', { state: 'busy', can: 'busy' })] })], main: MAIN };
  const { head } = groupOf(board, 'main');
  assert.match(head, /작업 중.*관제.*버튼은 「coupon 이름」 줄에 있습니다/s);
  assert.deepEqual(buttonsIn(head), []);
  const html = renderBoard(makeBoard(board), LIVE);
  assert.deepEqual(buttonsIn(cellOf(html, 'coupon')), ['멈춤']);
  assert.equal(html.match(/data-pad="stop:s-관제"/g).length, 1); // 같은 칸이 둘이면 여는 버튼과 짝이 어긋난다
  assert.doesNotMatch(groupOf(board, 'main', {}).head, /버튼은/); // 버튼이 없는 화면이다
});

test('협의 · 단발이어도 자기 창이 있으면 작업 창이 맡은 일이다', () => {
  const board = { tracks: [makeTrack('ask', { kind: '협의', windows: [makeWindow('협의 창')] })], looseWindows: [makeWindow('관제', { folder: 'shop' })], main: MAIN };
  assert.match(groupOf(board, 'work').body, /<tr data-track="ask">.*협의 창/s);
  assert.doesNotMatch(groupOf(board, 'main').body, /data-track="ask"/);
});

test('메인 창이 자료의 창 목록에 없으면 상태를 모른다고 하고 버튼을 두지 않는다', () => {
  const { head } = groupOf({ main: MAIN }, 'main');
  assert.match(head, /알 수 없음.*관제/s);
  assert.deepEqual(buttonsIn(head), []);
});

test('새로 오는 칸이 없는 자료도 버튼 화면에서 깨지지 않는다', () => {
  const html = renderBoard(makeBoard({
    tracks: [makeTrack('coupon', { windows: [{ name: '쿠폰 창', state: 'busy' }] }), makeTrack('cart', { windows: null })],
    turns: [{ trackId: 'coupon', what: '질문 Q1', text: '몇 장?', since: null, where: null }, { trackId: null, what: '창이 답을 기다림', text: '답', since: null, where: null }],
    looseWindows: [{ name: '정리 창', folder: 'shop', state: 'idle' }],
  }), LIVE);
  assert.doesNotMatch(html.split('<main>')[1].split('</main>')[0], /undefined|NaN|null|data-act="send"/);
});

test('pickText: 고른 글로 채우고, 사용자가 쓴 글은 지우지 않는다', () => {
  const fills = ['A: 한 장', 'B: 세 장'];
  assert.equal(pickText('', fills, 'A: 한 장'), 'A: 한 장');
  assert.equal(pickText('A: 한 장', fills, 'B: 세 장'), 'B: 세 장');
  assert.equal(pickText('A: 한 장. 다만 금요일까지', fills, 'B: 세 장'), 'B: 세 장. 다만 금요일까지');
  assert.equal(pickText('금요일까지만요', fills, 'B: 세 장'), 'B: 세 장\n금요일까지만요');
  assert.equal(pickText('B: 세 장', fills, 'B: 세 장'), 'B: 세 장');
});

test('쓰는 동안에는 새로 읽지 않고, 그렇다고 말한다. 보드가 꺼진 것은 따로 말한다', () => {
  const state = (more) => headState({ generatedAt: NOW.toISOString(), intervalSec: 60, now: NOW.getTime() + 600000, ...more });
  assert.deepEqual(state({ writing: true }), { text: '쓰는 동안 갱신을 멈췄습니다. 마지막 갱신 13:40. 보내거나 칸을 닫으면 다시 갱신합니다.', stale: false });
  assert.deepEqual(state({ down: true, writing: true }), { text: '보드가 멈췄습니다. 마지막 갱신 13:40. 메인 세션에서 보드를 다시 띄워 주세요.', stale: true });
  assert.equal(isDue({ loadedAt: 0, now: 60000, intervalSec: 60, hidden: false, selecting: false, writing: true }), false);
});
