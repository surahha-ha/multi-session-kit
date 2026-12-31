import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 기대값은 docs/design-v2.md 「3. 새 결정 알림」에서 쓴다. 진짜 git 워크트리에서 훅과 decide.mjs 를 프로세스로 띄운다.

const HOOK = fileURLToPath(new URL('./new-decisions.mjs', import.meta.url));
const DECIDE = fileURLToPath(new URL('./decide.mjs', import.meta.url));

const tmp = mkdtempSync(path.join(os.tmpdir(), 'new-decisions-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

function makeRepo(dir) {
  mkdirSync(dir, { recursive: true });
  gitIn(dir, 'init', '-q', '-b', 'develop');
  gitIn(dir, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  return dir;
}

function makeWorktree(repo, dir) {
  gitIn(repo, 'worktree', 'add', '-q', '-b', `feat/${path.basename(dir)}`, dir);
  return dir;
}

// 레포와 워크트리는 모든 시험이 함께 쓴다. 기록 폴더는 시험마다 따로다.
const ROOT = path.join(tmp, 'ws');
const REPO = makeRepo(path.join(ROOT, 'shop-web'));
const CART = makeWorktree(REPO, path.join(ROOT, 'shop-web-cart'));
const ODD = makeWorktree(REPO, path.join(ROOT, 'pay-again')); // `shop-web-` 로 시작하지 않는다

let made = 0;
/** 기록 폴더가 빈 작업공간 shop. */
function makeShop() {
  const home = path.join(tmp, `home${made += 1}`);
  mkdirSync(path.join(home, 'shop', 'tracks'), { recursive: true });
  const config = path.join(home, 'config.json');
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root: ROOT, repos: [{ name: 'shop-web', side: 'web' }] } } }));
  const env = (session, project) => ({ ...process.env, SESSION_KIT_CONFIG: config, CLAUDE_CODE_SESSION_ID: session, CLAUDE_PROJECT_DIR: project });
  const file = path.join(home, 'shop', 'tracks', 'cart.decisions.md');
  const seenAt = (session) => path.join(home, 'shop', 'seen', `${session}.jsonl`);

  /** 창 session 에 사용자가 입력한다 -> { out, rc, err }. raw: 표준 입력 그대로. stdout: 표준 출력으로 줄 파일 번호. */
  const prompt = (session, { project = CART, cwd = project, input = {}, raw, stdout = 'pipe' } = {}) => {
    const stdin = raw ?? JSON.stringify({ session_id: session, transcript_path: 'x', cwd, permission_mode: 'default', hook_event_name: 'UserPromptSubmit', prompt: '이어서', ...input });
    const r = spawnSync(process.execPath, [HOOK], { cwd: tmp, env: env(undefined, project), input: stdin, stdio: ['pipe', stdout, 'pipe'], encoding: 'utf8', windowsHide: true });
    return { out: r.stdout, rc: r.status, err: r.stderr };
  };
  return {
    home,
    config,
    file,
    seenAt,
    prompt,
    /** 창 session 이 decide.mjs 를 돌린다. */
    decide: (session, ...args) => {
      const r = spawnSync(process.execPath, [DECIDE, ...args], { cwd: ROOT, env: env(session), encoding: 'utf8', windowsHide: true });
      assert.equal(r.status, 0, r.stdout + r.stderr);
    },
    /** 결정 기록에 줄을 그대로 덧붙인다. */
    record: (...lines) => appendFileSync(file, lines.map((l) => `${l}\n`).join('')),
    /** 입력 한 번에 보인 기록의 번호들. */
    shown: (session, options) => {
      const { out, rc, err } = prompt(session, options);
      assert.deepEqual([rc, err], [0, '']);
      return [...out.matchAll(/^- ([QD]\d+) /gm)].map((m) => m[1]);
    },
    /** 본 기록 파일의 줄들 -> [[트랙, 까닭, ...번호]]. */
    seen: (session) => readFileSync(seenAt(session), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l)).map((e) => [e.track, e.how, ...e.ids]),
  };
}

// ---- 한 번만 보인다 ----

test('다른 창이 적은 결정은 다음 입력에 한 번만 보인다', () => {
  const shop = makeShop();
  assert.deepEqual(shop.shown('a'), []);
  shop.decide('b', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  const { out, rc } = shop.prompt('a');
  assert.equal(rc, 0);
  assert.match(out, /^- D1 · .* — 쿠폰 칸은 장바구니에 둔다$/m);
  assert.deepEqual(shop.prompt('a'), { out: '', rc: 0, err: '' });
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'new', 'D1']]); // 새 줄이 없는 입력은 적지 않는다
});

test('자기가 적은 질문 · 답 · 결정은 자기에게 안 보이고 다른 창에는 보인다', () => {
  const shop = makeShop();
  for (const session of ['a', 'b']) assert.deepEqual(shop.shown(session), []);
  shop.decide('a', 'ask', 'cart', '쿠폰을 여러 장 쓸 수 있나?');
  assert.deepEqual(shop.shown('a'), []);
  assert.deepEqual(shop.shown('b'), ['Q1']);
  shop.decide('a', 'answer', 'cart', 'Q1', '한 장만 쓴다');
  shop.decide('a', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), []);
  assert.deepEqual(shop.shown('b'), ['D1', 'D2']);
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'own', 'Q1'], ['cart', 'own', 'D1'], ['cart', 'own', 'D2']]);
});

test('이슈는 알리지 않는다. 이슈 줄이 깨졌어도 새 결정은 알린다', () => {
  const shop = makeShop();
  assert.deepEqual(shop.shown('a'), []);
  shop.decide('b', 'issue', 'cart', '쿠폰이 두 번 빠진다 — 결제를 다시 누르면 난다');
  shop.decide('b', 'review', 'cart', 'I1', '주문 창이 보는 중이다');
  shop.decide('b', 'resolve', 'cart', 'I1', 'a1b2c3d');
  assert.deepEqual(shop.prompt('a'), { out: '', rc: 0, err: '' });
  shop.record('> I2 깨진 줄');
  shop.decide('b', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  const { out, rc, err } = shop.prompt('a');
  assert.deepEqual([rc, err], [0, '']);
  assert.match(out, /^결정 기록 · 트랙 cart · 이 창이 못 본 기록 1개 — .*\n- D1 · .* — 쿠폰 칸은 장바구니에 둔다\n$/);
});

test('번호로 센다: 남이 D4 를, 내가 D5 를 적으면 D4 만 보인다', () => {
  const shop = makeShop();
  shop.record(...[1, 2, 3].map((n) => `- D${n} · 2026-01-03 09:0${n} — 옛 결정 ${n}`));
  assert.deepEqual(shop.shown('a'), ['D1', 'D2', 'D3']);
  shop.decide('b', 'add', 'cart', '환불은 주문 화면에서 한다');
  shop.decide('a', 'add', 'cart', '쿠폰 칸은 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), ['D4']);
  assert.deepEqual(shop.shown('a'), []);
});

test('세션마다, 트랙마다 따로 센다. 새 세션의 첫 입력에는 유효한 기록이 모두 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 결제 화면에 둔다', '- Q1 · 2026-01-03 09:02 — 환불은?');
  assert.deepEqual(shop.shown('a'), ['D1', 'Q1']);
  shop.record('- D2 · 2026-01-03 09:03 · D1 대체 — 장바구니에 둔다');
  assert.deepEqual(shop.shown('a'), ['D2']);
  assert.deepEqual(shop.shown('b'), ['Q1', 'D2']); // 대체된 D1 은 새 세션에도 안 보인다
  shop.decide('b', 'add', 'pay-again', '다시 결제한다');
  assert.deepEqual(shop.shown('a', { project: ODD }), ['D1']); // cart 의 D1 을 본 것과 섞지 않는다
});

test('결정 기록이 없을 때 시작한 세션에 뒤에 생긴 첫 기록은 new 다', () => {
  const shop = makeShop();
  assert.deepEqual(shop.prompt('a'), { out: '', rc: 0, err: '' });
  assert.deepEqual(shop.seen('a'), [['cart', 'start']]);
  shop.decide('b', 'ask', 'cart', '환불은?');
  assert.deepEqual(shop.shown('a'), ['Q1']);
  assert.deepEqual(shop.seen('a'), [['cart', 'start'], ['cart', 'new', 'Q1']]);
});

test('본 기록 파일의 읽지 못하는 줄은 건너뛰고 나머지를 센다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나', '- D2 · 2026-01-03 09:02 — 둘');
  mkdirSync(path.dirname(shop.seenAt('a')));
  writeFileSync(shop.seenAt('a'), ['{"at":"x","track":"cart","how":"start","ids":["D1"]}', 'null', '{"track":"cart"}', '{"at":"x","tr', ''].join('\n'));
  assert.deepEqual(shop.shown('a'), ['D2']);
});

// ---- 출력 ----

test('출력: 머리 줄과 기록 줄. 답에는 질문 본문을 붙이고, 답한 질문은 따로 보이지 않는다', () => {
  const shop = makeShop();
  shop.record('- Q1 · 2026-01-02 09:00 — 쿠폰을 여러 장 쓸 수 있나?', '- D1 · 2026-01-02 09:10 · Q1 의 답 — 한 장만 쓴다', '- D2 · 2026-01-02 09:20 — 쿠폰 칸은 결제 화면에 둔다');
  assert.deepEqual(shop.shown('a'), ['D1', 'D2']);
  shop.record(
    '- Q3 · 2026-01-03 09:00 — 쿠폰 칸을 어디에 두나?',
    '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다',
    '- Q4 · 2026-01-03 09:12 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
  );
  assert.equal(shop.prompt('a').out, [
    `결정 기록 · 트랙 cart · 이 창이 못 본 기록 2개 — ${shop.file.replace(/\\/g, '/')}`,
    '- D3 · 2026-01-03 09:10 · Q3 의 답 · D2 대체 — 쿠폰 칸은 장바구니에 둔다 (Q3: 쿠폰 칸을 어디에 두나?)',
    '- Q4 · 2026-01-03 09:12 · 상대 결제팀 — 환불 응답에 주문 번호를 넣어 주나?',
    '',
  ].join('\n'));
  assert.deepEqual(shop.seen('a').at(-1), ['cart', 'new', 'Q3', 'D3', 'Q4']); // 뺀 질문도 본 것이다
});

test('출력: 10개가 넘으면 최근 10개와 줄인 수. 줄인 것도 본 것이다', () => {
  const shop = makeShop();
  const lines = Array.from({ length: 12 }, (_, i) => `- D${i + 1} · 2026-01-03 09:00 — 결정 ${i + 1}`);
  shop.record(...lines.slice(0, 10));
  assert.deepEqual(shop.prompt('a').out.split('\n').slice(1), [...lines.slice(0, 10), '']); // 딱 10개는 줄이지 않는다
  shop.record(...lines.slice(10));
  const [head, cut, ...rest] = shop.prompt('b').out.split('\n');
  assert.match(head, / 12개 /);
  assert.match(cut, /^앞의 2개는 /);
  assert.deepEqual(rest, [...lines.slice(2), '']);
  assert.deepEqual(shop.shown('b'), []);
});

test('쓰는 중인 마지막 줄은 다 적힌 뒤에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  appendFileSync(shop.file, '- D2 · 2026-01-03 09:02 — 쿠폰 칸은');
  assert.deepEqual(shop.shown('a'), ['D1']);
  appendFileSync(shop.file, ' 장바구니에 둔다\n');
  assert.match(shop.prompt('a').out, /^- D2 · 2026-01-03 09:02 — 쿠폰 칸은 장바구니에 둔다$/m);
});

test('출력하지 못한 결정은 본 것으로 적지 않는다. 다음 입력에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const readOnly = openSync(shop.file, 'r');
  const { rc, err } = shop.prompt('a', { stdout: readOnly });
  closeSync(readOnly);
  assert.equal(rc, 0);
  assert.notEqual(err, '');
  assert.equal(existsSync(shop.seenAt('a')), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

// ---- 트랙 찾기 ----

test('하위 폴더에서도 찾고, 세션을 연 폴더를 지금 폴더보다 먼저 본다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const deep = path.join(CART, 'src', 'pages');
  mkdirSync(deep, { recursive: true });
  const places = [
    { project: deep },
    { project: CART, cwd: REPO }, // 원본 폴더로 옮겨 갔다
    { project: CART, cwd: ODD }, // 다른 트랙으로 옮겨 갔다
    { project: REPO, cwd: deep }, // 원본에서 연 창이 워크트리로 들어갔다
    { project: tmp, cwd: CART }, // 작업공간 밖에서 연 창
    { project: undefined, cwd: CART },
  ];
  places.forEach((place, i) => assert.deepEqual(shop.shown(`s${i}`, place), ['D1'], JSON.stringify(place)));
});

test('트랙 이름이 decide.mjs 가 받는 이름과 같다', () => {
  const shop = makeShop();
  const inner = makeWorktree(REPO, path.join(ROOT, 'more', 'shop-web-order')); // 원본 옆이 아니다
  for (const [track, dir] of [['cart', CART], ['pay-again', ODD], ['order', inner]]) {
    shop.decide('b', 'add', track, `${track} 의 결정`);
    assert.match(shop.prompt('a', { project: dir }).out, new RegExp(`^결정 기록 · 트랙 ${track} · [^]*\\n- D1 · .* — ${track} 의 결정\\n$`));
  }
  if (process.platform === 'win32') assert.deepEqual(shop.shown('c', { project: CART.toUpperCase() }), ['D1']); // 대소문자를 다르게 친 경로
});

test('.git 파일의 경로가 상대 경로여도 찾는다', () => {
  const shop = makeShop();
  const dir = makeWorktree(REPO, path.join(ROOT, 'shop-web-near'));
  const gitDir = path.join(REPO, '.git', 'worktrees', 'shop-web-near');
  shop.decide('b', 'add', 'near', '하나');
  unlinkSync(path.join(dir, '.git')); // Windows 의 git 은 이 파일을 숨긴다. 숨긴 파일은 덮어쓰지 못한다
  writeFileSync(path.join(dir, '.git'), 'gitdir: ../shop-web/.git/worktrees/shop-web-near\n'); // git 의 worktree.useRelativePaths 가 쓰는 꼴
  writeFileSync(path.join(gitDir, 'gitdir'), '../../../../shop-web-near/.git\n');
  assert.deepEqual(shop.shown('a', { project: dir }), ['D1']);
});

// ---- 조용히 넘어간다 ----

/** 종료코드 0, 표준 출력 없음. 표준 오류는 많아야 한 줄이다. */
function silent(result, what) {
  assert.deepEqual([result.rc, result.out], [0, ''], what);
  assert.match(result.err, /^(?:.+\n)?$/, what);
  return result.err;
}

test('트랙이 아닌 폴더에서는 아무것도 하지 않는다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  const outside = makeWorktree(makeRepo(path.join(tmp, 'far', 'shop-web')), path.join(tmp, 'far', 'shop-web-cart'));
  const stranger = makeWorktree(makeRepo(path.join(ROOT, 'other')), path.join(ROOT, 'other-cart'));
  const sub = path.join(ROOT, 'sub-cart');
  mkdirSync(sub);
  writeFileSync(path.join(sub, '.git'), 'gitdir: ../shop-web/.git/modules/sub-cart\n');
  for (const project of [REPO, ROOT, tmp, outside, stranger, sub, path.join(tmp, '없는 폴더')]) silent(shop.prompt('a', { project }), project);
  assert.equal(existsSync(path.dirname(shop.seenAt('a'))), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('설정 파일이 없거나 깨졌으면 까닭만 표준 오류에 쓴다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  writeFileSync(shop.config, '{ "workspaces": ');
  assert.match(silent(shop.prompt('a')), /config\.json/);
  unlinkSync(shop.config);
  assert.match(silent(shop.prompt('a')), /config\.json/);
});

test('입력이 JSON 이 아니거나 세션 id 를 파일 이름으로 쓸 수 없으면 아무것도 적지 않는다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  for (const raw of ['', '이어서', 'null']) assert.notEqual(silent(shop.prompt('a', { raw }), raw), '');
  for (const session_id of ['../x', '', undefined, 7]) assert.notEqual(silent(shop.prompt('a', { input: { session_id } }), String(session_id)), '');
  assert.equal(existsSync(path.join(shop.home, 'shop', 'x.jsonl')), false);
  assert.equal(existsSync(path.dirname(shop.seenAt('a'))), false);
});

test('결정 기록의 꼴이 틀리면 넘어가고, 고친 뒤에 보인다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나', '손으로 적은 줄');
  assert.match(silent(shop.prompt('a')), /2번째 줄/);
  assert.equal(existsSync(shop.seenAt('a')), false);
  writeFileSync(shop.file, '- D1 · 2026-01-03 09:01 — 하나\n');
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('서브에이전트에서는 보이지도 본 것으로 적지도 않는다. 부모 창이 그 결정을 본다', () => {
  const shop = makeShop();
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  assert.deepEqual(shop.prompt('a', { input: { agent_id: 'agent-1' } }), { out: '', rc: 0, err: '' });
  assert.equal(existsSync(shop.seenAt('a')), false);
  assert.deepEqual(shop.shown('a'), ['D1']);
});

test('본 기록 폴더를 만들 수 없으면: 결정이 없으면 조용하고, 있으면 보인다', () => {
  const shop = makeShop();
  writeFileSync(path.join(shop.home, 'shop', 'seen'), '폴더 자리의 파일');
  assert.notEqual(silent(shop.prompt('a')), '');
  shop.record('- D1 · 2026-01-03 09:01 — 하나');
  for (let i = 0; i < 2; i += 1) { // 본 것으로 적지 못하므로 되풀이해 보인다
    const { out, rc } = shop.prompt('a');
    assert.equal(rc, 0);
    assert.match(out, /^- D1 · 2026-01-03 09:01 — 하나$/m);
  }
});
