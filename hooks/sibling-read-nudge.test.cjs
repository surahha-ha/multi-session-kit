// node --test sibling-read-nudge.test.cjs
// 변이 시험은 NUDGE_MODULE 로 바꾼 사본을 가리킨다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

// 시험은 실제 설정 파일을 읽지 않는다. 형제 레포 이름을 고정한다.
process.env.SESSION_KIT_BE_REPO = 'myapp-api';

const MOD = process.env.NUDGE_MODULE || path.join(__dirname, 'sibling-read-nudge.cjs');
const H = require(MOD);

const API_SRC = 'C:\\work\\myapp-api\\src\\main\\java\\com\\example\\app\\service\\OrderService.java';
const read = (p) => ['Read', { file_path: p }];

function run(events) {
  // events: [turnKey, toolName, toolInput] — 알림이 난 위치 목록을 돌려준다
  const state = {};
  const fired = [];
  events.forEach(([turn, tool, input], i) => {
    if (H.step(state, turn, H.classify(tool, input))) fired.push(i);
  });
  return fired;
}

test('형제 레포 이름은 SESSION_KIT_BE_REPO 를 따른다', () => {
  assert.equal(H.BE_REPO, 'myapp-api');
});

test('문구는 원래 뜻의 한글 두 문장과 같다', () => {
  assert.equal(
    H.MESSAGE,
    '이 턴에서 위임 전에 형제 레포(myapp-api) 소스를 2건째 읽고 있다. 통합 세션 규칙은 메인이 파일 본문을 읽어야 하는 순간을 위임 시점으로 본다.',
  );
});

test('턴의 첫 형제 레포 읽기는 조용하고 둘째에 한 번 나고 셋째에는 다시 나지 않는다', () => {
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), [1]);
});

test('Agent 호출 뒤의 읽기는 알림이 없다', () => {
  assert.deepEqual(run([['t1', 'Agent', { prompt: 'x' }], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), []);
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', 'Task', {}], ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)]]), []);
});

test('새 턴이 오면 읽기 수·발화·Agent 표시가 초기화된다', () => {
  assert.deepEqual(
    run([
      ['t1', ...read(API_SRC)], ['t1', ...read(API_SRC)],
      ['t2', ...read(API_SRC)], ['t2', ...read(API_SRC)],
    ]),
    [1, 3],
  );
  assert.deepEqual(run([['t1', 'Agent', {}], ['t2', ...read(API_SRC)], ['t2', ...read(API_SRC)]]), [2]);
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t2', ...read(API_SRC)]]), []);
});

test('형제 레포가 아닌 호출이 사이에 끼어도 같은 턴의 수는 이어진다', () => {
  assert.deepEqual(run([['t1', ...read(API_SRC)], ['t1', ...read('C:/work/myapp-web/src/a.ts')], ['t1', ...read(API_SRC)]]), [2]);
});

test('FE 경로·다른 프로젝트·형제 레포 메모리 경로는 세지 않는다', () => {
  for (const p of [
    'C:\\work\\myapp-web\\src\\stores\\orderStore.ts',
    'C:/work/myapp-web-mobile/src/main.ts',
    'C:\\work\\other-project\\src\\main\\java\\A.java',
    'C:\\Users\\me\\.claude\\projects\\c--work-myapp-api\\memory\\x.md',
    '/c/x/my-myapp-api/src/A.java',
    '/c/x/myapp-apiary/src/A.java',
  ]) assert.equal(H.classify('Read', { file_path: p }), 'other', p);
  assert.equal(H.classify('Bash', { command: 'grep -rn foo src/main/java' }), 'other');
});

test('형제 레포 문서·설정 밖 영역은 세지 않는다', () => {
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/docs/domain/order.md' }), 'other');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:\\work\\myapp-api-login\\docs\\adr' }), 'other');
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/CLAUDE.md' }), 'other');
  assert.equal(H.classify('Read', { file_path: 'C:/work/myapp-api/plugins/myplugin/hooks/x.cjs' }), 'other');
});

test('Read·Grep·Glob 의 형제 레포 소스는 센다', () => {
  assert.equal(H.classify('Read', { file_path: API_SRC }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:\\work\\myapp-api-login\\src\\main' }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:/work/myapp-api' }), 'read');
  assert.equal(H.classify('Grep', { pattern: 'x', path: 'C:/work/myapp-api/docker/init/01_scheme.sql' }), 'read');
  assert.equal(H.classify('Glob', { pattern: '**/*.java', path: 'C:/work/myapp-api/src' }), 'read');
  assert.equal(H.classify('Glob', { pattern: 'C:/work/myapp-api/src/**/*Mapper.xml' }), 'read');
});

test('경로 표기: 역슬래시·슬래시·대소문자 섞임을 모두 센다', () => {
  assert.equal(H.classify('Read', { file_path: 'C:/work/MYAPP-API/src/Main.java' }), 'read');
  assert.equal(H.classify('Read', { file_path: 'C:\\work\\MyApp-Api-Mfa\\src\\test\\java\\T.java' }), 'read');
  assert.equal(H.classify('Bash', { command: 'sed -n 1,20p /c/work/MyApp-Api-login/src/main/java/A.java' }), 'read');
  assert.equal(H.classify('PowerShell', { command: 'Get-Content C:\\work\\myapp-api\\src\\main\\resources\\application.yml' }), 'read');
});

test('Bash 의 형제 레포 소스 읽기는 센다', () => {
  for (const c of [
    'cd /c/work/myapp-api-login && sed -n 60,80p src/main/java/A.java',
    'W=C:/work/myapp-api-login; grep -rn "x" $W/src/main/java | head',
    'grep -rn "findOrder" ../myapp-api-copy/src/main/java | head -3',
    'cd /c/work/myapp-api && git grep -n "orderId" origin/develop',
    'cd C:/work/myapp-api-login && git grep -n x -- src/main/java',
    'git -C /c/work/myapp-api show origin/develop:src/main/java/A.java',
    'cd /c/work/myapp-api-login && graft ask "global exception handler"',
    'cat C:\\work\\myapp-api\\docker\\init\\01_scheme.sql',
  ]) assert.equal(H.classify('Bash', { command: c }), 'read', c);
});

test('Bash 의 형제 레포 비소스 조작은 세지 않는다', () => {
  for (const c of [
    'cd /c/work/myapp-api-login && git grep -n x -- docs/external-interfaces.md',
    'cd /c/work/myapp-api-login && grep -n "orderNo" docs/external-interfaces.md',
    'cd /c/work/myapp-api-status && glab mr create --title "fix" --description "$(cat d.md)" src/main/java/A.java',
    'cd /c/work/myapp-api-login && cat .harness/review-findings.json; node plugins/myplugin/hooks/risk-check.mjs record',
    'cd /c/work/myapp-api-login && ./gradlew test --tests "*OrderMapper*"',
    'cd /c/work/myapp-api-login/build/test-results/test && head -c 300 TEST-com.x.OrderTest.xml',
    'cd /c/work/myapp-api && head -40 build/test-results/test/TEST-com.x.OrderTest.xml',
    'cd "C:/work/myapp-api" && cat "build/reports/tests/x.xml"',
    'cd /c/work/myapp-api && sed -i "s/a/b/" src/main/java/A.java',
    'cd /c/work/myapp-api && git commit -m "src/main/java/A.java"',
    'ls /c/work/myapp-api/src/main/java',
  ]) assert.equal(H.classify('Bash', { command: c }), 'other', c);
});

test('쓰기(Edit·Write)는 형제 레포 소스여도 세지 않는다', () => {
  assert.equal(H.classify('Edit', { file_path: API_SRC, old_string: 'a', new_string: 'b' }), 'other');
  assert.equal(H.classify('Write', { file_path: API_SRC, content: 'x' }), 'other');
  assert.deepEqual(run([['t1', 'Edit', { file_path: API_SRC }], ['t1', 'Write', { file_path: API_SRC }], ['t1', ...read(API_SRC)]]), []);
});

// ---- 프로세스 경계: stdin → stdout · 로그 · 상태 ----
function tmpEnv() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sibling-nudge-test-'));
  return { dir: d, env: Object.assign({}, process.env, { SIBLING_READ_NUDGE_STATE_DIR: path.join(d, 'state'), SIBLING_READ_NUDGE_LOG: path.join(d, 'logs', 'n.log') }) };
}
function hook(env, payload) {
  return spawnSync(process.execPath, [MOD], { input: typeof payload === 'string' ? payload : JSON.stringify(payload), env, encoding: 'utf8' });
}

test('훅 프로세스: 둘째 읽기에만 additionalContext 를 내고 로그 한 줄(ASCII)을 남긴다', () => {
  const { dir, env } = tmpEnv();
  const base = { session_id: 's-1', prompt_id: 'p-1', hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: 'x', path: 'C:\\work\\myapp-api-login\\src\\main' } };
  const r1 = hook(env, base);
  assert.equal(r1.status, 0);
  assert.equal(r1.stdout, '');
  const r2 = hook(env, base);
  assert.equal(r2.status, 0);
  assert.match(r2.stdout, /^[\x00-\x7f]*$/);
  const o = JSON.parse(r2.stdout);
  assert.equal(o.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(o.hookSpecificOutput.additionalContext, H.MESSAGE);
  assert.equal('permissionDecision' in o.hookSpecificOutput, false);
  const r3 = hook(env, base);
  assert.equal(r3.stdout, '');
  const log = fs.readFileSync(path.join(dir, 'logs', 'n.log'), 'utf8');
  const lines = log.trim().split('\n');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^[\x20-\x7e\t]+$/);
  const cols = lines[0].split('\t');
  assert.deepEqual(cols.slice(1, 4), ['s-1', 'pid', 'Grep']);
  assert.equal(cols[4], 'myapp-api-login/src/main');
});

test('훅 프로세스: 같은 세션이라도 prompt_id 가 바뀌면 새 턴으로 센다', () => {
  const { env } = tmpEnv();
  const p = (pid) => ({ session_id: 's-4', prompt_id: pid, tool_name: 'Read', tool_input: { file_path: API_SRC } });
  assert.equal(hook(env, p('p-1')).stdout, '');
  assert.equal(hook(env, p('p-2')).stdout, '');
  assert.notEqual(hook(env, p('p-2')).stdout, '');
});

test('훅 프로세스: 서브에이전트 입력(agent_id)은 세지도 내지도 않는다', () => {
  const { dir, env } = tmpEnv();
  const p = { session_id: 's-2', prompt_id: 'p-1', agent_id: 'a1', tool_name: 'Read', tool_input: { file_path: API_SRC } };
  assert.equal(hook(env, p).stdout, '');
  assert.equal(hook(env, p).stdout, '');
  assert.equal(fs.existsSync(path.join(dir, 'state', 's-2.json')), false);
});

test('훅 프로세스: prompt_id 가 없으면 session_id 로 대신하고 로그에 fallback 으로 남긴다', () => {
  const { dir, env } = tmpEnv();
  const p = { session_id: 's-3', tool_name: 'Read', tool_input: { file_path: API_SRC } };
  hook(env, p);
  const r = hook(env, p);
  assert.notEqual(r.stdout, '');
  assert.equal(fs.readFileSync(path.join(dir, 'logs', 'n.log'), 'utf8').split('\t')[2], 'fallback');
});

test('훅 프로세스: 깨진 입력과 빈 입력은 조용히 exit 0', () => {
  const { env } = tmpEnv();
  for (const raw of ['{not json', '', 'null', '[]']) {
    const r = hook(env, raw);
    assert.equal(r.status, 0, raw);
    assert.equal(r.stdout, '', raw);
  }
});

test('훅 프로세스: 설정 파일의 beRepo 를 읽는다(env 가 없을 때)', () => {
  const { dir, env } = tmpEnv();
  const cfg = path.join(dir, 'session-kit.config.json');
  fs.writeFileSync(cfg, JSON.stringify({ beRepo: 'shop-server' }));
  const e = Object.assign({}, env, { SESSION_KIT_CONFIG: cfg });
  delete e.SESSION_KIT_BE_REPO;
  const p = { session_id: 's-5', prompt_id: 'p-1', tool_name: 'Read', tool_input: { file_path: 'C:/work/shop-server/src/A.java' } };
  assert.equal(hook(e, p).stdout, '');
  const o = JSON.parse(hook(e, p).stdout);
  assert.match(o.hookSpecificOutput.additionalContext, /\(shop-server\)/);
});

// ---- 재생: 같은 판정을 세션 기록에 ----
test('재생: 턴 경계·위임 전후·발화 뒤 Agent 를 센다', () => {
  const u = (text) => JSON.stringify({ type: 'user', message: { role: 'user', content: text } });
  const a = (ts, id, name, input) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const res = (id, s) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: s }] } });
  const lines = [
    u('질문 1'),
    a('2026-11-01T00:00:01Z', 'r1', 'Read', { file_path: API_SRC }), res('r1', 'abc'),
    a('2026-11-01T00:00:02Z', 'r2', 'Read', { file_path: API_SRC }), res('r2', 'de'),
    a('2026-11-01T00:00:03Z', 'r3', 'Read', { file_path: API_SRC }),
    a('2026-11-01T00:00:04Z', 'g1', 'Agent', { prompt: 'x' }),
    a('2026-11-01T00:00:05Z', 'r4', 'Read', { file_path: API_SRC }),
    u('<system-reminder>x</system-reminder>'),
    u('질문 2'),
    a('2026-11-02T00:00:01Z', 'r5', 'Read', { file_path: API_SRC }),
  ];
  const r = H.replayLines(lines, {});
  assert.deepEqual(
    { reads: r.reads, readsPre: r.readsPre, fires: r.fires, readsAfterFire: r.readsAfterFire, fireThenAgent: r.fireThenAgent, turns: r.turns, readChars: r.readChars },
    { reads: 5, readsPre: 4, fires: 1, readsAfterFire: 1, fireThenAgent: 1, turns: 2, readChars: 5 },
  );
  const cut = H.replayLines(lines, { cutoff: '2026-11-01T23:59:59Z' });
  assert.equal(cut.reads, 4);
  const since = H.replayLines(lines, { since: '2026-11-02T00:00:00Z' });
  assert.equal(since.reads, 1);
});
