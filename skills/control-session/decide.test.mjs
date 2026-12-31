import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import fsp from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendRecord, makeRecord, parseArgs, replaceFile, withZone, zoneLines } from './decide.mjs';
import { parseDecisions, parseIssues } from './my-turn.mjs';
import { localDay } from './track-state.mjs';

// 기대값은 docs/design-v2.md 「2. 결정 기록」과 docs/design-v3.md 「2. 이슈 기록」에서 쓴다. 파일은 임시 폴더의 임시 설정 옆에만 쓴다.

const SCRIPT = fileURLToPath(new URL('./decide.mjs', import.meta.url));

const tmp = mkdtempSync(path.join(os.tmpdir(), 'decide-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

let made = 0;
/** 버리는 작업공간 shop. sides = { <쪽>: <레포 폴더 이름> } -> { root, tracks, run, runWith, worktree, at }. runWith 는 환경 변수와 node 옵션을 더한다. */
function makeShop(sides = {}) {
  const root = path.join(tmp, `ws${made += 1}`);
  mkdirSync(root);
  for (const name of Object.values(sides)) {
    const repo = path.join(root, name);
    mkdirSync(repo);
    gitIn(repo, 'init', '-q', '-b', 'develop');
    gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  }
  const config = path.join(root, 'config.json');
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root, repos: Object.entries(sides).map(([side, name]) => ({ name, side })) } } }));
  const tracks = path.join(root, 'shop', 'tracks');
  const runWith = ({ env = {}, node = [] }, ...args) => {
    const r = spawnSync(process.execPath, [...node, SCRIPT, ...args], { cwd: root, env: { ...process.env, CLAUDE_CODE_SESSION_ID: undefined, SESSION_KIT_CONFIG: config, ...env }, encoding: 'utf8', windowsHide: true });
    return { out: r.stdout, rc: r.status, err: r.stderr };
  };
  return {
    root,
    tracks,
    runWith,
    at: (name) => path.join(tracks, name),
    run: (...args) => runWith({}, ...args),
    worktree: (name, suffix, branch) => {
      const dir = path.join(root, `${name}-${suffix}`);
      gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', branch, dir);
      return dir;
    },
  };
}

function write(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

/** 파일의 줄에서 시각을 지운다. */
const linesOf = (file) => readFileSync(file, 'utf8').split('\n').map((l) => l.replace(/ · \d{4}-\d{2}-\d{2} \d{2}:\d{2}/, ' · AT'));

/** 워크트리 없는 트랙 cart 하나가 있는 작업공간. */
function cartShop() {
  const shop = makeShop();
  write(shop.at('cart.progress.md'), '## 결정 기록\n');
  return { ...shop, file: shop.at('cart.decisions.md') };
}

/** 거절: 종료코드 1, ERROR 줄, 그리고 결정 기록이 그대로다. */
function refuses(shop, args, why) {
  const before = existsSync(shop.file) ? readFileSync(shop.file) : null;
  const { out, rc } = shop.run(...args);
  assert.match(out, why, args.join(' '));
  assert.match(out, /^ERROR: /);
  assert.equal(rc, 1, args.join(' '));
  assert.deepEqual(existsSync(shop.file) ? readFileSync(shop.file) : null, before);
  assert.deepEqual(readdirSync(path.dirname(shop.file)).filter((n) => n.endsWith('.lock')), []);
}

// ---- 적기 ----

test('실행: 질문 · 답 · 결정 · 대체를 순서대로 적고, 번호는 종류마다 따로 센다', () => {
  const shop = cartShop();
  const said = [
    ['ask', 'cart', '쿠폰을 한 번에 여러 장 쓸 수 있나?'],
    ['ask', 'cart', '환불 응답에 주문 번호를 넣어 주나?', '--to', '결제팀'],
    ['answer', 'cart', 'Q1', '한 장만\n  쓴다  '],
    ['add', 'cart', '쿠폰 칸은 결제 화면에 둔다'],
    ['ask', '--workspace', 'shop', 'cart', '쿠폰 칸을 장바구니로 옮길까?'],
    ['answer', 'cart', 'Q3', '쿠폰 칸은 장바구니에 둔다', '--replaces', 'D2'],
  ].map((args) => shop.run(...args));
  assert.deepEqual(said.map((r) => r.rc), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(said.map((r) => r.out), [
    'Q1: 쿠폰을 한 번에 여러 장 쓸 수 있나?', 'Q2 (상대 결제팀): 환불 응답에 주문 번호를 넣어 주나?', 'D1 (Q1 의 답): 한 장만 쓴다',
    'D2: 쿠폰 칸은 결제 화면에 둔다', 'Q3: 쿠폰 칸을 장바구니로 옮길까?', 'D3 (Q3 의 답, D2 대체): 쿠폰 칸은 장바구니에 둔다',
  ].map((s) => `${s} → ${shop.file}\n`));
  assert.deepEqual(linesOf(shop.file), [
    '# cart 결정 기록',
    '',
    '> `decide.mjs` 만 이 파일에 덧붙인다. 적은 줄은 고치지 않는다.',
    '',
    '- Q1 · AT — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
    '- Q2 · AT · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
    '- D1 · AT · Q1 의 답 — 한 장만 쓴다',
    '- D2 · AT — 쿠폰 칸은 결제 화면에 둔다',
    '- Q3 · AT — 쿠폰 칸을 장바구니로 옮길까?',
    '- D3 · AT · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
    '',
  ]);
  assert.ok(readFileSync(shop.file, 'utf8').includes(` · ${localDay(new Date())} `));
});

test('실행: 시각은 이 PC 의 현지 시각이다', () => {
  const shop = cartShop();
  for (const [TZ, hours] of [['Etc/GMT-14', 14], ['Etc/GMT+12', -12]]) { // UTC 와 언제나 다르다
    const minute = () => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16).replace('T', ' ');
    const from = minute();
    assert.equal(shop.runWith({ env: { TZ } }, 'add', 'cart', TZ).rc, 0);
    const { at } = [...parseDecisions(readFileSync(shop.file, 'utf8')).values()].at(-1);
    assert.ok(from <= at && at <= minute(), `${TZ}: ${at}, ${from}`);
  }
});

test('makeRecord: 다음 번호는 가장 큰 번호 + 1 이다. 빈 번호를 채우지 않고 숫자로 견준다', () => {
  const log = parseDecisions('- Q2 · 2026-01-02 09:00 — a\n- Q10 · 2026-01-02 09:00 — b\n- Q9 · 2026-01-02 09:00 — c\n');
  assert.equal(makeRecord(log, { command: 'ask', text: 'd' }, 'x').id, 'Q11');
  assert.equal(makeRecord(log, { command: 'add', text: 'd' }, 'x').id, 'D1');
});

test('실행: 규칙에 맞지 않으면 거절하고, 파일을 바꾸지 않고, 잠금을 남기지 않는다', () => {
  const shop = cartShop();
  for (const args of [['ask', 'cart', '여러 장?'], ['ask', 'cart', '환불?', '--to', '결제팀'], ['answer', 'cart', 'Q1', '한 장만'], ['add', 'cart', '결제 화면'], ['add', 'cart', '장바구니', '--replaces', 'D2']]) {
    assert.equal(shop.run(...args).rc, 0);
  }
  refuses(shop, ['ask', 'cart', '  환불? '], /같은 본문이 이미 있다: Q2/);
  refuses(shop, ['add', 'cart', '장바구니'], /같은 본문이 이미 있다: D3/);
  refuses(shop, ['answer', 'cart', 'Q9', 'x'], /없는 번호다: Q9/);
  refuses(shop, ['answer', 'cart', 'D1', 'x'], /없는 번호다: D1/);
  refuses(shop, ['answer', 'cart', 'Q1', 'x'], /이미 답한 질문이다: Q1 \(답 D1\)/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'D9'], /없는 번호다: D9/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'Q2'], /없는 번호다: Q2/);
  refuses(shop, ['add', 'cart', 'x', '--replaces', 'D2'], /이미 대체된 결정이다: D2\. 지금 유효한 번호는 D3 다/);
  // 답한 질문과 대체된 결정은 다시 적을 수 있다. 답은 다른 결정과 본문이 같아도 된다
  assert.match(shop.run('ask', 'cart', '여러 장?').out, /^Q3: /);
  assert.match(shop.run('add', 'cart', '결제 화면').out, /^D4: /);
  assert.match(shop.run('answer', 'cart', 'Q3', '한 장만').out, /^D5 /);
});

test('parseArgs: 인자가 맞지 않으면 거절하고 쓰는 법을 보인다. 남는 인자를 본문에 잇지 않는다', () => {
  for (const argv of [
    [], ['drop', 'cart', 'x'], ['toString', 'cart', 'x'],
    ['ask', 'cart'], ['ask', 'cart', '쿠폰을', '여러', '장?'], ['answer', 'cart', 'Q1'], ['add', 'cart', 'Q1', 'x'], ['export'], ['export', 'cart', 'x'],
    ['issue', 'cart'], ['issue', 'cart', '쿠폰이', '빠진다'], ['review', 'cart', 'I1'], ['resolve', 'cart', 'D3'], ['issue', 'cart', 'x', '--to', '결제팀'], ['issue', 'cart', 'x', '--at', '2026-01-02 09:00'],
    ['add', 'cart', 'x', '--to', '결제팀'], ['ask', 'cart', 'x', '--replaces', 'D1'], ['add', 'cart', 'x', '--replace', 'D1'], ['add', 'cart', '--help'],
  ]) assert.throws(() => parseArgs(argv), /쓰는 법:/, argv.join(' '));
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to']), /--to needs a value/);
  assert.equal(parseArgs(['add', 'cart', '--open 옵션을 없앤다']).text, '--open 옵션을 없앤다');
});

test('parseArgs: 빈 글, 깨진 글자, 상대 이름의 구분 기호를 거절한다', () => {
  for (const text of ['', ' \n\t ']) assert.throws(() => parseArgs(['add', 'cart', text]), /본문: 비었다/);
  assert.throws(() => parseArgs(['add', 'cart', '쿠\uFFFD폰']), /본문: 깨진 글자/);
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', ' ']), /--to: 비었다/);
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', '결\uFFFD']), /--to: 깨진 글자/);
  for (const to of ['결제팀 — 1조', '결제팀·주문팀']) assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', to]), /--to 에 — 나 · 를 쓰지 못한다/);
  assert.equal(parseArgs(['ask', 'cart', 'a\r\n\u2028 b', '--to', '결제 \n 팀']).text, 'a b');
  assert.equal(parseArgs(['ask', 'cart', 'a', '--to', '결제 \n 팀']).to, '결제 팀');
});

test('parseArgs: 셸이 경로로 바꾼 본문과 상대를 거절하고 까닭과 할 일을 알린다', () => {
  // Git Bash(MSYS)가 실제로 만든 값의 꼴이다
  for (const text of ['C:/Git/cart 화면을 둔다', 'c:\\Git\\cart', '경로=C:/Git/cart 를 쓴다', '(C:/Git/cart) 를 둔다', '@C:/Git/cart', 'a:/b', 'x=a:/b', ' C:/Git/cart']) {
    assert.throws(() => parseArgs(['add', 'cart', text]), /본문: 첫 낱말에 Windows 경로가 있다\(.*Git Bash .* 본문을 낱말로 시작하고 한 칸 띄운다/, text);
  }
  assert.throws(() => parseArgs(['ask', 'cart', 'x', '--to', 'C:/Git/결제팀']), /--to: 첫 낱말에 Windows 경로가 있다/);
  for (const text of ['화면 /cart 를 둔다', '/cart 화면을 둔다', 'https://example.com/cart 를 연다', '설정은 C:/work 에 둔다', '설정 폴더 (C:/work) 를 쓴다', 'A: /cart / B: /pay', '비율은 1:/2']) {
    assert.equal(parseArgs(['add', 'cart', text]).text, text);
  }
});

test('실행: 결정 기록을 읽지 못하면 줄 번호를 알리고 이어 붙이지 않는다', () => {
  const shop = cartShop();
  write(shop.file, '# x\n\n- 손으로 적은 줄\n');
  refuses(shop, ['add', 'cart', 'x'], /cart\.decisions\.md: 3번째 줄: /);
  write(shop.file, '# x\n\n- Q1 · 2026-01-02 09:00 — 쓰다가 멈');
  refuses(shop, ['add', 'cart', 'x'], /3번째 줄: 줄바꿈으로 끝나지 않는다/);
});

test('실행: 본 기록 파일을 쓰지 못해도 적기는 성공하고 출력이 같다', () => {
  const said = [['ask', 'cart', '여러 장?'], ['answer', 'cart', 'Q1', '한 장만'], ['add', 'cart', '결제 화면']];
  const results = [{}, { CLAUDE_CODE_SESSION_ID: 'window-a' }, { CLAUDE_CODE_SESSION_ID: '../x' }].map((env, i) => {
    const shop = cartShop();
    const seen = path.join(shop.root, 'shop', 'seen');
    if (i > 0) write(seen, '폴더 자리의 파일');
    const outs = said.map((args) => shop.runWith({ env }, ...args));
    if (i > 0) assert.equal(readFileSync(seen, 'utf8'), '폴더 자리의 파일');
    else assert.equal(existsSync(seen), false); // 세션 밖에서 돌리면 본 기록을 만들지 않는다
    assert.deepEqual(linesOf(shop.file).slice(4), ['- Q1 · AT — 여러 장?', '- D1 · AT · Q1 의 답 — 한 장만', '- D2 · AT — 결제 화면', '']);
    return outs.map((r) => ({ ...r, out: r.out.replace(shop.file, '<파일>') }));
  });
  const expected = ['Q1: 여러 장?', 'D1 (Q1 의 답): 한 장만', 'D2: 결제 화면'].map((s) => ({ out: `${s} → <파일>\n`, rc: 0, err: '' }));
  assert.deepEqual(results, [expected, expected, expected]);
});

// ---- 이슈 ----

test('실행: 이슈를 적고, 검토를 두 번 적고, 해결한다. 번호는 질문과 결정과 따로 센다', () => {
  const shop = cartShop();
  const said = [
    ['add', 'cart', '한 장만 쓴다'],
    ['issue', 'cart', '쿠폰이 두 번 빠진다 — 결제를 다시\n  누르면 난다'],
    ['issue', 'cart', '장바구니가 느리다'],
    ['review', 'cart', 'I1', '주문 창이 다시 해 보는 중이다'],
    ['review', 'cart', 'I1', '주문 창이 고치는 중이다'],
    ['resolve', 'cart', 'I1', 'a1b2c3d 에서 고쳤다'],
    ['issue', 'cart', '쿠폰이 두 번 빠진다 — 다시 났다'], // 해결한 것과 제목이 같아도 된다
    ['add', 'cart', '쿠폰 칸은 장바구니에 둔다'],
  ].map((args) => shop.run(...args));
  assert.deepEqual(said.map((r) => r.rc), said.map(() => 0));
  assert.deepEqual(said.map((r) => r.out), [
    'D1: 한 장만 쓴다', 'I1: 쿠폰이 두 번 빠진다 — 결제를 다시 누르면 난다', 'I2: 장바구니가 느리다', 'I1 (검토): 주문 창이 다시 해 보는 중이다',
    'I1 (검토): 주문 창이 고치는 중이다', 'I1 (해결): a1b2c3d 에서 고쳤다', 'I3: 쿠폰이 두 번 빠진다 — 다시 났다', 'D2: 쿠폰 칸은 장바구니에 둔다',
  ].map((s) => `${s} → ${shop.file}\n`));
  assert.deepEqual(linesOf(shop.file).slice(4), [
    '- D1 · AT — 한 장만 쓴다',
    '> I1 · AT — 쿠폰이 두 번 빠진다 — 결제를 다시 누르면 난다',
    '> I2 · AT — 장바구니가 느리다',
    '> I1 · AT · 검토 — 주문 창이 다시 해 보는 중이다',
    '> I1 · AT · 검토 — 주문 창이 고치는 중이다',
    '> I1 · AT · 해결 — a1b2c3d 에서 고쳤다',
    '> I3 · AT — 쿠폰이 두 번 빠진다 — 다시 났다',
    '- D2 · AT — 쿠폰 칸은 장바구니에 둔다',
    '',
  ]);
  assert.deepEqual([...parseDecisions(readFileSync(shop.file, 'utf8')).keys()], ['D1', 'D2']);
});

test('실행: 이슈의 규칙에 맞지 않으면 거절하고, 파일을 바꾸지 않는다', () => {
  const shop = cartShop();
  refuses(shop, ['review', 'cart', 'I1', 'x'], /없는 번호다: I1/); // 파일이 없을 때도 같다
  for (const args of [['issue', 'cart', '쿠폰이 두 번 빠진다'], ['issue', 'cart', '장바구니가 느리다'], ['resolve', 'cart', 'I2', 'D3 으로 정했다']]) assert.equal(shop.run(...args).rc, 0);
  refuses(shop, ['issue', 'cart', '쿠폰이 두 번 빠진다 — 자세한 말이 달라도 같다'], /같은 제목의 열린 이슈가 이미 있다: I1/);
  refuses(shop, ['review', 'cart', 'I9', 'x'], /없는 번호다: I9/);
  refuses(shop, ['resolve', 'cart', 'D3', 'D3'], /없는 번호다: D3/);
  refuses(shop, ['resolve', 'cart', 'I1', '고쳤다'], /근거가 없다\. 커밋 해시\(7자 이상\) · 결정 번호\(D3\) · MR 번호\(!74 나 #12\) · 옮긴 자리\(<트랙> I7\)/);
  refuses(shop, ['review', 'cart', 'I2', 'x'], /이미 해결한 이슈다: I2/);
  refuses(shop, ['resolve', 'cart', 'I2', 'D4'], /이미 해결한 이슈다: I2/);
  refuses(shop, ['issue', 'cart', ' '], /본문: 비었다/);
  refuses(shop, ['issue', 'crat', 'x'], /모르는 트랙이다: crat/);
  assert.equal(shop.run('review', 'cart', 'I1', '주문 창이 보는 중이다').rc, 0);
  refuses(shop, ['issue', 'cart', '쿠폰이 두 번 빠진다'], /같은 제목의 열린 이슈가 이미 있다: I1/); // 검토 중이어도 열린 것이다
});

test('제목은 40자까지다. 자세한 말은 세지 않고, 넘으면 글자 수를 알린다', async () => {
  const file = path.join(tmp, 'title', 'cart.decisions.md');
  const add = (text) => appendRecord(file, { command: 'issue', text });
  assert.equal((await add(`${'가'.repeat(40)} — ${'나'.repeat(300)}`)).id, 'I1');
  assert.equal((await add('🛒'.repeat(40))).id, 'I2'); // 글자로 센다
  await assert.rejects(add(`${'다'.repeat(41)} — x`), /제목이 41자다\. 40자 안으로 줄인다/);
});

test('resolve 의 근거: 커밋 · 결정 번호 · MR 번호 · 옮긴 자리 가운데 하나가 있어야 한다', async () => {
  const file = path.join(tmp, 'proof', 'cart.decisions.md');
  const resolve = async (text) => {
    const { id } = await appendRecord(file, { command: 'issue', text: `${text.slice(0, 30)} 이슈` });
    return appendRecord(file, { command: 'resolve', issue: id, text });
  };
  for (const text of ['a1b2c3d', '커밋 0123456789abcdef0123456789abcdef01234567에서 고쳤다', 'D3 으로 안 하기로 했다', '!74 로 넣었다', '(#12)', 'plan-search I7 로 옮김']) {
    assert.equal((await resolve(text)).step, '해결', text);
  }
  for (const text of ['고쳤다', 'a1b2c3 에서 고쳤다', 'xa1b2c3d', 'D 로 정했다', 'AD3', '74', '# 12', 'I7 로 옮김', 'Q3 의 답']) await assert.rejects(resolve(text), /근거가 없다/, text);
});

test('appendRecord: at 을 주면 그 시각으로 적는다. 꼴이 틀리면 거절하고 파일을 만들지 않는다', async () => {
  const file = path.join(tmp, 'moved', 'cart.decisions.md');
  for (const at of ['2026-01-02', '2026-13-02 09:00', '2026-01-02 09:00 ', '2026-01-02T09:00']) {
    await assert.rejects(appendRecord(file, { command: 'issue', text: 'x', at }), /시각의 꼴이 아니다/, at);
  }
  assert.equal(existsSync(file), false);
  await appendRecord(file, { ...parseArgs(['issue', 'cart', '쿠폰이 두 번 빠진다 — 옛 기록']), at: '2026-01-02 09:00' });
  await appendRecord(file, { ...parseArgs(['resolve', 'cart', 'I1', 'a1b2c3d']), at: '2026-01-03 10:00' });
  assert.deepEqual(readFileSync(file, 'utf8').split('\n').slice(4), ['> I1 · 2026-01-02 09:00 — 쿠폰이 두 번 빠진다 — 옛 기록', '> I1 · 2026-01-03 10:00 · 해결 — a1b2c3d', '']);
});

test('실행: export 는 이슈를 구역에 넣지 않고 열린 수만 마지막 줄에 적는다. 깨진 이슈 줄은 질문과 결정을 막지 않는다', () => {
  const shop = cartShop();
  const issues = ['> I1 · 2026-01-02 09:00 — 쿠폰이 두 번 빠진다', '> I2 · 2026-01-02 09:00 — 장바구니가 느리다', '> I3 · 2026-01-02 09:00 — 환불 규칙', '> I2 · 2026-01-02 10:00 · 검토 — 보는 중', '> I3 · 2026-01-02 10:00 · 해결 — D3', ''].join('\n');
  write(shop.file, RECORD + issues);
  const zone = () => readFileSync(shop.at('cart.progress.md'), 'utf8').split('\n').slice(2, -1);
  assert.match(shop.run('export', 'cart').out, /\n결정 3 \(대체됨 1\) · 열린 질문 2 · 열린 이슈 2\n$/);
  assert.deepEqual(zone(), ZONE);

  write(shop.file, `${RECORD}> I1 깨진 줄\n`);
  const broken = RECORD.split('\n').length;
  const { out, rc } = shop.run('export', 'cart');
  assert.ok(out.endsWith(`열린 질문 2 · 열린 이슈 못 읽음(${broken}번째 줄: 이슈 기록의 꼴이 아니다)\n`), out);
  assert.equal(rc, 0);
  assert.equal(shop.run('add', 'cart', '환불은 주문 화면에서 한다').rc, 0);
  refuses(shop, ['issue', 'cart', 'x'], new RegExp(`cart\\.decisions\\.md: ${broken}번째 줄: 이슈 기록의 꼴이 아니다`));
  write(shop.file, `${RECORD}- 손으로 적은 줄\n`);
  refuses(shop, ['issue', 'cart', 'x'], /번째 줄: 결정 기록의 꼴이 아니다/);
  write(shop.file, `${RECORD}> I1 · 2026-01-02 09:00 — 쓰다가 멈`);
  refuses(shop, ['issue', 'cart', 'x'], /줄바꿈으로 끝나지 않는다/);
});

// ---- 트랙 이름 ----

test('실행: 실제로 있는 트랙만 받는다 — 워크트리, 진행 파일, 결정 기록 가운데 하나', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  shop.worktree('shop-api', 'cart', 'feat/cart');
  write(shop.at('price.progress.md'), '# x\n');
  write(shop.at('gone.decisions.md'), '# x\n');
  write(shop.at('done/closed.progress.md'), '# x\n');
  for (const track of ['cart', 'price', 'gone']) assert.equal(shop.run('add', track, 'x').rc, 0, track);
  for (const track of ['crat', 'Price', 'closed', 'shop-web', 'develop', '../price']) {
    refuses({ ...shop, file: shop.at('cart.decisions.md') }, ['add', track, 'y'], /모르는 트랙이다: .*\. 아는 트랙: cart, gone, price\n$/);
  }
  assert.deepEqual(readdirSync(shop.tracks).sort(), ['cart.decisions.md', 'done', 'gone.decisions.md', 'price.decisions.md', 'price.progress.md']);
});

test('실행: 레포를 읽지 못해도 아는 트랙에는 적고, 모르는 이름이면 읽지 못한 레포를 알린다', () => {
  const shop = { ...makeShop({ web: 'shop-web' }) };
  shop.file = shop.at('price.decisions.md');
  write(shop.at('price.progress.md'), '## 결정 기록\n');
  rmSync(path.join(shop.root, 'shop-web'), { recursive: true, force: true });
  assert.equal(shop.run('add', 'price', 'x').rc, 0);
  refuses(shop, ['add', 'cart', 'x'], /모르는 트랙이다: cart\. 아는 트랙: price\n읽지 못한 레포: web: /);
  refuses(shop, ['export', 'price'], /읽지 못한 레포가 있어/); // 그 레포에 price 워크트리가 있을 수 있다
});

// ---- 함께 적기 ----

const WRITER = `
const [file, who, rounds] = process.argv.slice(1);
const { appendRecord } = await import(${JSON.stringify(new URL('./decide.mjs', import.meta.url).href)});
const ids = [];
for (let i = 0; i < Number(rounds); i++) {
  for (const command of ['ask', 'add', 'issue']) ids.push([(await appendRecord(file, { command, text: who + '-' + i })).id, who + '-' + i]);
}
console.log(JSON.stringify(ids));
`;

/** 자식 프로세스 count 개가 함께 ask · add · issue 를 rounds 번씩 적는다 -> 저마다 알린 [번호, 본문] 들. */
const writeTogether = (file, count, rounds) => Promise.all(Array.from({ length: count }, (_, who) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', WRITER, file, `w${who}`, String(rounds)], { windowsHide: true });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  child.on('close', (rc) => (rc === 0 ? resolve(JSON.parse(out)) : reject(new Error(err))));
})));

test('프로세스 8개가 함께 적어도 번호가 겹치거나 빠지지 않고, 모든 줄이 남는다', async () => {
  const file = path.join(tmp, 'together', 'tracks', 'cart.decisions.md'); // 폴더도 파일도 없는 데서 시작한다
  const outs = await writeTogether(file, 8, 10);
  const log = parseDecisions(readFileSync(file, 'utf8'));
  const oneTo80 = Array.from({ length: 80 }, (_, i) => i + 1);
  for (const kind of ['Q', 'D']) assert.deepEqual([...log.keys()].filter((id) => id[0] === kind), oneTo80.map((n) => kind + n));
  const issues = parseIssues(readFileSync(file, 'utf8'));
  assert.deepEqual([...issues.keys()], oneTo80.map((n) => `I${n}`));
  assert.equal(readFileSync(file, 'utf8').split('\n').length, 4 + 240 + 1); // 머리 4줄, 기록, 끝의 줄바꿈
  const told = outs.flat();
  assert.equal(told.length, 240);
  for (const [id, text] of told) assert.equal(log.get(id)?.text ?? issues.get(id).title, text, id); // 알린 번호가 파일의 번호다
  assert.deepEqual(readdirSync(path.dirname(file)), ['cart.decisions.md']);
});

test('한 줄을 다 적은 뒤에 잠금을 푼다: 읽는 데 오래 걸려도 다른 프로세스가 끼어들지 않는다', async () => {
  const file = write(path.join(tmp, 'slow', 'cart.decisions.md'), '> 긴 머리말\n'.repeat(500000)); // 읽고 적는 사이를 벌린다
  await writeTogether(file, 4, 3);
  assert.deepEqual([...parseDecisions(readFileSync(file, 'utf8')).keys()].filter((id) => id[0] === 'D'), Array.from({ length: 12 }, (_, i) => `D${i + 1}`));
});

test('남은 잠금 파일이 있으면 기다렸다가 실패하고, 경로와 PID 를 알리고, 지우지 않는다', async () => {
  const file = path.join(tmp, 'locked', 'cart.decisions.md');
  const lock = write(path.join(tmp, 'locked', 'cart.decisions.lock'), 'PID 4242 · 2026-01-02 14:03\n');
  await assert.rejects(appendRecord(file, { command: 'add', text: 'x' }, 100), (err) => err.message.includes(lock) && err.message.includes('PID 4242 · 2026-01-02 14:03'));
  assert.equal(readFileSync(lock, 'utf8'), 'PID 4242 · 2026-01-02 14:03\n');
  assert.equal(existsSync(file), false);
  setTimeout(() => unlinkSync(lock), 150);
  assert.equal((await appendRecord(file, { command: 'add', text: 'x' }, 5000)).id, 'D1'); // 기다리는 동안 풀리면 적는다
  assert.equal(existsSync(lock), false);
});

/** act 를 부르는 동안 fs/promises 의 name 이 처음 두 번 code 로 실패한다. */
async function failingTwice(name, code, act) {
  const real = fsp[name];
  let left = 2;
  const patch = (fn) => { fsp[name] = fn; syncBuiltinESMExports(); };
  patch(async (...args) => {
    if (left === 0) return real(...args);
    left -= 1;
    throw Object.assign(new Error(code), { code });
  });
  try {
    await act();
    assert.equal(left, 0);
  } finally {
    patch(real);
  }
}

test('Windows 가 잠깐 막는 EPERM · EBUSY 는 다시 해 본다: 잠그기, 잠금 풀기, 바꿔 끼우기', async () => {
  const file = path.join(tmp, 'busy', 'cart.decisions.md');
  for (const code of ['EPERM', 'EBUSY']) {
    for (const name of ['open', 'unlink']) await failingTwice(name, code, () => appendRecord(file, { command: 'add', text: `${name} ${code}` }, 5000));
    await failingTwice('rename', code, () => replaceFile(file, readFileSync(file, 'utf8'), readFileSync(file)));
  }
  assert.equal(parseDecisions(readFileSync(file, 'utf8')).size, 4);
  assert.deepEqual(readdirSync(path.dirname(file)), ['cart.decisions.md']);
});

// ---- 통째로 바꾸기 ----

test('replaceFile: 그 사이에 바뀐 파일은 바꾸지 않고, 실패하면 임시 파일을 남기지 않는다', async () => {
  const dir = path.join(tmp, 'replace');
  const file = write(path.join(dir, 'a.md'), '처음');
  const seen = readFileSync(file);
  appendFileSync(file, ' + 편집기가 저장한 글');
  await assert.rejects(replaceFile(file, '새 글', seen), /a\.md: 그 사이에 바뀌었다\. 다시 돌린다/);
  assert.equal(readFileSync(file, 'utf8'), '처음 + 편집기가 저장한 글');
  await assert.rejects(replaceFile(file, '새 글', null), /그 사이에 바뀌었다/); // 없던 파일이 생겼다
  await assert.rejects(failingTwice('rename', 'EACCES', () => replaceFile(file, '새 글', readFileSync(file))), /EACCES/);
  assert.equal(readFileSync(file, 'utf8'), '처음 + 편집기가 저장한 글');
  assert.deepEqual(readdirSync(dir), ['a.md']);
  await replaceFile(file, '새 글', readFileSync(file));
  assert.equal(readFileSync(file, 'utf8'), '새 글');
  const { writeFile } = fsp;
  try {
    fsp.writeFile = async (...args) => { await writeFile(...args); unlinkSync(file); };
    syncBuiltinESMExports();
    await assert.rejects(replaceFile(file, '셋째 글', readFileSync(file)), /그 사이에 바뀌었다/); // 임시 파일을 쓰는 동안 지워졌다
  } finally {
    fsp.writeFile = writeFile;
    syncBuiltinESMExports();
  }
  assert.deepEqual(readdirSync(dir), []);
});

test('replaceFile: 심링크는 그대로 두고 가리키는 파일을 바꾼다', async () => {
  const [link, file] = ['link.md', 'real/a.md'].map((name) => write(path.join(tmp, 'linked', name), '처음'));
  const { realpath } = fsp;
  try {
    fsp.realpath = async () => file; // Windows 는 권한이 있어야 파일 심링크를 만든다. 가리키는 곳만 흉내 낸다
    syncBuiltinESMExports();
    await replaceFile(link, '새 글', readFileSync(link));
  } finally {
    fsp.realpath = realpath;
    syncBuiltinESMExports();
  }
  assert.equal(readFileSync(file, 'utf8'), '새 글');
  assert.equal(readFileSync(link, 'utf8'), '처음');
});

test('실행: 쓰는 도중에 죽어도 진행 파일은 그대로이고, 첫 결정 기록은 생기지 않는다. 다음 실행이 이어서 한다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${'- 손으로 쓴 줄\n'.repeat(500)}`);
  const before = readFileSync(progress);
  const hook = write(path.join(shop.root, 'die.cjs'), `
    const fsp = require('node:fs/promises');
    fsp.writeFile = async (file, text) => {
      require('node:fs').writeFileSync(file, Buffer.from(text).subarray(0, 100));
      process.kill(process.pid, 'SIGKILL');
      await new Promise(() => {});
    };
    require('node:module').syncBuiltinESMExports();`);
  const lock = shop.at('cart.decisions.lock');
  for (const args of [['add', 'cart', 'x'], ['export', 'cart']]) {
    assert.notEqual(shop.runWith({ node: ['-r', hook] }, ...args).rc, 0);
    assert.deepEqual(readFileSync(progress), before);
    assert.equal(existsSync(shop.file), false);
    unlinkSync(lock); // 남은 잠금은 사람이 지운다
  }
  assert.equal(shop.run('add', 'cart', 'x').rc, 0);
  assert.equal(shop.run('export', 'cart').rc, 0);
  assert.deepEqual(readdirSync(shop.tracks).sort(), ['cart.decisions.md', 'cart.progress.md']); // 남은 임시 파일도 치운다
});

test('실행: export 도 트랙을 잠근다. 잠금을 풀 때까지 기다린다', async () => {
  const shop = cartShop();
  const lock = write(shop.at('cart.decisions.lock'), 'PID 4242\n');
  const child = spawn(process.execPath, [SCRIPT, 'export', 'cart'], { cwd: shop.root, env: { ...process.env, SESSION_KIT_CONFIG: path.join(shop.root, 'config.json') }, windowsHide: true });
  const closed = new Promise((resolve) => child.on('close', resolve));
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.equal(readFileSync(shop.at('cart.progress.md'), 'utf8'), '## 결정 기록\n');
  unlinkSync(lock);
  assert.equal(await closed, 0);
  assert.ok(readFileSync(shop.at('cart.progress.md'), 'utf8').includes('- 없음'));
});

// ---- 표시 구역 ----

const START = '<!-- decide:start — decide.mjs export 가 만든다. 직접 고치지 않는다 -->';
const END = '<!-- decide:end -->';
const RECORD = [
  '# cart 결정 기록', '',
  '- Q1 · 2026-01-02 14:03 — 쿠폰을 한 번에 여러 장 쓸 수 있나?',
  '- Q2 · 2026-01-02 14:04 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다',
  '- D2 · 2026-01-02 15:00 — 쿠폰 칸은 결제 화면에 둔다',
  '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 장바구니로 옮길까?',
  '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
  '- Q4 · 2026-01-03 09:20 — 배포해도 되나?', '',
].join('\n');
const ZONE = [
  START,
  '- D1 · 2026-01-02 — 한 장만 쓴다 (Q1: 쿠폰을 한 번에 여러 장 쓸 수 있나?)',
  '- D2 · 2026-01-02 — 쿠폰 칸은 결제 화면에 둔다 (D3 이 대체함)',
  '- D3 · 2026-01-03 — 쿠폰 칸은 장바구니에 둔다 (Q3: 쿠폰 칸을 장바구니로 옮길까?)',
  '- Q2 · 2026-01-02 — 환불 응답에 주문 번호를 넣어 주나? (결제팀의 답을 기다림)',
  '- Q4 · 2026-01-03 — 배포해도 되나? (사용자의 답을 기다림)',
  END,
];
const COUNT = '결정 3 (대체됨 1) · 열린 질문 2 · 열린 이슈 0';
const oldTime = new Date(2020, 0, 1);

test('zoneLines: 결정 다음에 열린 질문. 기록이 없으면 「없음」, 답이면서 대체된 결정은 둘 다 적는다', () => {
  assert.deepEqual(zoneLines(parseDecisions(RECORD)), ZONE.slice(1, -1));
  assert.deepEqual(zoneLines(new Map()), ['- 없음']);
  const both = parseDecisions('- Q1 · 2026-01-02 09:00 — a\n- D1 · 2026-01-02 09:00 · Q1 의 답 — b\n- D2 · 2026-01-03 09:00 · D1 대체 — c\n');
  assert.equal(zoneLines(both)[0], '- D1 · 2026-01-02 — b (Q1: a) (D2 이 대체함)');
});

test('withZone: 짝이 맞지 않거나 둘 이상이면 거절한다. 줄 가운데의 표시는 구역이 아니다', () => {
  const doc = (...lines) => ['## 결정 기록', ...lines, ''].join('\n');
  for (const lines of [[START], [END], [START, END, START, END], [START, START, END], [END, START]]) {
    assert.throws(() => withZone(doc(...lines), ['- 없음']), /표시 구역이 하나가 아니다/, lines.join());
  }
  const quoted = [`- D1 · 2026-01-02 — \`${START}\` 줄을 쓴다`, `- D2 · 2026-01-02 — ${END} 도 쓴다`];
  const once = withZone(doc('', '옛 기록'), quoted);
  assert.equal(once, doc('', START, ...quoted, END, '', '옛 기록'));
  assert.equal(withZone(once, quoted), once);
  assert.equal(withZone('# x\n\n### 결정 기록\n', ['- 없음']), null);
  assert.equal(withZone('## 결정 기록', ['- 없음']), ['## 결정 기록', '', START, '- 없음', END].join('\n'));
});

test('withZone: 코드 블록에 예시로 적은 제목과 구역은 그대로 두고, 진짜 제목 아래에 넣는다', () => {
  for (const [open, close] of [['```md', '```'], ['~~~', '~~~~']]) {
    const example = ['# x', '', open, '## 결정 기록', '', START, '- D9 · 예시 줄', END, close, ''];
    const once = withZone([...example, '## 결정 기록', '', '옛 기록', ''].join('\r\n'), ['- 없음']);
    assert.equal(once, [...example, '## 결정 기록', '', START, '- 없음', END, '', '옛 기록', ''].join('\r\n'));
    assert.equal(withZone(once, ['- 없음']), once);
    assert.equal(withZone(example.join('\n'), ['- 없음']), null);
  }
});

test('실행: export 는 구역 밖의 바이트를 바꾸지 않고, 두 번째에는 파일을 쓰지 않는다 — BOM · CRLF · 옛 기록', () => {
  const shop = cartShop();
  write(shop.file, RECORD);
  const progress = shop.at('cart.progress.md');
  const before = '\uFEFF# cart — 진행 파일  \r\n\r\n## 결정 기록\r\n';
  const after = '\r\n- 2026-01-01 T1 — 손으로 쓴 옛 기록\r\n섞인 줄 끝\n\r\n## 막힘\r\n끝에 줄바꿈 없음';
  write(progress, before + after);
  const first = shop.run('export', 'cart');
  assert.equal(first.out, `바꿈: ${progress}\n${COUNT}\n`);
  assert.equal(first.rc, 0);
  assert.deepEqual(readFileSync(progress), Buffer.from(`${before}\r\n${ZONE.join('\r\n')}\r\n${after}`));

  utimesSync(progress, oldTime, oldTime);
  assert.equal(shop.run('export', 'cart').out, `그대로: ${progress}\n${COUNT}\n`);
  assert.equal(statSync(progress).mtimeMs, oldTime.getTime());

  shop.run('answer', 'cart', 'Q4', '한다'); // 구역만 다시 만든다
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${progress}\n결정 4 (대체됨 1) · 열린 질문 1 · 열린 이슈 0\n`);
  const text = readFileSync(progress, 'utf8');
  assert.ok(text.startsWith(`${before}\r\n${START}\r\n`));
  assert.ok(text.endsWith(`${END}\r\n${after}`));
});

test('실행: 결정 기록이 없는 트랙의 export 는 「없음」', () => {
  const shop = cartShop();
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${shop.at('cart.progress.md')}\n결정 0 (대체됨 0) · 열린 질문 0 · 열린 이슈 0\n`);
  assert.ok(readFileSync(shop.at('cart.progress.md'), 'utf8').includes(`${START}\n- 없음\n${END}`));
});

test('실행: 결정 기록이 없는데 표시 구역에 기록이 있으면 export 를 거절한다. 닫은 트랙의 사본을 비우지 않는다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다\. 이미 닫은 트랙인지 확인한다/, [progress]);
  write(progress, ['## 결정 기록', '', START, '', '- 없음', END, ''].join('\r\n'));
  assert.equal(shop.run('export', 'cart').rc, 0);
  write(progress, `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  write(shop.file, '# cart 결정 기록\n'); // 파일이 있으면 그것이 원본이다
  assert.equal(shop.run('export', 'cart').rc, 0);
  assert.ok(readFileSync(progress, 'utf8').includes(`${START}\n- 없음\n${END}`));
  unlinkSync(shop.file);
  mkdirSync(shop.file); // 읽지 못한 기록을 없는 기록으로 보지 않는다
  exportRefuses(shop, 'cart', /EISDIR/, [progress]);
});

test('실행: 닫은 트랙에는 첫 기록도 적지 않는다. 새 기록이 생기면 다음 export 가 사본을 덮는다', () => {
  const shop = cartShop();
  const progress = write(shop.at('cart.progress.md'), `## 결정 기록\n\n${ZONE.join('\n')}\n`);
  const before = readFileSync(progress);
  for (const args of [['add', 'cart', 'x'], ['ask', 'cart', 'x'], ['issue', 'cart', 'x']]) {
    refuses(shop, args, /^ERROR: .*cart\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다\. 이미 닫은 트랙인지 확인한다/);
    assert.deepEqual(readFileSync(progress), before);
    assert.deepEqual(readdirSync(shop.tracks), ['cart.progress.md']); // 기록도 잠금도 없다
  }
  write(shop.at('done/cart.decisions.md'), RECORD); // 같은 이름을 새 트랙이 다시 쓴다
  write(progress, ['## 결정 기록', '', START, '- 없음', END, ''].join('\n'));
  assert.equal(shop.run('add', 'cart', 'x').rc, 0);
  writeFileSync(progress, before);
  assert.equal(shop.run('ask', 'cart', 'y').rc, 0); // 기록이 이미 있으면 진행 파일을 보지 않는다
});

test('실행: 진행 파일을 하나로 정하지 못하거나 읽지 못하면 첫 기록을 막지 않는다. export 는 거절한다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const closed = `${meta({ 브랜치: 'feat/x' })}\n## 결정 기록\n\n${ZONE.join('\n')}\n`;
  const setups = {
    none: () => {},
    two: (plans) => ['a', 'b'].forEach((name) => write(path.join(plans, `${name}.progress.md`), closed.replace('feat/x', 'feat/two'))),
    broken: (plans) => mkdirSync(path.join(plans, 'broken.progress.md'), { recursive: true }),
  };
  for (const [track, setup] of Object.entries(setups)) {
    setup(path.join(shop.worktree('shop-web', track, `feat/${track}`), 'docs', 'plans'));
    assert.equal(shop.run('add', track, 'x').rc, 0, track);
    exportRefuses(shop, track, /진행 파일이 하나가 아니다|읽지 못한 진행 파일이 있어/, []);
  }
});

/** 거절: export 가 어느 파일도 바꾸지 않는다. */
function exportRefuses(shop, track, why, files) {
  const before = files.map((f) => readFileSync(f));
  const { out, rc } = shop.run('export', track);
  assert.match(out, why);
  assert.equal(rc, 1);
  assert.deepEqual(files.map((f) => readFileSync(f)), before);
}

test('실행: export 거절 — 제목이 없다, 구역이 깨졌다, UTF-8 이 아니다, 진행 파일이 없다', () => {
  const shop = cartShop();
  const progress = shop.at('cart.progress.md');
  write(progress, '# cart\n');
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: `## 결정 기록` 제목이 없다\n$/, [progress]);
  write(progress, `## 결정 기록\n\n${START}\n`);
  exportRefuses(shop, 'cart', /^ERROR: .*cart\.progress\.md: 표시 구역이 하나가 아니다/, [progress]);
  write(progress, Buffer.concat([Buffer.from('## 결정 기록\n\n'), Buffer.from([0xb0, 0xa1, 0x0a])])); // CP949 「가」
  exportRefuses(shop, 'cart', /UTF-8 파일이 아니다/, [progress]);
  write(shop.at('gone.decisions.md'), RECORD);
  exportRefuses(shop, 'gone', /진행 파일이 하나가 아니다\(0개\)/, []);
  mkdirSync(shop.at('gone.progress.md')); // 읽지 못한다
  exportRefuses(shop, 'gone', /읽지 못한 진행 파일이 있어 이 트랙의 것이 하나인지 모른다: .*gone\.progress\.md: EISDIR/, []);
});

const meta = (rows) => ['## 메타', '', '| 항목 | 값 |', '| - | - |', ...Object.entries(rows).map(([k, v]) => `| ${k} | ${v} |`), '', '## 결정 기록', ''].join('\n');

test('실행: 워크트리 트랙은 「브랜치」가 맞는 진행 파일만 고친다. 모든 쪽을 합쳐 하나여야 한다', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  const web = shop.worktree('shop-web', 'cart', 'feat/cart');
  const api = shop.worktree('shop-api', 'cart', 'feat/cart');
  const old = write(path.join(web, 'docs', 'plans', 'old.progress.md'), meta({ 브랜치: 'feat/old' }));
  const solo = write(shop.at('cart.progress.md'), meta({ 종류: '협의' })); // 워크트리가 있는 트랙은 이 파일을 쓰지 않는다
  write(shop.at('cart.decisions.md'), RECORD);
  exportRefuses(shop, 'cart', /진행 파일이 하나가 아니다\(0개\)/, [old, solo]);
  const mine = write(path.join(api, 'docs', 'plans', 'cart.progress.md'), meta({ 브랜치: '`feat/cart`' }));
  const broken = path.join(web, 'docs', 'plans', 'x.progress.md');
  mkdirSync(broken); // 이 트랙의 것일 수 있다
  exportRefuses(shop, 'cart', /읽지 못한 진행 파일이 있어/, [mine]);
  rmSync(broken, { recursive: true });
  const others = [old, solo].map((f) => readFileSync(f));
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${mine}\n${COUNT}\n`);
  assert.ok(readFileSync(mine, 'utf8').includes(ZONE.join('\n')));
  assert.deepEqual([old, solo].map((f) => readFileSync(f)), others);
  const twin = write(path.join(web, 'docs', 'plans', 'cart.progress.md'), meta({ 브랜치: 'feat/cart' }));
  const { out, rc } = shop.run('export', 'cart');
  assert.match(out, /진행 파일이 하나가 아니다\(2개\)/);
  assert.ok(out.includes(mine) && out.includes(twin));
  assert.equal(rc, 1);
});

test('실행: 종류를 「메타」에 적은 기획 트랙도 기획 문서를 고친다. 문서는 진행 파일이 있는 워크트리에서 찾는다', () => {
  const shop = makeShop({ web: 'shop-web', api: 'shop-api' });
  const web = shop.worktree('shop-web', 'search', 'docs/search');
  const api = shop.worktree('shop-api', 'search', 'docs/search');
  write(shop.at('search.decisions.md'), RECORD);
  const [other, doc] = [web, api].map((dir) => write(path.join(dir, 'docs', 'plans', 'search.md'), `${START}\n${END}\n`));
  const progress = write(path.join(api, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/search', 종류: '기획', '기획 문서': 'docs/plans/search.md' }));
  assert.equal(shop.run('export', 'search').out, `바꿈: ${progress}\n바꿈: ${doc}\n${COUNT}\n`);
  assert.equal(readFileSync(doc, 'utf8'), `${ZONE.join('\n')}\n`);
  assert.equal(readFileSync(other, 'utf8'), `${START}\n${END}\n`);
});

test('실행: 기획 문서가 레포 밖이거나 둘이거나, 닫은 트랙의 사본이면 거절한다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const dir = shop.worktree('shop-web', 'plan-search', 'docs/plan-search');
  const zone = `${START}\n- 남의 줄\n${END}\n`;
  const outside = write(path.join(shop.root, 'other', 'note.md'), zone);
  const inside = write(path.join(dir, 'docs', 'plans', 'search.md'), zone);
  const second = write(path.join(dir, 'docs', 'plans', 'more.md'), zone);
  symlinkSync(path.join(shop.root, 'other'), path.join(dir, 'link'), 'junction');
  write(path.join(dir, 'docs', 'plans', 'search.progress.md'), `${meta({ 브랜치: 'docs/plan-search', '기획 문서': '없는.md' })}\n## 결정 기록\n\n${zone}`);
  refuses({ ...shop, file: shop.at('plan-search.decisions.md') }, ['add', 'plan-search', 'x'], /search\.progress\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/); // 기획 문서를 못 읽어도 진행 파일의 사본은 지킨다
  const refusesDoc = (value, why) => {
    const progress = write(path.join(dir, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/plan-search', '기획 문서': value }));
    exportRefuses(shop, 'plan-search', why, [progress, outside, inside, second]);
  };
  refusesDoc('`docs/plans/search.md`', /search\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/);
  refuses({ ...shop, file: shop.at('plan-search.decisions.md') }, ['add', 'plan-search', 'x'], /search\.md: 결정 기록이 없는데 표시 구역에 기록이 있다/);
  write(shop.at('plan-search.decisions.md'), RECORD);
  for (const value of ['`../other/note.md`', '`link/note.md`']) refusesDoc(value, /^ERROR: 「메타」의 `기획 문서`: 레포 밖의 파일이다: .*note\.md\n$/);
  for (const value of ['`docs/plans/search.md` · `docs/plans/more.md`', 'docs/plans/search.md, docs/plans/more.md']) refusesDoc(value, /문서가 하나가 아니다: docs\/plans\/search\.md, docs\/plans\/more\.md\. 정본 하나만 적는다/);
  write(path.join(dir, 'docs', 'plans', 'search.progress.md'), meta({ 브랜치: 'docs/plan-search', '기획 문서': '`docs/plans/search.md` 의 `5. 결정` 절' }));
  assert.equal(shop.run('export', 'plan-search').rc, 0); // 파일이 아닌 백틱은 세지 않는다
  assert.ok(readFileSync(inside, 'utf8').startsWith(ZONE.join('\n')));
});

test('실행: 기획 트랙은 기획 문서의 구역도 고친다. 코드 트랙의 `기획 문서` 행이 가리키는 파일은 바꾸지 않는다', () => {
  const shop = makeShop({ web: 'shop-web' });
  const at = (suffix, branch, rows) => {
    const dir = shop.worktree('shop-web', suffix, branch);
    write(shop.at(`${suffix}.decisions.md`), RECORD);
    return {
      progress: write(path.join(dir, 'docs', 'plans', `${suffix}.progress.md`), meta({ 브랜치: branch, ...rows })),
      doc: write(path.join(dir, 'docs', 'plans', 'search.md'), `# 기획\n\n## 5. 결정\n\n${START}\n${END}\n`),
    };
  };
  const row = { '기획 문서': '`docs/plans/search.md` — 이 트랙의 정본' };
  const code = at('cart', 'feat/cart', row);
  const untouched = readFileSync(code.doc);
  assert.equal(shop.run('export', 'cart').out, `바꿈: ${code.progress}\n${COUNT}\n`);
  assert.deepEqual(readFileSync(code.doc), untouched);

  const plan = at('plan-search', 'docs/plan-search', row); // 종류는 폴더 접미사로 정해진다
  assert.equal(shop.run('export', 'plan-search').out, `바꿈: ${plan.progress}\n바꿈: ${plan.doc}\n${COUNT}\n`);
  assert.equal(readFileSync(plan.doc, 'utf8'), `# 기획\n\n## 5. 결정\n\n${ZONE.join('\n')}\n`);

  const table = write(plan.doc, '# 기획\n\n## 결정 기록\n\n| D번호 | 질문 |\n'); // 옛 결정 표를 쓰는 기획 문서
  assert.equal(shop.run('export', 'plan-search').out, `그대로: ${plan.progress}\n${COUNT}\n`);
  assert.equal(readFileSync(table, 'utf8'), '# 기획\n\n## 결정 기록\n\n| D번호 | 질문 |\n');

  // 기획 문서를 읽지 못하면 진행 파일도 쓰지 않는다
  unlinkSync(plan.doc);
  write(plan.progress, meta({ 브랜치: 'docs/plan-search', ...row }));
  exportRefuses(shop, 'plan-search', /^ERROR: 「메타」의 `기획 문서`: ENOENT.*search\.md/, [plan.progress]);
  write(plan.progress, meta({ 브랜치: 'docs/plan-search', '기획 문서': '없음' }));
  assert.equal(shop.run('export', 'plan-search').rc, 0);
});
