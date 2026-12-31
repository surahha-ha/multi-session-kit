import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRecord, countOpenChecks, myTurn, openIssues, openQuestions, parseDecisions, parseIssues, parseRequirements, recordLine, turnLines } from './my-turn.mjs';

// 기대값은 docs/design-v2.md 「2. 결정 기록」 「5. 내 차례」 「6. 요구 대조」와 docs/design-v3.md 「2. 이슈 기록」에서 쓴다.

const TODAY = '2026-01-10';

// ---- 결정 기록 ----

const HEAD = ['# cart 결정 기록', '', '> `decide.mjs` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.', ''];
const LINES = [
  '- Q1 · 2026-01-02 14:03 — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
  '- Q2 · 2026-01-02 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다',
  '- D2 · 2026-01-02 15:00 — 쿠폰 칸은 결제 화면에 둔다',
  '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 장바구니로 옮길까?',
  '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
];
const record = (lines, eol = '\n') => [...HEAD, ...lines, ''].join(eol);

test('parseDecisions: 질문과 결정, 상대 · 답 · 대체를 읽는다. CRLF 와 BOM 이 있어도 같다', () => {
  for (const text of [record(LINES), record(LINES, '\r\n'), `\uFEFF${record(LINES)}`]) {
    const log = parseDecisions(text);
    assert.deepEqual([...log.keys()], ['Q1', 'Q2', 'D1', 'D2', 'Q3', 'D3']);
    assert.deepEqual({ ...log.get('Q2') }, { id: 'Q2', at: '2026-01-02 14:04', to: '결제팀', text: '환불 응답에 주문 번호를 넣어 주나?' });
    assert.deepEqual({ ...log.get('D3') }, { id: 'D3', at: '2026-01-03 09:10', answers: 'Q3', replaces: 'D2', text: '쿠폰 칸은 장바구니에 둔다' });
    assert.deepEqual([log.get('Q1').answeredBy, log.get('D2').replacedBy], ['D1', 'D3']);
    assert.deepEqual(openQuestions(log).map((q) => q.id), ['Q2']);
  }
});

test('recordLine: 읽은 기록을 다시 쓰면 같은 줄이다. 본문에 — 와 · 가 있어도 된다', () => {
  const odd = ['- Q4 · 2026-01-04 09:00 — 가 · 상대 나 — 다', '- D4 · 2026-01-04 09:01 · Q4 의 답 — 더 묻지 않는다 — 요구가 빠졌다'];
  const all = [...LINES, ...odd];
  assert.deepEqual([...parseDecisions(record(all)).values()].map(recordLine), all);
  assert.equal(parseDecisions(record(all)).get('Q4').to, undefined);
});

test('parseDecisions: 읽지 못하는 줄이 있으면 줄 번호와 까닭을 든 오류', () => {
  const cases = [
    ['꼴이 다르다', '- Q9 2026-01-04 — 가운뎃점이 없다', /결정 기록의 꼴이 아니다/],
    ['본문이 없다', '- Q9 · 2026-01-04 09:00 — ', /꼴이 아니다/],
    ['없는 날짜다', '- Q9 · 2026-13-04 09:00 — x', /꼴이 아니다/],
    ['질문에 대체가 있다', '- Q9 · 2026-01-04 09:00 · D2 대체 — x', /꼴이 아니다/],
    ['결정에 상대가 있다', '- D9 · 2026-01-04 09:00 · 상대 결제팀 — x', /꼴이 아니다/],
    ['들여 써서 기록으로 보이지 않는다', '  - Q9 · 2026-01-04 09:00 — x', /꼴이 아니다/],
    ['번호가 겹친다', '- Q1 · 2026-01-04 09:00 — x', /번호가 겹친다: Q1/],
    ['없는 질문의 답이다', '- D9 · 2026-01-04 09:00 · Q8 의 답 — x', /없는 번호다: Q8/],
    ['없는 결정을 대체한다', '- D9 · 2026-01-04 09:00 · D8 대체 — x', /없는 번호다: D8/],
    ['이미 답한 질문이다', '- D9 · 2026-01-04 09:00 · Q1 의 답 — x', /이미 답한 질문이다: Q1 \(답 D1\)/],
    ['이미 대체된 결정이다', '- D9 · 2026-01-04 09:00 · D2 대체 — x', /이미 대체된 결정이다: D2.*D3/],
  ];
  for (const [name, line, why] of cases) {
    assert.throws(() => parseDecisions(record([...LINES, line, '- Q10 · 2026-01-05 09:00 — 뒤의 줄'])), (err) => {
      assert.equal(err.line, 11, name); // 머리 4줄 + 기록 6줄 다음
      assert.match(err.message, /^11번째 줄: /, name);
      assert.match(err.message, why, name);
      return true;
    });
  }
});

test('parseDecisions: 줄바꿈으로 끝나지 않으면(쓰다가 멈춘 흔적) 오류, 빈 파일도 오류', () => {
  assert.throws(() => parseDecisions(record(LINES).trimEnd()), (err) => err.line === 10 && /줄바꿈으로 끝나지 않는다/.test(err.message));
  assert.throws(() => parseDecisions(''), (err) => err.line === 1);
});

test('addRecord: 여러 번 대체됐으면 마지막의 유효한 번호를 알린다. 거절하면 log 를 바꾸지 않는다', () => {
  const log = parseDecisions(record([...LINES, '- D4 · 2026-01-04 09:00 · D3 대체 — 쿠폰 칸을 없앤다']));
  assert.throws(() => addRecord(log, { id: 'D5', answers: 'Q2', replaces: 'D2' }), /D2\. 지금 유효한 번호는 D4 다/);
  assert.equal(log.has('D5'), false);
  assert.deepEqual(openQuestions(log).map((q) => q.id), ['Q2']);
});

// ---- 이슈 ----

const ISSUES = [
  '> I1 · 2026-01-04 09:00 — 쿠폰이 두 번 빠진다 — 결제를 다시 누르면 난다 — 한 번만 봤다',
  '> I2 · 2026-01-04 09:10 — 장바구니가 느리다',
  '> I1 · 2026-01-04 10:00 · 검토 — 주문 창이 다시 해 보는 중이다',
  '> I3 · 2026-01-04 10:10 — 환불 규칙을 정하지 않았다',
  '> I1 · 2026-01-04 11:00 · 검토 — 주문 창이 고치는 중이다',
  '> I2 · 2026-01-05 09:00 · 해결 — a1b2c3d — 색인을 넣었다',
];

test('parseIssues: 제목과 자세한 말을 가르고, 마지막 검토와 해결을 읽는다. CRLF 여도 같다', () => {
  for (const eol of ['\n', '\r\n']) {
    const issues = parseIssues(record([...LINES, ...ISSUES], eol));
    assert.deepEqual([...issues.values()], [
      { id: 'I1', at: '2026-01-04 09:00', title: '쿠폰이 두 번 빠진다', detail: '결제를 다시 누르면 난다 — 한 번만 봤다', review: { at: '2026-01-04 11:00', text: '주문 창이 고치는 중이다' }, resolved: null },
      { id: 'I2', at: '2026-01-04 09:10', title: '장바구니가 느리다', detail: '', review: null, resolved: { at: '2026-01-05 09:00', text: 'a1b2c3d — 색인을 넣었다' } },
      { id: 'I3', at: '2026-01-04 10:10', title: '환불 규칙을 정하지 않았다', detail: '', review: null, resolved: null },
    ]);
    assert.deepEqual(openIssues(issues).map((issue) => issue.id), ['I1', 'I3']);
  }
  assert.equal(parseIssues(record(LINES)).size, 0); // 머리의 인용 줄은 이슈가 아니다
});

test('이슈 줄이 있어도, 깨졌어도 parseDecisions 의 결과는 같다', () => {
  const without = parseDecisions(record(LINES));
  assert.deepEqual(parseDecisions(record([...LINES, ...ISSUES])), without);
  assert.deepEqual(parseDecisions(record([...LINES, '> I1 깨진 줄'])), without);
});

test('recordLine: 이슈는 인용으로 적고, 읽은 것과 같은 줄이 된다', () => {
  assert.equal(recordLine({ id: 'I2', at: '2026-01-04 09:10', text: '장바구니가 느리다' }), ISSUES[1]);
  assert.equal(recordLine({ id: 'I1', at: '2026-01-04 10:00', step: '검토', text: '주문 창이 다시 해 보는 중이다' }), ISSUES[2]);
  assert.equal(recordLine({ id: 'I2', at: '2026-01-05 09:00', step: '해결', text: 'a1b2c3d — 색인을 넣었다' }), ISSUES[5]);
});

test('parseIssues: `> I<숫자>` 로 시작하는데 읽지 못하는 줄이 있으면 줄 번호와 까닭을 든 오류', () => {
  const cases = [
    ['가운뎃점이 없다', '> I9 2026-01-04 09:00 — x', /이슈 기록의 꼴이 아니다/],
    ['본문이 없다', '> I9 · 2026-01-04 09:00 — ', /꼴이 아니다/],
    ['시각이 없다', '> I9 · 2026-01-04 — x', /꼴이 아니다/],
    ['모르는 단계다', '> I1 · 2026-01-04 09:00 · 보류 — x', /꼴이 아니다/],
    ['번호가 겹친다', '> I1 · 2026-01-04 09:00 — x', /번호가 겹친다: I1/],
    ['없는 이슈의 검토다', '> I9 · 2026-01-04 09:00 · 검토 — x', /없는 번호다: I9/],
    ['해결한 이슈를 다시 해결한다', '> I2 · 2026-01-06 09:00 · 해결 — D3', /이미 해결한 이슈다: I2/],
    ['해결한 이슈를 다시 검토한다', '> I2 · 2026-01-06 09:00 · 검토 — x', /이미 해결한 이슈다: I2/],
  ];
  for (const [name, line, why] of cases) {
    assert.throws(() => parseIssues(record([...ISSUES, line, '> I10 · 2026-01-07 09:00 — 뒤의 줄'])), (err) => {
      assert.equal(err.line, 11, name); // 머리 4줄 + 이슈 6줄 다음
      assert.match(err.message, /^11번째 줄: /, name);
      assert.match(err.message, why, name);
      return true;
    });
  }
});

// ---- 요구 표 ----

const goals = (...rows) => ['## 완료 기준', '', '> 요청 원문: "x"', '', ...rows, '', '## 태스크', '', '| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |', '| R9 | 다른 절 | 사용자 | |', ''].join('\n');
const HEADER = ['| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |'];

test('parseRequirements: 사용자가 확인하는 요구와 빈 결과를 가린다', () => {
  const rows = parseRequirements(goals(...HEADER,
    '| R1 | 할인 금액이 보인다 | `사용자` | |',
    '| R2 | a \\| b 를 고른다 | 사용자가 화면에서 본다 | 확인함 2026-01-03 |',
    '| R3 | 린트 | `npm run lint` | <근거와 결과. 끝나기 전에는 비운다> |',
    '| R4 | 옛 화면 | 사용자 | 뺌 — 사용자 2026-01-03, 필요 없다 |',
    '| R5 | 문구 | 담당자와 사용자 | - |'));
  assert.deepEqual(rows, [
    { id: 'R1', text: '할인 금액이 보인다', byUser: true, blank: true },
    { id: 'R2', text: 'a | b 를 고른다', byUser: true, blank: false },
    { id: 'R3', text: '린트', byUser: false, blank: true },
    { id: 'R4', text: '옛 화면', byUser: true, blank: false },
    { id: 'R5', text: '문구', byUser: false, blank: true },
  ]);
});

test('parseRequirements: 칸의 자리는 머리글로 찾는다', () => {
  const [row] = parseRequirements(goals('| 결과 | R | 메모 | 확인 방법 | 요구 |', '| - | - | - | - | - |', '| | R1 | 메모 | 사용자 | 보인다 |'));
  assert.deepEqual(row, { id: 'R1', text: '보인다', byUser: true, blank: true });
});

test('parseRequirements: 표가 없으면 null, 칸 수가 다르거나 머리글이 다르면 ?', () => {
  assert.equal(parseRequirements(goals('- [ ] 린트 오류 0')), null);
  assert.equal(parseRequirements('# x\n'), null);
  assert.equal(parseRequirements(goals(...HEADER, '| R1 | 보인다 | 사용자 | |', '| R2 | a | b 를 고른다 | 사용자 | |')), '?');
  assert.equal(parseRequirements(goals('| R | 요구 | 확인방법 | 결과 |', '| - | - | - | - |', '| R1 | 보인다 | 사용자 | |')), '?');
});

test('parseRequirements: 확인하지 못한 결과도 빈 것이다. 구분 줄만 있는 표는 ?', () => {
  const blank = (result) => parseRequirements(goals(...HEADER, `| R1 | 보인다 | 사용자 | ${result} |`))[0].blank;
  for (const result of ['', '-', '—', '<결과>', '미확인', '미확인 — 결제 서버가 꺼져 있다']) assert.equal(blank(result), true, result);
  for (const result of ['확인함', '— 확인함', '0건', '시험 3건 통과(1건 미확인)']) assert.equal(blank(result), false, result);
  assert.equal(parseRequirements(goals('| - | - |')), '?');
});

test('코드 블록에 적은 예시는 요구도 체크 칸도 절의 끝도 아니다', () => {
  const example = ['```', ...goals(...HEADER, '| R9 | 예시 | 사용자 | |', '- [ ] 예시').split('\n'), '```', ''].join('\n');
  assert.deepEqual(parseRequirements(example + goals(...HEADER, '| R1 | 보인다 | 사용자 | 확인함 |')).map((r) => r.id), ['R1']);
  assert.equal(parseRequirements(goals('~~~', '## 다른 제목', '~~~', ...HEADER, '| R1 | 보인다 | 사용자 | |')).length, 1);
  assert.equal(countOpenChecks(example + goals('```', '- [ ] 예시', '```', '- [ ] 화면')), 1);
  assert.equal(countOpenChecks(goals('```', '- [ ] 예시', '```', '- [ ] 화면')), 1);
});

test('countOpenChecks: 「완료 기준」 절의 빈 체크 칸만 센다', () => {
  assert.equal(countOpenChecks(goals('- [x] 린트', '  - [ ] 화면 확인', '* [ ] 문구')), 2);
  assert.equal(countOpenChecks(goals('- [x] 린트')), 0);
  assert.equal(countOpenChecks('## 완료 기준\n\n- [x] 린트\n\n## 막힘\n\n- [ ] 다른 절\n'), 0);
});

// ---- 내 차례 ----

const HASH = 'a'.repeat(40);
const counts = (done, total, decide = 0) => ({ done, doing: total - done, blocked: 0, waiting: 0, decide, total });
/** 진행 파일 항목 하나. 기본은 feat/<이름> 의 것이고, 태스크가 모두 완료이고, 요구 표가 채워졌다. */
const plan = (name, over = {}) => ({
  name, file: `${name}.progress.md`, meta: { branch: `feat/${name}` }, counts: counts(2, 2), requirements: [], openChecks: 0, ...over,
});
const wt = (name, over = {}) => ({ branch: `feat/${name}`, head: HASH, date: '2026-01-08', progress: [plan(name)], state: '푸시됨', ...over });
const row = (suffix, sides, over = {}) => ({ suffix, sides, track: { kind: '코드', due: null, party: null }, unread: false, ...over });
const solo = (name, track, over = {}) => ({ ...plan(name, over), track: { kind: '협의', due: null, party: null, ...track } });
const log = (name, ...lines) => ({ name, log: parseDecisions(record(lines)) });
const lookAt = (data, today = TODAY) => myTurn({ rows: [], solos: [], decisions: [], lost: false, ...data }, { today, stateOf: (side) => side.state });
const show = (data, options = {}) => turnLines(lookAt(data), { failed: false, ...options });
const need = (id, over = {}) => ({ id, text: `요구 ${id}`, byUser: false, blank: false, ...over });

test('출력: 할 일 · 상대 답 대기 · 못 읽음의 꼴, 기다린 날이 오래된 것부터, 날이 없는 것은 뒤', () => {
  const lines = show({
    rows: [
      row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 2) })] }) }),
      row('checkout', { web: wt('checkout', { date: '2026-01-09', progress: [plan('checkout', { requirements: [need('R1'), need('R2', { byUser: true, blank: true, text: '결제 화면에 할인 금액이 보인다' })] })] }) }),
      row('old-way', { web: wt('old-way', { progress: [plan('old-way', { counts: counts(1, 4, 2) })] }) }),
      row('refund', { web: wt('refund', { date: '2026-01-10' }) }),
      row('search', { web: wt('search', { progress: [plan('search', { counts: null })] }) }),
      row('tax', { web: wt('tax', { progress: [plan('tax', { counts: counts(1, 2), requirements: '?' })] }) }),
    ],
    solos: [solo('partner-spec', { due: '2026-01-07', party: '결제팀' }, { counts: counts(1, 2) })],
    decisions: [
      log('cart', '- Q1 · 2026-01-04 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?', '- Q2 · 2026-01-05 23:59 — 쿠폰 칸을 어디에 두나?'),
      { name: 'stock', error: Object.assign(new Error('x'), { line: 7 }) },
      { name: 'memo', error: new Error('EACCES') },
    ],
  });
  assert.deepEqual(lines, [
    '내 차례 5건',
    '  cart · 질문 Q2 · 5일 전: 쿠폰 칸을 어디에 두나?',
    '  partner-spec · 기한 지난 협의 · 3일 지남: 상대 결제팀',
    '  checkout · 눈 확인 R2 · 1일 전: 결제 화면에 할인 금액이 보인다',
    '  refund · 병합 승인 · 오늘',
    '  old-way · 결정 대기 2건: 진행 파일 old-way.progress.md',
    '상대 답 대기 1건',
    '  cart · Q1 → 결제팀 · 6일 전: 환불 응답에 주문 번호를 넣어 주나?',
    '못 읽음: stock (트랙 없음) (결정 기록 7번째 줄), memo (트랙 없음) (결정 기록), search (진행 파일 search.progress.md 의 태스크 표), tax (진행 파일 tax.progress.md 의 요구 표)',
  ]);
});

test('출력: 0건이면 「내 차례 없음」, 못 읽은 것이나 실패한 레포가 있으면 그렇게 적는다', () => {
  assert.deepEqual(show({}), ['내 차례 없음']);
  assert.deepEqual(show({}, { failed: true }), ['내 차례 없음 (못 읽은 것 있음)']);
  const bad = { solos: [solo('memo', { kind: '단발' }, { counts: null })] };
  assert.deepEqual(show(bad), ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: memo (진행 파일 memo.progress.md 의 태스크 표)']);
});

test('출력: max 를 넘으면 앞의 것만 보이고 남은 건수를 적는다. 건수는 전체다', () => {
  const asks = (n) => ({ solos: [solo('memo', {}, { counts: counts(0, 1) })], decisions: [log('memo', ...Array.from({ length: n }, (_, i) => `- Q${i + 1} · 2026-01-10 09:00 — 질문 ${i + 1}`))] });
  assert.equal(show(asks(7), { max: 7 }).length, 8);
  const lines = show(asks(9), { max: 7 });
  assert.equal(lines[0], '내 차례 9건');
  assert.deepEqual(lines.slice(7), ['  memo · 질문 Q7 · 오늘: 질문 7', '  … 외 2건']);
  assert.equal(show(asks(8), { max: 7 }).at(-1), '  … 외 1건');
});

const whats = (data, today) => lookAt(data, today).turns.map((t) => `${t.name} ${t.what}`);

test('질문: 트랙이 없는 결정 기록도 보이고 표시를 붙인다. 읽지 못한 트랙이 있으면 없다고 하지 않는다', () => {
  const decisions = [log('gone', '- Q1 · 2026-01-02 09:00 — a', '- Q2 · 2026-01-02 09:00 · 상대 결제팀 — b')];
  const found = lookAt({ decisions });
  assert.deepEqual([found.turns[0].name, found.waits[0].name], ['gone (트랙 없음)', 'gone (트랙 없음)']);
  assert.equal(lookAt({ decisions, lost: true }).turns[0].name, 'gone');
  assert.equal(lookAt({ decisions, solos: [solo('gone')] }).turns[0].name, 'gone');
});

test('자기 진행 파일만 본다: 다른 브랜치의 진행 파일과 원본 폴더의 진행 파일은 뜨지 않는다', () => {
  const others = [
    plan('old', { counts: counts(1, 2, 1) }),
    plan('older', { requirements: [need('R1', { byUser: true, blank: true })] }),
    plan('oldest', { counts: null }),
  ];
  const doing = plan('cart', { counts: counts(1, 2) });
  const found = lookAt({ rows: [row('cart', { web: wt('cart', { progress: [doing, ...others] }) }), row('', { web: wt('', { branch: 'feat/old', progress: others }) })] });
  assert.deepEqual(found, { turns: [], waits: [], unread: [] });
});

test('결정 대기: 자기 진행 파일에 한 건이라도 있으면 뜬다', () => {
  const at = (decide) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 3, decide) })] }) })] });
  assert.deepEqual(at(1), ['cart 결정 대기 1건']);
  assert.deepEqual(at(0), []);
});

test('상대 답 대기도 물은 날이 오래된 것부터', () => {
  const decisions = [
    log('cart', '- Q1 · 2026-01-08 09:00 · 상대 결제팀 — a'),
    log('spec', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — b'),
  ];
  assert.deepEqual(lookAt({ decisions, lost: true }).waits.map((w) => w.name), ['spec', 'cart']);
});

test('자기 진행 파일이 여럿이면 모두 끝나야 한다', () => {
  const at = (...own) => whats({ rows: [row('cart', { web: wt('cart', { progress: own }), api: wt('cart', { progress: [] }) })] });
  const second = (over) => plan('second', { meta: { branch: 'feat/cart' }, ...over });
  assert.deepEqual(at(plan('cart'), second()), ['cart 병합 승인']);
  assert.deepEqual(at(plan('cart'), second({ counts: counts(1, 2) })), []);
  assert.deepEqual(at(plan('cart'), second({ requirements: [need('R1', { blank: true })] })), ['cart 마무리 필요']);
  // 어느 파일을 고칠지 안다
  const left = lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { requirements: null, openChecks: 2 }), second({ requirements: [need('R1', { blank: true })] })] }) })] }).turns;
  assert.deepEqual(left.map((t) => t.text), ['빈 항목 2개 (cart.progress.md)', '빈 결과 R1 (second.progress.md)']);
});

test('눈 확인: 태스크가 모두 완료일 때, 사용자가 확인하고 결과가 빈 R 마다 한 줄', () => {
  const requirements = [need('R1', { byUser: true, blank: true }), need('R2', { byUser: true }), need('R3', { blank: true }), need('R4', { byUser: true, blank: true })];
  const at = (over) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { requirements, ...over })] }) })] });
  assert.deepEqual(at({}), ['cart 눈 확인 R1', 'cart 눈 확인 R4', 'cart 마무리 필요']);
  assert.deepEqual(at({ counts: counts(1, 2) }), []);
  assert.deepEqual(at({ counts: counts(0, 0) }), []);
  assert.deepEqual(at({ counts: null }), []);
});

test('마무리 필요: 태스크가 모두 완료인데 사용자 확인이 아닌 빈 결과가 남았다. 병합된 트랙과 워크트리 없는 트랙에도 뜬다', () => {
  const at = (own, state = '푸시됨') => lookAt({ rows: [row('cart', { web: wt('cart', { state, progress: [plan('cart', own)] }) })] }).turns.map((t) => [t.what, t.since, t.text]);
  const requirements = [need('R1', { blank: true }), need('R2', { byUser: true, blank: true }), need('R3', { blank: true }), need('R4')];
  const left = ['마무리 필요', null, '빈 결과 R1, R3'];
  assert.deepEqual(at({ requirements }), [['눈 확인 R2', '2026-01-08', '요구 R2'], left]);
  assert.deepEqual(at({ requirements: requirements.slice(1, 2) }).map(([what]) => what), ['눈 확인 R2']);
  assert.deepEqual(at({ requirements: null, openChecks: 2 }), [['마무리 필요', null, '빈 항목 2개']]);
  for (const state of ['진행', '?', '병합됨', '시작 전', '-']) assert.deepEqual(at({ requirements: requirements.slice(2) }, state), [['마무리 필요', null, '빈 결과 R3']], state);
  assert.deepEqual(at({ requirements, counts: counts(1, 2) }), []);
  assert.deepEqual(at({ requirements: null, openChecks: 2, counts: counts(1, 2) }), []);
  for (const kind of ['협의', '단발']) assert.deepEqual(show({ solos: [solo('memo', { kind }, { requirements: requirements.slice(2) })] }), ['내 차례 1건', '  memo · 마무리 필요: 빈 결과 R3'], kind);
});

test('못 읽음: 병합할 것이 있는 쪽이 있는데 자기 진행 파일이 없다. 읽지 못한 레포가 있으면 없다고 하지 않는다', () => {
  const at = (states, over = {}) => lookAt({ rows: [row('cart', Object.fromEntries(states.map((state, i) => [`s${i}`, wt('cart', { state, progress: [plan('old')] })])), over)] });
  for (const states of [['진행'], ['푸시됨'], ['병합됨', '푸시됨']]) assert.deepEqual(at(states), { turns: [], waits: [], unread: ['cart (진행 파일 없음)'] }, states.join());
  assert.deepEqual(at(['시작 전', '병합됨']).unread, []);
  assert.deepEqual(at(['시작 전'], { unread: true }).unread, []); // 레포의 오류는 ERROR 줄에 있다
  assert.deepEqual(at(['푸시됨'], { unread: true }).unread, ['cart (읽지 못한 레포 있음)']);
});

test('못 읽음: 상태로 할 일을 정하지 못하는 쪽은 까닭을 사실대로 적는다. detached 는 시험 트랙에서만 정상이다', () => {
  const at = (side, own, over) => lookAt({ rows: [row('cart', { web: wt('cart', { ...side, progress: own }), api: wt('cart', { state: '병합됨', progress: [] }) }, over)] }).unread;
  const test = { track: { kind: '시험', due: null, party: null } };
  for (const own of [[], [plan('cart')]]) {
    assert.deepEqual(at({ state: '-' }, own), ['cart (web 의 브랜치 없음)']);
    assert.deepEqual(at({ state: '-' }, own, test), []);
    assert.deepEqual(at({ state: '?', exists: false }, own), ['cart (web 의 폴더 없음)']);
    assert.deepEqual(at({ state: '?', prunable: true }, own), ['cart (web 의 폴더 없음)']);
    assert.deepEqual(at({ state: '?', exists: true }, own), ['cart (web 의 상태)']);
  }
  for (const state of ['-', '?']) assert.deepEqual(at({ state }, [plan('cart', { counts: counts(1, 2) })]), [], state); // 태스크가 남았다
});

test('못 읽음: 진행 파일 하나를 읽지 못했다. 이 트랙의 것일 수 있어 끝났다고 하지 않는다', () => {
  const broken = { name: 'x', file: 'x.progress.md', counts: null, meta: {}, error: new Error('EACCES') };
  const found = (state, ...progress) => lookAt({ rows: [row('cart', { web: wt('cart', { state, progress }) })] });
  for (const own of [[], [plan('cart')], [plan('cart', { counts: counts(1, 2) })]]) {
    assert.deepEqual(found('푸시됨', broken, ...own), { turns: [], waits: [], unread: ['cart (진행 파일 x.progress.md)'] });
  }
  assert.deepEqual(lookAt({ solos: [{ ...broken, track: { kind: '?', due: null, party: null } }] }).unread, ['x (진행 파일 x.progress.md)']);
});

test('못 읽음: 종류를 정하지 못했다. 기한이 지났는지 볼 트랙인지 모른다', () => {
  assert.deepEqual(lookAt({ solos: [solo('spec', { kind: '?', due: '2026-01-02' }, { counts: counts(0, 1) })] }), { turns: [], waits: [], unread: ['spec (메타의 종류)'] });
  const conflict = { track: { kind: '?', due: null, party: null } };
  assert.deepEqual(lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', { counts: counts(1, 2) })] }) }, conflict)] }).unread, ['cart (메타의 종류)']);
});

test('못 읽음: 끝난 트랙의 상태를 모르거나 읽지 못한 레포가 있으면 그렇게 적는다. 끝나지 않았거나 다른 줄에 있는 트랙에는 적지 않는다', () => {
  const at = (own, over) => lookAt({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', own)] }), api: wt('cart', { state: '?', progress: [] }) }, over)] }).unread;
  assert.deepEqual(at({}), ['cart (api 의 상태)']);
  assert.deepEqual(at({}, { unread: true }), ['cart (api 의 상태)', 'cart (읽지 못한 레포 있음)']);
  assert.deepEqual(at({ counts: counts(1, 2) }, { unread: true }), []);
  assert.deepEqual(at({ requirements: [need('R1', { blank: true })] }), []);
  const merged = lookAt({ rows: [row('cart', { web: wt('cart', { state: '병합됨' }) }, { unread: true })] });
  assert.deepEqual(merged.unread, ['cart (읽지 못한 레포 있음)']);
  const waiting = lookAt({ rows: [row('cart', { web: wt('cart', { state: '?' }) })], decisions: [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] });
  assert.deepEqual([waiting.waits.length, waiting.unread], [1, []]);
});

test('태스크가 모두 끝났거나 진행 파일이 없는데 병합되지 않은 트랙은 어느 줄에든 나온다. 할 일이 없는 트랙은 나오지 않는다', () => {
  const states = ['진행', '푸시됨', '?', '-', '시작 전', '병합됨', null];
  const owns = [
    { requirements: [] }, { requirements: null }, { requirements: null, openChecks: 1 }, { requirements: '?' },
    { requirements: [need('R1', { blank: true })] }, { requirements: [need('R1', { byUser: true, blank: true })] },
    { counts: counts(1, 2) }, null, // 태스크가 남았다, 진행 파일이 없다
  ];
  const records = [
    [], [{ name: 'cart', error: new Error('x') }],
    [log('cart', '- Q1 · 2026-01-02 09:00 — a')], [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')],
  ];
  let seen = 0;
  for (const web of states) for (const api of states) for (const own of owns) for (const decisions of records) for (const unread of [false, true]) for (const second of [false, true]) for (const kind of ['코드', '시험']) {
    if (!web && !api) continue;
    const made = [...(own ? [plan('cart', own)] : [plan('old')]), ...(second && own ? [plan('second', { meta: { branch: 'feat/cart' } })] : [])];
    const sides = { web: web && wt('cart', { state: web, progress: made }), api: api && wt('cart', { state: api, progress: web ? [] : made }) };
    const { turns, waits, unread: lost } = lookAt({ rows: [row('cart', sides, { unread, track: { kind, due: null, party: null } })], decisions });
    const shown = turns.length + waits.length + lost.length > 0;
    const working = own?.counts !== undefined;
    const open = [web, api].some((s) => ['진행', '푸시됨', '?', ...(kind === '시험' ? [] : ['-'])].includes(s));
    const idle = decisions.length === 0 && (working || (!open && !unread && [owns[0], owns[1], null].includes(own)));
    const label = JSON.stringify([web, api, own, decisions.length, unread, second, kind]);
    if (open && !working) assert.equal(shown, true, label);
    if (idle) assert.equal(shown, false, label);
    if (own) assert.ok(!lost.some((l) => l.includes('진행 파일 없음')), label);
    seen += 1;
  }
  assert.equal(seen, 48 * 8 * 4 * 2 * 2 * 2);
});

test('눈 확인: 날은 모든 쪽의 가장 늦은 커밋 날이고, 워크트리 없는 트랙은 날이 없다', () => {
  const requirements = [need('R1', { byUser: true, blank: true })];
  const own = { progress: [plan('cart', { requirements })] };
  const [turn] = lookAt({ rows: [row('cart', { web: wt('cart', { ...own, date: '2026-01-04' }), api: wt('cart', { progress: [], date: '2026-01-06' }), app: null })] }).turns;
  assert.deepEqual([turn.since, turn.when], ['2026-01-06', '4일 전']);
  assert.deepEqual(show({ solos: [solo('memo', { kind: '단발' }, { requirements })] })[1], '  memo · 눈 확인 R1: 요구 R1');
});

test('병합 승인: 태스크 · 요구 · 질문 · 상태가 모두 맞을 때만', () => {
  const at = (side = {}, own = {}, over = {}) => whats({ rows: [row('cart', { web: wt('cart', { progress: [plan('cart', own)], ...side }) }, over.row)], decisions: over.decisions ?? [] });
  const yes = ['cart 병합 승인'];
  assert.deepEqual(at(), yes);
  assert.deepEqual(at({}, { requirements: [need('R1')] }), yes);
  assert.deepEqual(at({}, { requirements: null }), yes); // 옛 체크 목록이고 모두 찼다
  assert.deepEqual(at({}, {}, { decisions: [log('cart', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] }), yes);
  assert.deepEqual(at({}, { counts: counts(1, 2) }), []);
  assert.deepEqual(at({}, { requirements: [need('R1'), need('R2', { blank: true })] }), ['cart 마무리 필요']);
  assert.deepEqual(at({}, { requirements: null, openChecks: 1 }), ['cart 마무리 필요']);
  assert.deepEqual(at({}, { requirements: '?' }), []);
  assert.deepEqual(at({}, {}, { decisions: [log('cart', '- Q1 · 2026-01-02 09:00 — a')] }), ['cart 질문 Q1']);
  assert.deepEqual(at({}, {}, { decisions: [{ name: 'cart', error: new Error('x') }] }), []); // 질문이 있는지 모른다
  assert.deepEqual(at({}, {}, { row: { unread: true } }), []); // 읽지 못한 레포에 남은 일이 있을 수 있다
  for (const state of ['?', '병합됨', '시작 전', '-']) assert.deepEqual(at({ state }), [], state);
  // 브랜치로 돌아가지 못한 쪽이 있으면 병합할 때가 아니다. 시험 트랙의 detached 는 정상이다
  const pair = (kind) => whats({ rows: [row('cart', { web: wt('cart'), api: wt('cart', { state: '-', progress: [] }) }, { track: { kind, due: null, party: null } })] });
  assert.deepEqual([pair('코드'), pair('시험')], [[], yes]);
});

test('병합 승인: 푸시된 쪽이 하나 이상이고 ? 인 쪽이 없어야 한다. 날은 푸시된 쪽의 가장 늦은 커밋 날이다', () => {
  const at = (...states) => lookAt({ rows: [row('cart', Object.fromEntries(states.map(([state, date], i) => [`s${i}`, wt('cart', { state, date, progress: i ? [] : [plan('cart')] })])))] }).turns.map((t) => t.since);
  assert.deepEqual(at(['푸시됨', '2026-01-04'], ['푸시됨', '2026-01-06'], ['병합됨', '2026-01-09'], ['시작 전', '2026-01-09']), ['2026-01-06']);
  assert.deepEqual(at(['푸시됨', '2026-01-04'], ['?', '2026-01-06']), []);
});

test('커밋 · 푸시: 일이 끝났는데 진행인 쪽이 있으면 그 쪽들을 적는다. 병합 승인과 함께 뜨지 않는다', () => {
  const at = (states, own = {}, over = {}) => lookAt({
    rows: [row('plan-search', Object.fromEntries(Object.entries(states).map(([repo, state], i) => [repo, wt('plan-search', { state, progress: i ? [] : [plan('plan-search', own)] })])), over.row)],
    decisions: over.decisions ?? [],
  }).turns.map((t) => [t.what, t.since, t.text]);
  assert.deepEqual(at({ web: '진행', api: '진행', app: '푸시됨' }), [['커밋 · 푸시', null, 'web, api']]);
  assert.deepEqual(at({ web: '진행', api: '병합됨' }), [['커밋 · 푸시', null, 'web']]);
  assert.deepEqual(at({ web: '진행', api: '?' }), []);
  assert.deepEqual(at({ web: '진행' }, { counts: counts(1, 2) }), []);
  assert.deepEqual(at({ web: '진행' }, { counts: counts(0, 0) }), []);
  assert.deepEqual(at({ web: '진행' }, { requirements: [need('R1', { blank: true })] }).map(([what]) => what), ['마무리 필요']);
  assert.deepEqual(at({ web: '진행' }, { requirements: null, openChecks: 1 }).map(([what]) => what), ['마무리 필요']);
  assert.deepEqual(at({ web: '진행' }, {}, { row: { unread: true } }), []);
  assert.deepEqual(at({ web: '진행' }, {}, { decisions: [log('plan-search', '- Q1 · 2026-01-02 09:00 — a')] }).map(([what]) => what), ['질문 Q1']);
  assert.deepEqual(at({ web: '진행' }, {}, { decisions: [log('plan-search', '- Q1 · 2026-01-02 09:00 · 상대 결제팀 — a')] }).map(([what]) => what), ['커밋 · 푸시']);
  for (const kind of ['기획', '시험']) assert.equal(at({ web: '진행' }, {}, { row: { track: { kind, due: null, party: null } } }).length, 1, kind);
  const gone = wt('plan-search', { state: '진행', upstream: 'origin/docs/plan-search', ahead: null });
  const kept = wt('plan-search', { state: '진행', upstream: 'origin/docs/plan-search', ahead: 1, progress: [] });
  assert.equal(show({ rows: [row('plan-search', { web: gone, api: kept })] })[1], '  plan-search · 커밋 · 푸시: web(원격 브랜치 지워짐), api');
  assert.equal(show({ rows: [row('plan-search', { web: wt('plan-search', { state: '진행' }), api: wt('plan-search', { state: '진행' }) })] })[1], '  plan-search · 커밋 · 푸시: web, api');
});

test('기한 지난 협의: 협의만, 기한 다음 날부터, 태스크가 모두 완료면 뺀다', () => {
  const at = (track, over = { counts: counts(0, 1) }) => whats({ solos: [solo('spec', track, over)] });
  assert.deepEqual(at({ due: '2026-01-09' }), ['spec 기한 지난 협의']);
  assert.deepEqual(at({ due: '2026-01-10' }), []);
  assert.deepEqual(at({ due: null }), []);
  assert.deepEqual(at({ due: '2026-01-09', kind: '단발' }), []);
  assert.deepEqual(at({ due: '2026-01-09' }, { counts: counts(1, 1) }), []);
  assert.deepEqual(at({ due: '2026-01-09' }, { counts: null }), ['spec 기한 지난 협의']); // 끝났는지 모르면 보인다
});

test('기한 지난 협의: 기한이 날짜가 아니면 못 읽은 것이다', () => {
  assert.deepEqual(lookAt({ solos: [solo('spec', { due: '?' }, { counts: counts(0, 1) })] }), { turns: [], waits: [], unread: ['spec (진행 파일 spec.progress.md 의 기한)'] });
  assert.deepEqual(lookAt({ solos: [solo('spec', { due: '?' })] }).unread, []); // 끝난 협의의 기한은 볼 일이 없다
});
