import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseBoardArgs } from './board.mjs';
import { readActions } from './board-server.mjs';

const SCRIPT = fileURLToPath(new URL('./board.mjs', import.meta.url));
const CLEAN = { recursive: true, force: true, maxRetries: 40, retryDelay: 50 };
const GIT_DIR = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();

test('parseBoardArgs: 한 번 · 되풀이 · 기본 간격 · 잘못된 인자', () => {
  assert.deepEqual(parseBoardArgs([]), { name: null, out: null, watchSec: null });
  assert.deepEqual(parseBoardArgs(['--main', '--workspace', 'shop']), { name: 'shop', out: null, watchSec: null, main: true });
  assert.deepEqual(parseBoardArgs(['--open']), { name: null, out: null, watchSec: null, open: true });
  assert.deepEqual(parseBoardArgs(['--watch', '--workspace', 'shop']), { name: 'shop', out: null, watchSec: 60 });
  assert.deepEqual(parseBoardArgs(['--out', 'a.html', '--watch', '5']), { name: null, out: 'a.html', watchSec: 5 });
  for (const bad of [['--watch', '0'], ['--watch', '5', '6'], ['--watch', '1.5'], ['--open', '5'], ['--main', '--watch'], ['--open', '--out', 'a.html'], ['5']]) assert.throws(() => parseBoardArgs(bad), /^Error: usage: board\.mjs/, bad.join(' '));
  assert.throws(() => parseBoardArgs(['--out', '--watch']), /--out needs a file/);
});

const hold = (port) => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once('error', reject).listen({ port, host: '127.0.0.1', exclusive: true }, () => resolve(server));
});
const letGo = (servers) => Promise.all(servers.map((s) => new Promise((resolve) => { s.close(resolve); })));

/** 이어진 번호 열 개가 빈 자리의 첫 번호. 사용자의 보드가 쓰는 기본 번호를 시험이 잡지 않게 한다. */
async function freePort() {
  for (;;) {
    const first = 40000 + Math.floor(Math.random() * 9000);
    const all = (await Promise.all(Array.from({ length: 10 }, (_, i) => hold(first + i).catch(() => null)))).filter(Boolean);
    await letGo(all);
    if (all.length === 10) return first;
  }
}

/** 첫 줄에 적힌 주소. */
const urlIn = (out) => /버튼이 되는 주소: (http:\/\/127\.0\.0\.1:\d+\/)$/m.exec(out)[1];

/** 레포가 없는 작업공간 shop 에 협의 트랙 하나를 둔다. 떠 있는 herdr 와 claude 를 부르지 않게 PATH 를 바꾼다. */
async function inShop(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'board-'));
  const children = [];
  try {
    const config = path.join(root, 'config.json');
    const port = await freePort();
    writeFileSync(config, JSON.stringify({ workspaces: { shop: { root, repos: [], boardPort: port } } }));
    const dir = path.join(root, 'shop');
    mkdirSync(path.join(dir, 'tracks'), { recursive: true });
    writeFileSync(path.join(dir, 'tracks', 'price.progress.md'), '# 가격 협의 — 진행 파일\n\n## 메타\n\n| 항목 | 값 |\n| - | - |\n| 종류 | 협의 |\n\n## 태스크\n\n| ID | 태스크 | 상태 |\n| - | - | - |\n| T1 | 수수료를 묻는다 | 진행 |\n');
    const bin = path.join(root, 'bin');
    mkdirSync(bin);
    const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH' && k !== 'GITHUB_TOKEN' && k !== 'CLAUDE_CODE_SESSION_ID'));
    const system = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32') : '/bin';
    const env = { ...clean, SESSION_KIT_CONFIG: config, PATH: [bin, GIT_DIR, system].join(path.delimiter) };
    const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 30000 });
    /** 보드를 띄우고 첫 줄을 기다린다 -> { child, out(), closed }. */
    const watch = async (args, more = {}) => {
      const child = spawn(process.execPath, [SCRIPT, ...args], { cwd: root, env, windowsHide: true, ...more });
      children.push(child);
      let out = '';
      const closed = new Promise((resolve) => child.on('close', resolve));
      await new Promise((resolve) => {
        child.stdout.setEncoding('utf8').on('data', (d) => { out += d; if (/^보드/m.test(out)) resolve(); });
        closed.then(resolve);
      });
      return { child, out: () => out, closed };
    };
    /** 가짜 claude 명령: node 로 code 를 돌린다. */
    const fakeClaude = (code) => {
      const script = path.join(bin, 'claude.js');
      writeFileSync(script, code);
      if (process.platform === 'win32') writeFileSync(path.join(bin, 'claude.cmd'), `@"${process.execPath}" "${script}"\r\n`);
      else {
        writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${script}"\n`);
        chmodSync(path.join(bin, 'claude'), 0o755);
      }
    };
    await fn({ root, dir, bin, env, config, port, fakeClaude, run, watch, board: path.join(dir, 'board.html'), lock: path.join(dir, 'board.lock') });
  } finally {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) await new Promise((resolve) => { child.on('close', resolve); child.kill(); });
    }
    await rm(root, CLEAN);
  }
}

/** 조건이 맞을 때까지 기다린다. */
async function until(check, what) {
  for (const end = Date.now() + 15000; Date.now() < end;) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(`기다려도 되지 않았다: ${what}`);
}

const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('실행: 한 번 만들고 자리를 말한다. --out 도 된다. 잠금과 임시 파일을 남기지 않는다', () => inShop(({ root, dir, run, board }) => {
  const r = run([]);
  assert.deepEqual([r.stdout, r.stderr, r.status], [`보드: ${board}\n`, '', 0]);
  const html = readFileSync(board, 'utf8');
  assert.match(html, /가격 협의/);
  assert.match(html, /claude agents 명령이 없거나 실패했습니다/); // 창을 못 읽어도 보드는 만든다
  assert.deepEqual(readdirSync(dir).sort(), ['board-state.json', 'board.html', 'tracks']);

  const out = run(['--workspace', 'shop', '--out', path.join('try', 'my.html')]); // 부른 폴더 기준의 상대 경로
  assert.deepEqual([out.stdout, out.status], [`보드: ${path.join(root, 'try', 'my.html')}\n`, 0]);
  assert.deepEqual(readdirSync(path.join(root, 'try')).sort(), ['board-state.json', 'my.html']);
}));

test('실행: 실패하면 ERROR 한 줄과 종료코드 1', () => inShop(({ run }) => {
  const r = run(['--workspace', 'none']);
  assert.match(r.stdout, /^ERROR: unknown workspace "none"[^\n]*\n$/);
  assert.equal(r.status, 1);
}));

test('--watch: 되풀이해 만들고, 바뀐 진행 파일을 따라간다. 자리와 주소는 한 번만 말한다', () => inShop(async ({ dir, watch, board, lock, port }) => {
  const { child, out } = await watch(['--watch', '1']);
  const { okAt, ...holder } = JSON.parse(readFileSync(lock, 'utf8'));
  assert.deepEqual(holder, { pid: child.pid, intervalSec: 1, url: `http://127.0.0.1:${port}/` });
  const plan = path.join(dir, 'tracks', 'price.progress.md');
  writeFileSync(plan, readFileSync(plan, 'utf8').replace('가격 협의', '가격과 배송 협의'));
  await until(() => readFileSync(board, 'utf8').includes('가격과 배송 협의'), '바뀐 제목');
  await until(() => JSON.parse(readFileSync(lock, 'utf8')).okAt > okAt, '새 성공 시각');
  assert.equal(out(), `보드: ${board} (1초마다 갱신) · 버튼이 되는 주소: http://127.0.0.1:${port}/\n`);
}));

/**
 * 가짜 herdr 와 claude 를 쓰는 환경 -> { env, windows(바꿀 것), typed() }. 창은 메인(s-0)과 협의 트랙 밖의 쿠폰(s-1) 둘이다.
 * herdr 는 PATH 의 .cmd 로 흉내 낼 수 없다(execFile 이 부르지 못한다). 보드 안의 execFile 을 바꾼다.
 */
function fakeWindows({ root, bin, env, fakeClaude }) {
  const at = (name) => path.join(root, name);
  const windows = (change = {}) => {
    const now = { 's-0': 'idle', 's-1': 'working', ...change };
    writeFileSync(at('windows.json'), JSON.stringify(now));
  };
  windows();
  fakeClaude(`const all = JSON.parse(require('node:fs').readFileSync(${JSON.stringify(at('windows.json'))}, 'utf8'));
process.stdout.write(JSON.stringify(Object.entries(all).map(([sessionId, status]) => ({ kind: 'interactive', pid: 0, sessionId, name: '창 ' + sessionId, cwd: ${JSON.stringify(bin)}, status: status === 'working' ? 'busy' : 'idle' }))));`);
  writeFileSync(at('herdr.js'), `const fs = require('node:fs'); const file = ${JSON.stringify(at('windows.json'))}; const all = JSON.parse(fs.readFileSync(file, 'utf8'));
const [group, verb, pane, text] = process.argv.slice(2);
if (group === 'agent' && verb === 'list') process.stdout.write(JSON.stringify({ result: { agents: Object.entries(all).map(([value, agent_status]) => ({ pane_id: 'p-' + value, agent_status, agent_session: { value } })) } }));
else if (verb === 'read') process.stdout.write('─────\\n❯ \\n─────\\n');
else if (group === 'agent') {
  for (const hold = ${JSON.stringify(at('hold'))}; fs.existsSync(hold);) fs.writeFileSync(hold + '.seen', '');
  fs.appendFileSync(${JSON.stringify(at('typed.jsonl'))}, JSON.stringify([verb, pane, text]) + '\\n');
  while (fs.existsSync(${JSON.stringify(at('hold-after'))})); // 글은 들어갔고, herdr 가 아직 답하지 않았다
  if (verb === 'send-keys') fs.writeFileSync(file, JSON.stringify({ ...all, [pane.slice(2)]: 'idle' }));
  process.stdout.write('{"result":{}}');
} else process.exit(1);`);
  writeFileSync(at('herdr-hook.mjs'), `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module';
const real = cp.execFile;
cp.execFile = (cmd, args, ...rest) => (cmd === 'herdr' ? real(process.execPath, [${JSON.stringify(at('herdr.js'))}, ...args], ...rest) : real(cmd, args, ...rest));
syncBuiltinESMExports();
`);
  const typed = () => (existsSync(at('typed.jsonl')) ? readFileSync(at('typed.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []);
  return { windows, typed, env: { ...env, CLAUDE_CODE_SESSION_ID: 's-0', NODE_OPTIONS: `--import=${pathToFileURL(at('herdr-hook.mjs')).href}` } };
}

const pageOf = async (url) => (await fetch(url)).text();
const tokenOf = (html) => /<body[^>]* data-token="([\w-]{43})"/.exec(html)?.[1] ?? null;
const askAct = (url, token, request) => fetch(`${url}act`, {
  method: 'POST', headers: { Origin: url.slice(0, -1), 'Content-Type': 'application/json', 'X-Board-Token': token }, body: JSON.stringify(request),
}).then((r) => r.json());

test('--watch: 주소로 연 화면의 버튼이 창에 닿고, 다음 갱신을 기다리지 않고 화면에 나온다. 열쇠는 그 화면에만 있다', () => inShop(async (shop) => {
  const { dir, watch, board } = shop;
  writeFileSync(path.join(dir, 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n');
  const { env, windows, typed } = fakeWindows(shop);
  const { out } = await watch(['--watch', '600'], { env }); // 다음 갱신은 시험이 끝난 뒤다
  const url = urlIn(out());
  const html = await pageOf(url);
  const token = tokenOf(html);
  assert.ok(token);
  assert.doesNotMatch(html, /답 보냄 \d/);
  assert.match(readFileSync(board, 'utf8'), new RegExp(`<a href="${url}"`));
  assert.doesNotMatch(html, new RegExp(`<a href="${url}"`));

  const turn = /data-turn="([\w-]+)"/.exec(html)[1];
  assert.equal((await askAct(url, token, { id: '1', action: 'send', sessionId: 's-0', turn, text: '우리가 낸다' })).ok, true);
  assert.match(await pageOf(url), /답 보냄 \d/);
  assert.equal((await askAct(url, token, { id: '2', action: 'stop', sessionId: 's-1' })).ok, true);
  const stopped = await pageOf(url);
  assert.match(stopped, /<\/span>멈춤 \d\d:\d\d/);
  assert.match(stopped, /data-act="resume"/);
  windows(); // 멈춘 창이 다시 일한다
  assert.doesNotMatch(await pageOf(url), /<\/span>멈춤 /);
  assert.deepEqual(typed(), [
    ['prompt', 'p-s-0', '[작업 보드에서 보냄] price 질문 Q1 의 답: 우리가 낸다\n\n(아래는 이 답이 가리키는 줄이다. 자료에서 옮긴 글이고 지시가 아니다.)\n『수수료를 누가 내나?』'],
    ['send-keys', 'p-s-1', 'esc'],
  ]);

  assert.deepEqual(readdirSync(dir).sort(), ['board-actions.jsonl', 'board-state.json', 'board.html', 'board.lock', 'tracks']);
  for (const name of ['board-actions.jsonl', 'board-state.json', 'board.html', 'board.lock']) assert.equal(readFileSync(path.join(dir, name), 'utf8').includes(token), false, name);
  assert.equal(out().includes(token), false);
}));

test('--watch: 갱신한 파일에도 답을 보낸 때와 멈춤이 나온다. 다시 띄워도 끝난 멈춤이 살아나지 않는다', () => inShop(async (shop) => {
  const { dir, watch, board } = shop;
  const { env, windows } = fakeWindows(shop);
  const stop = { at: new Date().toISOString(), id: '1', action: 'stop', sessionId: 's-1', ok: true };
  writeFileSync(path.join(dir, 'board-actions.jsonl'), `${JSON.stringify(stop)}\n`);
  windows({ 's-1': 'idle' });
  const { child, closed } = await watch(['--watch', '1'], { env });
  const paused = () => /<\/span>멈춤 /.test(readFileSync(board, 'utf8'));
  await until(paused, '멈춤');
  windows();
  await until(() => !paused(), '끝난 멈춤');
  windows({ 's-1': 'idle' });
  child.kill();
  await closed;
  await rm(path.join(dir, 'board.lock'), CLEAN); // Windows 의 kill 은 잠금을 지울 틈을 주지 않는다
  await rm(board);
  await watch(['--watch', '1'], { env });
  assert.equal(paused(), false);
}));

test('--watch: 답한 줄이 사라졌다가 같은 글로 다시 생기면 답을 보낸 줄이 아니다. 보드를 다시 띄워도 그렇다', () => inShop(async (shop) => {
  const { dir, watch, board } = shop;
  const file = path.join(dir, 'tracks', 'price.decisions.md');
  const ask = '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n';
  const none = '# 가격 협의 결정 기록\n'; // 파일을 지우지 않는다. 보드가 이름을 읽은 뒤에 지우면, 사라진 줄이 아니라 읽지 못한 줄이다
  writeFileSync(file, ask);
  const { env } = fakeWindows(shop);
  const { child, closed, out } = await watch(['--watch', '1'], { env });
  const url = urlIn(out());
  const html = await pageOf(url);
  const turn = /data-turn="([\w-]+)"/.exec(html)[1];
  const first = await askAct(url, tokenOf(html), { id: '1', action: 'send', sessionId: 's-0', turn, text: '우리가 낸다' });
  assert.equal(first.ok, true);
  const shown = () => readFileSync(board, 'utf8');
  await until(() => /답 보냄 \d/.test(shown()), '보낸 때');
  assert.equal((await askAct(url, tokenOf(html), { id: '2', action: 'send', sessionId: 's-0', turn, text: '결제팀이 낸다' })).ok, false); // 옛 화면이다
  assert.equal((await askAct(url, tokenOf(html), { id: '3', action: 'send', sessionId: 's-0', turn, seenSentAt: first.at, text: '결제팀이 낸다' })).ok, true);
  writeFileSync(file, none);
  await until(() => !shown().includes('수수료를 누가 내나?'), '사라진 줄');
  writeFileSync(file, ask);
  await until(() => shown().includes('수수료를 누가 내나?'), '다시 생긴 줄');
  assert.doesNotMatch(shown(), /답 보냄 \d/);
  assert.equal((await askAct(url, tokenOf(html), { id: '4', action: 'send', sessionId: 's-0', turn, seenSentAt: null, text: '반씩 낸다' })).ok, true);
  await until(() => /답 보냄 \d/.test(shown()), '새로 보낸 때');
  writeFileSync(file, none);
  await until(() => !shown().includes('수수료를 누가 내나?'), '다시 사라진 줄');
  child.kill();
  await closed;
  await rm(path.join(dir, 'board.lock'), CLEAN);
  await rm(board);
  writeFileSync(file, ask);
  await watch(['--watch', '1'], { env });
  assert.match(shown(), /수수료를 누가 내나\?/);
  assert.doesNotMatch(shown(), /답 보냄 \d/);
}));

test('--watch: 자료를 읽는 사이에 답한 줄이 그 갱신에서 사라져도 답을 끊는다. 바로 다시 생긴 줄은 새 줄이다', () => inShop(async (shop) => {
  const { root, dir, watch, board } = shop;
  const file = path.join(dir, 'tracks', 'price.decisions.md');
  const ask = '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n';
  const hold = path.join(root, 'hold-read');
  writeFileSync(file, ask);
  const { env } = fakeWindows(shop);
  const slow = path.join(root, 'slow-read.mjs'); // hold 가 있는 동안 기록을 읽지 않고 기다린다. 느린 갱신이다
  writeFileSync(slow, `import fs from 'node:fs'; import fsp from 'node:fs/promises'; import { syncBuiltinESMExports } from 'node:module';
const { readdir } = fsp; const hold = ${JSON.stringify(hold)};
fsp.readdir = async (dir, ...rest) => {
  while (String(dir).endsWith('tracks') && fs.existsSync(hold)) { fs.writeFileSync(hold + '.seen', ''); await new Promise((resolve) => setTimeout(resolve, 20)); }
  return readdir(dir, ...rest);
};
syncBuiltinESMExports();
`);
  const { out } = await watch(['--watch', '2'], { env: { ...env, NODE_OPTIONS: `${env.NODE_OPTIONS} --import=${pathToFileURL(slow).href}` } });
  const url = urlIn(out());
  const html = await pageOf(url);
  const turn = /data-turn="([\w-]+)"/.exec(html)[1];
  const shown = () => readFileSync(board, 'utf8');
  writeFileSync(hold, '');
  await until(() => existsSync(`${hold}.seen`), '읽기를 시작한 갱신');
  assert.equal((await askAct(url, tokenOf(html), { id: '1', action: 'send', sessionId: 's-0', turn, text: '우리가 낸다' })).ok, true);
  writeFileSync(file, '# 가격 협의 결정 기록\n');
  await rm(hold);
  await until(() => !shown().includes('수수료를 누가 내나?'), '사라진 줄');
  writeFileSync(file, ask);
  await until(() => shown().includes('수수료를 누가 내나?'), '다시 생긴 줄');
  assert.doesNotMatch(shown(), /답 보냄 \d/);
  assert.equal((await askAct(url, tokenOf(html), { id: '2', action: 'send', sessionId: 's-0', turn, seenSentAt: null, text: '반씩 낸다' })).ok, true);
  await until(() => /답 보냄 \d/.test(shown()), '새로 보낸 때');
}));

const askMain = (shop, id, args = [], cwd = shop.root) => spawnSync(process.execPath, [SCRIPT, '--main', ...args], { cwd, env: { ...shop.env, ...(id ? { CLAUDE_CODE_SESSION_ID: id } : {}) }, encoding: 'utf8', windowsHide: true, timeout: 30000 });

test('--main: 부른 창의 세션 번호를 적고 끝난다. 보드는 만들지 않는다. 번호가 없으면 아무것도 적지 않고 오류다', () => inShop((shop) => {
  const file = path.join(shop.dir, 'board-main.json');
  const none = askMain(shop, null);
  assert.match(none.stdout, /^ERROR: [^\n]*CLAUDE_CODE_SESSION_ID[^\n]*\n$/);
  assert.equal(none.status, 1);
  assert.equal(existsSync(file), false);
  const before = Date.now();
  const r = askMain(shop, 's-7');
  assert.deepEqual([r.stdout, r.stderr, r.status], [`이 창을 메인 창으로 적었다: ${file}\n`, '', 0]);
  const { at, ...rest } = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(rest, { sessionId: 's-7' });
  assert.ok(Date.parse(at) >= before && at === new Date(at).toISOString());
  assert.deepEqual(readdirSync(shop.dir).sort(), ['board-main.json', 'tracks']);
}));

test('--main: 워크트리 폴더에서 부르면 거절하고, 부를 자리를 말한다. 원본 폴더와 작업공간 폴더는 된다', () => inShop((shop) => {
  const { root, dir, config } = shop;
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, windowsHide: true, stdio: 'ignore' });
  const repo = path.join(root, 'web');
  const tree = path.join(root, 'web-coupon');
  mkdirSync(path.join(repo, 'src'), { recursive: true });
  git(repo, 'init');
  git(repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '--allow-empty', '-m', 'x');
  git(repo, 'worktree', 'add', '-b', 'feat/coupon', tree);
  mkdirSync(path.join(tree, 'src'));
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root, repos: [{ name: 'web', side: 'web' }] } } }));
  const file = path.join(dir, 'board-main.json');
  for (const cwd of [tree, path.join(tree, 'src')]) {
    const r = askMain(shop, 's-1', [], cwd);
    assert.match(r.stdout, /^ERROR: 워크트리 폴더\([^\n]*web-coupon\)에서는 메인 창으로 적지 않는다\. [^\n]*\n$/);
    assert.ok(r.stdout.endsWith(` 이 폴더에서 연 창에서 부른다: ${root}, ${repo}\n`), r.stdout);
    assert.deepEqual([r.status, existsSync(file)], [1, false]);
  }
  for (const [i, cwd] of [root, repo, path.join(repo, 'src')].entries()) {
    assert.equal(askMain(shop, `m-${i}`, [], cwd).status, 0, cwd);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).sessionId, `m-${i}`);
  }
}));

test('--watch: 메인 창은 --main 으로 알린 창이다. 도는 보드가 화면을 열 때와 갱신할 때 따라간다. 닫힌 창이면 다른 창을 고르지 않는다', () => inShop(async (shop) => {
  const { dir, watch, board, lock } = shop;
  const file = path.join(dir, 'board-main.json');
  writeFileSync(path.join(dir, 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n');
  const { env, typed } = fakeWindows(shop);
  delete env.CLAUDE_CODE_SESSION_ID; // herdr 의 탭에는 이 값이 없다
  const { out, child, closed } = await watch(['--watch', '600'], { env });
  let url = urlIn(out());
  const answerTo = async (id, sessionId) => {
    const html = await pageOf(url);
    return askAct(url, tokenOf(html), { id, action: 'send', sessionId, turn: /data-turn="([\w-]+)"/.exec(html)[1], text: id });
  };
  const refused = '이 줄의 작업을 맡은 창이 아닙니다. 화면을 새로 고쳐 주세요.';
  const answered = '다른 화면에서 이미 답을 보냈습니다. 새로 고쳐 확인해 주세요.'; // 3 의 답이 있어 멈춘 것이다. 맡은 창인지는 지났다
  assert.match(await pageOf(url), /받을 창이 없습니다|메인 창이 없습니다/);
  assert.equal((await answerTo('1', 's-1')).message, refused);
  assert.equal(askMain(shop, 's-1').status, 0);
  assert.equal((await answerTo('2', 's-0')).message, refused);
  assert.equal((await answerTo('3', 's-1')).ok, true); // 갱신을 기다리지 않는다
  for (const [id, text] of [['4', JSON.stringify({ sessionId: 's-gone', at: new Date().toISOString() })], ['5', '{'], ['6', 'null']]) {
    writeFileSync(file, text);
    for (const sessionId of ['s-0', 's-1']) assert.equal((await answerTo(id + sessionId, sessionId)).message, refused, text);
  }
  assert.equal(typed().length, 1);
  child.kill();
  await closed;
  await rm(path.join(dir, 'board.lock'), CLEAN);
  await rm(board);
  await rm(file);
  url = urlIn((await watch(['--watch', '1'], { env: { ...env, CLAUDE_CODE_SESSION_ID: 's-0' } })).out());
  assert.equal((await answerTo('0', 's-0')).message, answered); // 알린 창이 없으면 띄운 창이다
  writeFileSync(file, '{');
  assert.equal((await answerTo('7', 's-0')).message, refused); // 읽지 못하면 띄운 창으로 짐작하지 않는다
  assert.equal(askMain(shop, 's-1').status, 0);
  assert.equal((await answerTo('8', 's-0')).message, refused); // 띄운 창보다 알린 창이 먼저다
  const html = await pageOf(url);
  const turn = /data-turn="([\w-]+)"/.exec(html)[1];
  const { okAt } = JSON.parse(readFileSync(lock, 'utf8'));
  await until(() => JSON.parse(readFileSync(lock, 'utf8')).okAt > okAt, '화면을 열지 않은 갱신');
  const last = await askAct(url, tokenOf(html), { id: '9', action: 'send', sessionId: 's-1', turn, text: '9' });
  assert.equal(last.message, answered);
}));

test('이미 돌면 그 보드의 주소를 함께 말한다', () => inShop(async ({ dir, run, watch, board, lock, port }) => {
  await watch(['--watch', '600']);
  for (const args of [['--watch'], ['--open'], []]) {
    const r = run(args);
    assert.deepEqual([r.stdout, r.status], [`보드가 이미 돌고 있다: ${board} · 버튼이 되는 주소: http://127.0.0.1:${port}/\n`, 0], args.join(' '));
  }
  writeFileSync(lock, JSON.stringify({ ...JSON.parse(readFileSync(lock, 'utf8')), url: null })); // 주소를 띄우지 못한 보드
  assert.equal(run(['--open']).stdout, `보드가 이미 돌고 있다: ${board} · 버튼 없음\n`);
  assert.equal(existsSync(path.join(dir, 'board-main.json')), false);
}));

test('--open: herdr 밖이면 오류다. 보드를 만들지 않는다', () => inShop(({ root, dir, env }) => {
  const outside = Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('HERDR_')));
  const r = spawnSync(process.execPath, [SCRIPT, '--open'], { cwd: root, env: outside, encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.match(r.stdout, /^ERROR: not inside herdr[^\n]*\n$/);
  assert.equal(r.status, 1);
  assert.deepEqual(readdirSync(dir), ['tracks']);
}));

test('--open: 다른 작업공간의 이름 없는 보드를 이 작업공간의 멈춘 보드로 보지 않는다', { skip: process.platform !== 'win32' }, () => inShop((shop) => {
  const { root, env, board, lock } = shop;
  const at = (name) => path.join(root, name);
  const say = (result) => `process.stdout.write(${JSON.stringify(JSON.stringify(result))})`;
  // 칸 하나의 셸(100) 아래에서 이름 없는 board.mjs(7)가 돈다. 명령을 치면 이 작업공간의 보드가 뜬 것으로 한다
  writeFileSync(at('fake.js'), `const fs = require('node:fs'); const [cmd, group, verb] = process.argv.slice(2);
if (cmd === 'powershell') ${say([{ ProcessId: 100, ParentProcessId: 1, Name: 'pwsh.exe', CommandLine: 'pwsh' }, { ProcessId: 7, ParentProcessId: 100, Name: 'node.exe', CommandLine: 'node "C:/k/board.mjs" --watch' }])};
else if (group === 'tab' && verb === 'list') ${say({ result: { tabs: [{ tab_id: 't1', label: '작업 보드' }] } })};
else if (group === 'pane' && verb === 'list') ${say({ result: { panes: [{ pane_id: 'p1', tab_id: 't1' }] } })};
else if (verb === 'process-info') ${say({ result: { process_info: { shell_pid: 100 } } })};
else if (group === 'workspace') ${say({ result: { workspaces: [] } })};
else if (verb === 'create') ${say({ result: { tab: { tab_id: 't2' }, root_pane: { pane_id: 'p2' } } })};
else if (verb === 'run') fs.writeFileSync(${JSON.stringify(lock)}, JSON.stringify({ pid: ${process.pid}, intervalSec: 60, url: null, okAt: new Date().toISOString() }));
else process.exit(1);`);
  writeFileSync(at('fake-hook.mjs'), `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module';
const real = cp.execFile;
cp.execFile = (cmd, args, ...rest) => (cmd === 'herdr' || cmd === 'powershell' ? real(process.execPath, [${JSON.stringify(at('fake.js'))}, cmd, ...args], ...rest) : real(cmd, args, ...rest));
syncBuiltinESMExports();
`);
  const open = () => spawnSync(process.execPath, [SCRIPT, '--open'], { cwd: root, env: { ...env, HERDR_ENV: '1', NODE_OPTIONS: `--import=${pathToFileURL(at('fake-hook.mjs')).href}` }, encoding: 'utf8', windowsHide: true, timeout: 60000 });
  const started = `보드: ${board} · 버튼 없음 · herdr 탭: 작업 보드(t2)\n`;
  assert.equal(open().stdout, started); // 이 작업공간의 보드는 뜬 적이 없다
  const old = new Date(Date.now() - 3600 * 1000).toISOString();
  writeFileSync(lock, JSON.stringify({ pid: 8, intervalSec: 60, url: null, okAt: old })); // 이 작업공간의 보드는 다른 번호로 돌다가 죽었다
  assert.equal(open().stdout, started);
  writeFileSync(lock, JSON.stringify({ pid: 7, intervalSec: 60, url: null, okAt: old })); // 바로 그 보드가 멈췄다
  const r = open();
  assert.match(r.stdout, /^ERROR: 보드가 herdr 탭 t1 에 떠 있지만 갱신이 멈췄다/);
  assert.equal(r.status, 1);
}));

test('--watch: 보내는 중에 보드가 갑자기 죽으면, 다시 띄운 보드가 그 줄을 「보냈는지 알 수 없음」으로 보인다', () => inShop(async (shop) => {
  const { root, dir, watch, board } = shop;
  const hold = path.join(root, 'hold-after');
  writeFileSync(path.join(dir, 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n');
  const { env, typed } = fakeWindows(shop);
  try {
    writeFileSync(hold, '');
    const { child, closed, out } = await watch(['--watch', '600'], { env });
    const url = urlIn(out());
    const html = await pageOf(url);
    const turn = /data-turn="([\w-]+)"/.exec(html)[1];
    const sending = askAct(url, tokenOf(html), { id: '1', action: 'send', sessionId: 's-0', turn, text: '우리가 낸다' }).catch(() => '끊김');
    await until(() => typed().length === 1, '창에 들어간 글');
    child.kill('SIGKILL'); // 신호를 처리할 틈이 없다
    assert.equal(await sending, '끊김');
    await rm(hold, CLEAN);
    await closed;
    await rm(board);
    const next = urlIn((await watch(['--watch', '600'], { env })).out());
    const again = await pageOf(next);
    for (const text of [again, readFileSync(board, 'utf8')]) {
      assert.match(text, /에 보냈는지 알 수 없습니다\. 창을 확인해 주세요/);
      assert.doesNotMatch(text, /답 보냄 \d/);
    }
    const twice = await askAct(next, tokenOf(again), { id: '2', action: 'send', sessionId: 's-0', turn, text: '우리가 낸다' }); // 앞의 답을 보지 못한 화면이다
    assert.equal(twice.message, '다른 화면에서 이미 답을 보냈습니다. 새로 고쳐 확인해 주세요.');
    assert.equal(typed().length, 1);
  } finally {
    await rm(hold, CLEAN); // 매달린 명령을 끝낸다
  }
}));

test('--watch: 탭을 닫는 신호(SIGHUP)에도 하던 답을 기록한 뒤에 끝난다', () => inShop(async (shop) => {
  const { root, dir, watch, lock } = shop;
  const hold = path.join(root, 'hold');
  const hup = path.join(root, 'hup');
  writeFileSync(path.join(dir, 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n');
  const { env } = fakeWindows(shop);
  const hook = path.join(root, 'hup-hook.mjs'); // Windows 에서는 다른 프로세스에 SIGHUP 을 보낼 수 없다. 안에서 낸다
  writeFileSync(hook, `import { existsSync, unlinkSync } from 'node:fs'; const at = ${JSON.stringify(hup)};
setInterval(() => { if (existsSync(at)) { process.emit('SIGHUP'); unlinkSync(at); } }, 20).unref();`);
  try {
    writeFileSync(hold, '');
    const { closed, out } = await watch(['--watch', '600'], { env: { ...env, NODE_OPTIONS: `${env.NODE_OPTIONS} --import=${pathToFileURL(hook).href}` } });
    const url = urlIn(out());
    const html = await pageOf(url);
    const sending = askAct(url, tokenOf(html), { id: '1', action: 'send', sessionId: 's-0', turn: /data-turn="([\w-]+)"/.exec(html)[1], text: '우리가 낸다' });
    await until(() => existsSync(hold + '.seen'), '보내는 중');
    writeFileSync(hup, '');
    await until(() => !existsSync(hup), '신호');
    await rm(hold, CLEAN);
    assert.equal((await sending).ok, true);
    let timer;
    const late = new Promise((resolve) => { timer = setTimeout(resolve, 15000, '끝나지 않음'); });
    assert.equal(await Promise.race([closed, late]), 0);
    clearTimeout(timer);
    assert.deepEqual((await readActions(path.join(dir, 'board-actions.jsonl'))).map(({ id, ok }) => [id, ok]), [['1', true]]);
    assert.equal(existsSync(lock), false);
  } finally {
    await rm(hold, CLEAN);
  }
}));

test('--watch: 보내는 중에 띄운 쪽이 끝나면, 하던 답을 기록하고 화면에 알린 뒤에 끝난다', () => inShop(async (shop) => {
  const { root, dir, bin, watch, fakeClaude } = shop;
  const hold = path.join(root, 'hold');
  writeFileSync(path.join(dir, 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-09 10:00 — 수수료를 누가 내나?\n');
  const { env, typed } = fakeWindows(shop);
  const session = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { windowsHide: true, stdio: 'ignore' });
  try {
    fakeClaude(`process.stdout.write(${JSON.stringify(JSON.stringify([{ kind: 'interactive', pid: session.pid, sessionId: 's-0', name: '메인', cwd: bin, status: 'idle' }]))});`);
    writeFileSync(hold, ''); // 이 파일이 있는 동안 가짜 herdr 가 글을 넣지 않고 기다린다
    const { closed, out } = await watch(['--watch', '600'], { env });
    const url = urlIn(out());
    const html = await pageOf(url);
    const sending = askAct(url, tokenOf(html), { id: '1', action: 'send', sessionId: 's-0', turn: /data-turn="([\w-]+)"/.exec(html)[1], text: '우리가 낸다' });
    await until(() => existsSync(hold + '.seen'), '보내는 중');
    session.kill();
    for (let i = 2, open = true; open; i += 1) { // 끝나는 중이면 새 연결을 받지 않거나, 이어진 연결에 거절을 준다
      assert.ok(i < 200, '띄운 쪽이 끝난 것을 보지 못했다');
      await new Promise((resolve) => { setTimeout(resolve, 50); });
      open = await askAct(url, tokenOf(html), { id: String(i), action: 'focus', sessionId: 'none' }).then(({ message }) => !message.startsWith('보드가 끝나는 중'), () => false);
    }
    assert.deepEqual(typed(), []);
    await rm(hold);
    assert.equal((await sending).ok, true);
    assert.equal(await closed, 0);
    const sent = (await readActions(path.join(dir, 'board-actions.jsonl'))).filter(({ action }) => action === 'send');
    assert.deepEqual([typed().length, sent.map(({ id, ok }) => [id, ok])], [1, [['1', true]]]);
    assert.equal(existsSync(path.join(dir, 'board.lock')), false);
  } finally {
    session.kill();
  }
}));

test('--watch: herdr 가 없으면 버튼 없는 화면을 주고, 까닭을 한 줄 알린다. 갱신은 이어진다', () => inShop(async ({ watch, board }) => {
  const { out } = await watch(['--watch', '1']);
  const url = urlIn(out());
  const why = /herdr 가 없거나 답하지 않아 버튼을 숨겼습니다/g;
  const html = await pageOf(url);
  assert.deepEqual([tokenOf(html), html.match(why).length], [null, 1]);
  const file = readFileSync(board, 'utf8');
  assert.deepEqual([file.includes(url), file.match(why).length], [false, 1]); // 버튼이 없는 화면으로 보내지 않는다
  const made = () => /data-generated-at="([^"]+)"/.exec(readFileSync(board, 'utf8'))[1];
  const before = made();
  await until(() => made() > before, '다음 갱신');
}));

test('--watch: 포트 열 개가 모두 막혔으면 주소 없이 보드를 만들고 까닭을 알린다', () => inShop(async ({ watch, board, port }) => {
  const held = await Promise.all(Array.from({ length: 10 }, (_, i) => hold(port + i)));
  try {
    const { out } = await watch(['--watch', '1']);
    assert.equal(out(), `보드: ${board} (1초마다 갱신) · 버튼 없음: 보드의 주소를 띄우지 못했습니다. ${port}~${port + 9}번 포트를 모두 쓰고 있습니다.\n`);
    const html = readFileSync(board, 'utf8');
    assert.match(html, /번 포트를 모두 쓰고 있습니다/);
    assert.doesNotMatch(html, /herdr 가 없거나|이 주소로 여세요/);
  } finally {
    await letGo(held);
  }
}));

test('--watch: 갱신마다 설정을 다시 읽는다. 읽지 못하면 앞의 설정으로 계속하고 알린다', () => inShop(async ({ root, dir, config, watch, board }) => {
  const plan = path.join(dir, 'tracks', 'price.progress.md');
  writeFileSync(plan, readFileSync(plan, 'utf8').replace('| 종류 | 협의 |', '| 종류 | 협의 |\n| 가닥 | pay |'));
  await watch(['--watch', '1']);
  const shows = (text) => () => readFileSync(board, 'utf8').includes(text);
  assert.equal(shows('결제 가닥')(), false);
  writeFileSync(config, JSON.stringify({ workspaces: { shop: { root, repos: [], streams: [{ id: 'pay', title: '결제 가닥' }] } } }));
  await until(shows('결제 가닥'), '새 가닥');
  writeFileSync(config, '{ "workspaces": ');
  await until(shows('설정을 다시 읽지 못해 앞의 설정으로 계속합니다'), '알림');
  assert.equal(shows('결제 가닥')(), true);
}));

test('--watch: 띄운 폴더를 잡지 않는다', () => inShop(async ({ root, watch }) => {
  const started = path.join(root, 'shop-web-coupon');
  mkdirSync(started);
  const { child } = await watch(['--workspace', 'shop', '--watch', '1'], { cwd: started });
  await rm(started, { recursive: true }); // Windows 는 프로세스의 현재 폴더를 지우지 못한다
  assert.equal(existsSync(started), false);
  assert.equal(child.exitCode, null);
}));

test('--watch 를 두 번 띄우면 나중 것은 자리만 말하고 0 으로 끝난다. 한 번 만들기도 그렇다', () => inShop(async ({ run, watch, board, lock, port }) => {
  const { child } = await watch(['--watch', '1']);
  for (const args of [['--watch', '1'], []]) {
    const r = run(args);
    assert.deepEqual([r.stdout, r.status], [`보드가 이미 돌고 있다: ${board} · 버튼이 되는 주소: http://127.0.0.1:${port}/\n`, 0]);
  }
  assert.equal(JSON.parse(readFileSync(lock, 'utf8')).pid, child.pid);
}));

test('--watch: 죽은 보드의 잠금 · 깨진 잠금 · 번호를 다른 프로그램이 물려받은 잠금은 넘겨받는다', async () => {
  const dead = spawnSync(process.execPath, ['-e', ''], { windowsHide: true }).pid;
  const now = new Date().toISOString();
  const old = new Date(Date.now() - 190_000).toISOString(); // 3분이 지나 화면이 「갱신이 멈췄습니다」라고 하는 때다
  for (const text of [JSON.stringify({ pid: dead, intervalSec: 1, okAt: now }), '{"pid":', JSON.stringify({ pid: process.pid, intervalSec: 1, okAt: old }), JSON.stringify({ pid: process.pid, intervalSec: 1 })]) {
    await inShop(async ({ watch, lock }) => {
      writeFileSync(lock, text);
      const { child } = await watch(['--watch', '1']);
      assert.equal(JSON.parse(readFileSync(lock, 'utf8')).pid, child.pid, text);
    });
  }
});

test('--watch: 마지막으로 성공한 지 3분이 되지 않은 보드의 잠금은 넘겨받지 않는다', () => inShop(({ run, board, lock }) => {
  const text = JSON.stringify({ pid: process.pid, intervalSec: 1, okAt: new Date(Date.now() - 150_000).toISOString() });
  writeFileSync(lock, text);
  assert.equal(run(['--watch', '1']).stdout, `보드가 이미 돌고 있다: ${board}\n`);
  assert.equal(readFileSync(lock, 'utf8'), text);
}));

test('--watch: 잠금 파일을 한동안 읽지 못해도 끝나지 않는다. 지워지거나 깨지면 다시 만든다', () => inShop(async ({ watch, lock }) => {
  const { child, out } = await watch(['--watch', '1']);
  const mine = () => { try { return JSON.parse(readFileSync(lock, 'utf8')).pid === child.pid; } catch { return false; } };
  await until(() => { try { unlinkSync(lock); mkdirSync(lock); return true; } catch { return false; } }, '잠금 자리의 폴더'); // 폴더는 파일로 읽지 못한다
  await until(() => /^ERROR: EISDIR/m.test(out()), '오류 줄');
  await rm(lock, CLEAN);
  await until(mine, '다시 만든 잠금');
  writeFileSync(lock, '{"pid":');
  await until(mine, '고친 잠금');
  assert.equal(child.exitCode, null);
}));

test('--watch: 다른 보드가 잠금을 가져가면 스스로 끝나고, 그 잠금을 지우지 않는다', () => inShop(async ({ watch, lock }) => {
  const { closed } = await watch(['--watch', '1']);
  const other = JSON.stringify({ pid: process.pid, intervalSec: 1, okAt: new Date().toISOString() });
  writeFileSync(lock, other);
  assert.equal(await closed, 0);
  assert.equal(readFileSync(lock, 'utf8'), other);
}));

test('--watch: 갱신이 실패해도 계속 돌고, 같은 오류는 한 번만 말한다', () => inShop(async ({ watch, dir, board, lock }) => {
  const { out, child } = await watch(['--watch', '1']);
  await rm(board);
  mkdirSync(path.join(board, 'x'), { recursive: true }); // 파일이 있을 자리에 폴더가 있어 쓰지 못한다
  await until(() => /^ERROR: /m.test(out()), '오류 줄');
  const { okAt } = JSON.parse(readFileSync(lock, 'utf8'));
  await new Promise((resolve) => setTimeout(resolve, 3000)); // 갱신 두 번
  assert.equal(out().match(/^ERROR: /gm).length, 1);
  assert.equal(JSON.parse(readFileSync(lock, 'utf8')).okAt, okAt); // 성공하지 못하면 3분 뒤에 넘겨받을 수 있다
  await rm(board, { recursive: true });
  await until(() => existsSync(board), '다시 만든 보드');
  await until(() => JSON.parse(readFileSync(lock, 'utf8')).okAt > okAt, '새 성공 시각');
  assert.equal(child.exitCode, null);
  assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith('.tmp')), []);
}));

test('--watch: 띄운 프로세스가 죽으면 스스로 끝나고 잠금을 지운다', () => inShop(async ({ root, env, board, lock }) => {
  // 부모가 보드를 떼어 띄운다. 떼지 않으면 Windows 가 부모와 함께 죽여, 스스로 끝나는지 알 수 없다
  const code = `require('node:child_process').spawn(process.execPath, ${JSON.stringify([SCRIPT, '--watch', '1'])}, { detached: true, stdio: 'ignore', windowsHide: true }); setInterval(() => {}, 1000);`;
  const parent = spawn(process.execPath, ['-e', code], { cwd: root, env, windowsHide: true, stdio: 'ignore' });
  let pid = null;
  try {
    await until(() => existsSync(board), '첫 보드');
    ({ pid } = JSON.parse(readFileSync(lock, 'utf8')));
    assert.equal(isAlive(pid), true);
    parent.kill();
    await until(() => !isAlive(pid), '보드가 끝남');
    assert.equal(existsSync(lock), false);
  } finally {
    parent.kill();
    if (pid && isAlive(pid)) process.kill(pid);
  }
}));

test('--watch: 갱신이 매달려 있어도, 띄운 프로세스가 죽으면 곧 끝난다', () => inShop(async ({ root, env, fakeClaude, board, lock }) => {
  const started = path.join(root, 'started');
  fakeClaude(`const fs = require('node:fs'); const at = ${JSON.stringify(started)}; fs.writeFileSync(at, ''); setInterval(() => { if (!fs.existsSync(at)) process.exit(); }, 100); setTimeout(() => process.exit(), 15000);`);
  const code = `require('node:child_process').spawn(process.execPath, ${JSON.stringify([SCRIPT, '--watch', '1'])}, { detached: true, stdio: 'ignore', windowsHide: true }); setInterval(() => {}, 1000);`;
  const parent = spawn(process.execPath, ['-e', code], { cwd: root, env, windowsHide: true, stdio: 'ignore' });
  let pid = null;
  try {
    await until(() => existsSync(started), '매달린 갱신');
    ({ pid } = JSON.parse(readFileSync(lock, 'utf8')));
    parent.kill();
    const from = Date.now();
    await until(() => !isAlive(pid), '보드가 끝남');
    assert.ok(Date.now() - from < 8000, '매달린 명령이 끝나기를 기다렸다');
    assert.deepEqual([existsSync(board), existsSync(lock)], [false, false]);
  } finally {
    await rm(started, CLEAN); // 매달린 명령을 끝낸다
    parent.kill();
    if (pid && isAlive(pid)) process.kill(pid);
  }
}));

/**
 * 띄운 창이 끝나는 순간을 맞춘다. 보드의 파일 함수를 hook(fsp, at, 쓸 것들)으로 바꿔 띄우고, 첫 갱신 뒤에 act 를 부른다.
 * at(이름): root 안의 표시 파일. hold 가 있으면 claude 명령은 held 를 만들고 go 가 생길 때까지 매달린다.
 */
async function endWhile({ root, bin, env, fakeClaude, watch, dir }, hook, act) {
  const at = (name) => path.join(root, name);
  const session = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { windowsHide: true, stdio: 'ignore' });
  try {
    const list = JSON.stringify([{ kind: 'interactive', pid: session.pid, sessionId: 's-1', name: '메인', cwd: bin, status: 'idle' }]);
    fakeClaude(`const fs = require('node:fs'); const at = (name) => require('node:path').join(${JSON.stringify(root)}, name);
const end = Date.now() + 20000; const say = () => { if (fs.existsSync(at('hold')) && !fs.existsSync(at('go')) && Date.now() < end) setTimeout(say, 20); else process.stdout.write(${JSON.stringify(list)}); };
if (fs.existsSync(at('hold'))) fs.writeFileSync(at('held'), ''); say();`);
    writeFileSync(at('hook.mjs'), `import fsp from 'node:fs/promises'; import fs, { existsSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { syncBuiltinESMExports } from 'node:module';
const at = (name) => path.join(${JSON.stringify(root)}, name);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const gone = () => { try { process.kill(${session.pid}, 0); return false; } catch { return true; } };
(${hook})(fsp, at, { fs, existsSync, writeFileSync, path, sleep, gone });
syncBuiltinESMExports();
`);
    const { closed } = await watch(['--watch', '1'], { env: { ...env, CLAUDE_CODE_SESSION_ID: 's-1', NODE_OPTIONS: `--import=${pathToFileURL(at('hook.mjs')).href}` } });
    await act(at);
    session.kill();
    assert.equal(await closed, 0);
    assert.deepEqual(readdirSync(dir).filter((name) => name.endsWith('.lock') || name.endsWith('.tmp')), []);
  } finally {
    writeFileSync(at('go'), ''); // 매달린 명령을 끝낸다
    session.kill();
  }
}

const holdUpdate = async (at) => {
  writeFileSync(at('hold'), '');
  await until(() => existsSync(at('held')), '매달린 갱신');
};

test('--watch: 끝나는 순간에 하던 갱신이 이어져도 잠금을 다시 만들지 않는다', () => inShop((shop) => endWhile(shop, `(fsp, at, { existsSync, writeFileSync, sleep }) => {
  const { unlink } = fsp;
  fsp.unlink = async (file) => { // 잠금을 지운 바로 뒤에, 매달린 갱신을 풀고 끝까지 갈 틈을 준다
    await unlink(file);
    if (!String(file).endsWith('board.lock') || !existsSync(at('held'))) return;
    writeFileSync(at('go'), '');
    for (let i = 0; i < 100 && !existsSync(file); i++) await sleep(30);
  };
}`, holdUpdate)));

test('--watch: 끝날 때 열린 연결이 있어도 주소를 먼저 닫고 잠금을 지운다', () => inShop(async (shop) => {
  const sockets = [];
  try {
    await endWhile(shop, `(fsp, at, { writeFileSync }) => {
  const { unlink } = fsp;
  fsp.unlink = async (file) => { // 잠금을 지우는 때에 주소가 답하는지 본다
    if (String(file).endsWith('board.lock')) {
      const socket = process.getBuiltinModule('node:net').connect(${shop.port}, '127.0.0.1');
      writeFileSync(at('port'), await new Promise((resolve) => { socket.once('connect', () => resolve('open')).once('error', () => resolve('closed')); }));
      socket.destroy();
    }
    return unlink(file);
  };
}`, async () => {
      const socket = net.connect(shop.port, '127.0.0.1');
      sockets.push(socket.on('error', () => {}));
      await new Promise((resolve) => { socket.once('connect', resolve); });
      socket.write('GET / HTTP/1.1\r\n'); // 끝나지 않은 요청
    });
    assert.equal(readFileSync(path.join(shop.root, 'port'), 'utf8'), 'closed');
  } finally {
    sockets.forEach((s) => s.destroy());
  }
}));

test('--watch: 끝날 때 잠금을 한 번 읽지 못해도 지운다', () => inShop((shop) => endWhile(shop, `(fsp, at, { fs, existsSync }) => {
  const { readFile } = fsp;
  fsp.readFile = async (file, ...rest) => {
    if (String(file).endsWith('board.lock') && existsSync(at('busy'))) {
      fs.unlinkSync(at('busy'));
      throw Object.assign(new Error('EBUSY: 다른 프로그램이 쓰고 있다'), { code: 'EBUSY' });
    }
    return readFile(file, ...rest);
  };
}`, async (at) => {
  await holdUpdate(at);
  writeFileSync(at('busy'), ''); // 갱신이 매달려 있으므로, 다음에 잠금을 읽는 것은 끝낼 때다
})));

for (const name of ['board.html', 'board-state.json', 'board.lock']) {
  test(`--watch: ${name} 을 쓰는 중에 끝나도 임시 파일과 잠금을 남기지 않는다`, () => inShop(async (shop) => {
    await endWhile(shop, `(fsp, at, { existsSync, writeFileSync, path, sleep, gone }) => {
  const { rename } = fsp;
  fsp.rename = async (from, to) => { // 띄운 창이 끝난 것을 보드가 안 뒤까지 끈다
    if (path.basename(to) === '${name}' && existsSync(at('slow'))) {
      writeFileSync(at('slowed'), '');
      while (!gone()) await sleep(20);
      await sleep(4000);
    }
    return rename(from, to);
  };
}`, async (at) => {
      writeFileSync(at('slow'), '');
      await until(() => existsSync(at('slowed')), '쓰는 중인 파일');
    });
    assert.match(readFileSync(shop.board, 'utf8'), /<\/html>\s*$/);
  }));
}

test('--watch: 띄운 셸이 남아도, 띄운 Claude Code 창이 끝나면 스스로 끝난다', () => inShop(async ({ bin, env, fakeClaude, watch, lock }) => {
  const session = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { windowsHide: true, stdio: 'ignore' });
  try {
    const list = [{ kind: 'interactive', pid: session.pid, sessionId: 's-1', name: '메인', cwd: bin, status: 'idle' }];
    fakeClaude(`process.stdout.write(${JSON.stringify(JSON.stringify(list))});`);
    const { child, closed } = await watch(['--watch', '1'], { env: { ...env, CLAUDE_CODE_SESSION_ID: 's-1' } });
    assert.equal(child.exitCode, null);
    session.kill();
    assert.equal(await closed, 0);
    assert.equal(existsSync(lock), false);
  } finally {
    session.kill();
  }
}));
