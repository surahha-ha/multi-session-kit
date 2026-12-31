import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { baseBranchOf, readWorkspaces, repoPaths, selectWorkspace, settingsPath, takeArg, takeWorkspaceArg, tracksDir } from './settings.mjs';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'session-kit-settings-'));
test.after(() => rmSync(tmp, { recursive: true, force: true }));

/** 설정 파일을 쓰고 읽는다. text 는 객체이거나 파일 내용 그대로다. */
function read(text) {
  const file = path.join(tmp, 'config.json');
  writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  return readWorkspaces({ SESSION_KIT_CONFIG: file });
}

const REPOS = [{ name: 'myapp-web', side: 'web' }, { name: 'myapp-api', side: 'api' }];
const ws = (over = {}) => ({ root: tmp, repos: REPOS, ...over });

// ---- 파일 읽기 ----

test('settingsPath: 기본 자리는 ~/.claude/session-kit/config.json, 환경 변수가 앞선다', () => {
  assert.equal(settingsPath({}), path.join(os.homedir(), '.claude', 'session-kit', 'config.json'));
  assert.equal(settingsPath({ SESSION_KIT_CONFIG: '/x/c.json' }), '/x/c.json');
});

test('readWorkspaces: 새 꼴을 읽는다. 아직 쓰지 않는 키가 있어도 된다', () => {
  const myapp = ws({ homeRepo: 'myapp-api', baseBranch: 'develop', deployBranches: ['stage'], streams: [], riskCommand: null });
  const personal = ws({ repos: [] });
  assert.deepEqual(read({ workspaces: { myapp, personal } }), { myapp, personal });
});

test('readWorkspaces: 맨 앞의 BOM 을 떼고 읽는다(PowerShell 5.1 의 -Encoding utf8)', () => {
  const workspaces = { myapp: ws() };
  assert.deepEqual(read(`\uFEFF${JSON.stringify({ workspaces })}`), workspaces);
});

test('readWorkspaces: 옛 꼴(feRepo · beRepo · workspace)이면 새 꼴을 안내하는 오류', () => {
  const old = { workspace: '/ws', feRepo: 'myapp-web', beRepo: 'myapp-api' };
  assert.throws(() => read(old), /old shape .*not supported\. New shape: \{ "workspaces": /);
  for (const key of Object.keys(old)) assert.throws(() => read({ [key]: old[key] }), /old shape/, key);
  // 새 꼴에 옛 키가 남아 있으면, 그 값이 조용히 무시되지 않게 막는다.
  assert.throws(() => read({ ...old, workspaces: { myapp: ws() } }), /old shape/);
});

test('readWorkspaces: 파일이 없거나 JSON 이 아니거나 workspaces 가 없으면 파일 경로가 든 오류', () => {
  assert.throws(() => readWorkspaces({ SESSION_KIT_CONFIG: path.join(tmp, 'none.json') }), /settings file .*none\.json: not found\. Shape: /);
  assert.throws(() => read('{ broken'), /settings file .*config\.json: /);
  for (const bad of [{}, [], 'null', { workspaces: [] }]) assert.throws(() => read(bad), /needs "workspaces"/, JSON.stringify(bad));
});

test('readWorkspaces: 작업공간 값이 틀리면 작업공간 이름과 까닭을 말한다', () => {
  const cases = [
    [null, /"root" must be an absolute path/],
    [ws({ root: 'work' }), /"root" must be an absolute path/],
    [ws({ repos: undefined }), /"repos" must be a list/],
    [ws({ repos: [{ side: 'web' }] }), /needs a "name"/],
    [ws({ repos: [{ name: 'myapp-web' }] }), /repo "myapp-web" needs a "side"/],
    [ws({ repos: [{ name: 'myapp-web', side: '1' }] }), /repo "myapp-web" needs a "side"/],
    [ws({ repos: [REPOS[0], { name: 'myapp-api', side: 'web' }] }), /two repos have the same "side"/],
    [ws({ repos: [REPOS[0], { name: 'myapp-web', side: 'api' }] }), /two repos have the same "name"/],
  ];
  for (const [value, why] of cases) {
    assert.throws(() => read({ workspaces: { myapp: value } }), (e) => /workspace "myapp": /.test(e.message) && why.test(e.message), String(why));
  }
});

test('readWorkspaces: streams 는 id 와 title 이 있고 id 가 겹치지 않는 목록이다. 없어도 된다', () => {
  const orders = { id: 'orders', title: '주문' };
  for (const ok of [undefined, null, [], [orders], [orders, { id: 'ops', title: '주문' }]]) {
    assert.doesNotThrow(() => read({ workspaces: { myapp: ws({ streams: ok }) } }), JSON.stringify(ok));
  }
  const cases = [
    ['orders', /"streams" must be a list/],
    [orders, /"streams" must be a list/],
    [['orders'], /needs an "id"/],
    [[null], /needs an "id"/],
    [[{ title: '주문' }], /needs an "id"/],
    [[{ id: 'my orders', title: '주문' }], /needs an "id"/],
    [[{ id: 'orders(new)', title: '주문' }], /needs an "id"/],
    [[{ id: 'orders' }], /stream "orders" needs a "title"/],
    [[{ id: 'orders', title: ' ' }], /stream "orders" needs a "title"/],
    [[orders, { id: 'orders', title: '결제' }], /two streams have the same "id"/],
  ];
  for (const [streams, why] of cases) {
    assert.throws(() => read({ workspaces: { myapp: ws({ streams }) } }), (e) => /workspace "myapp": /.test(e.message) && why.test(e.message), JSON.stringify(streams));
  }
});

test('readWorkspaces: deployBranches 는 글자 목록이다. 없어도 된다', () => {
  for (const ok of [undefined, null, [], ['stage', 'production']]) {
    assert.doesNotThrow(() => read({ workspaces: { myapp: ws({ deployBranches: ok }) } }), JSON.stringify(ok));
  }
  for (const bad of ['stage', { stage: true }, [1], ['stage', ''], [null]]) {
    assert.throws(() => read({ workspaces: { myapp: ws({ deployBranches: bad }) } }), /workspace "myapp": "deployBranches" must be a list of branch names/, JSON.stringify(bad));
  }
});

test('readWorkspaces: boardPort 는 1024 부터 65526 까지의 정수다. 없어도 된다', () => {
  for (const ok of [undefined, null, 1024, 65526]) assert.doesNotThrow(() => read({ workspaces: { myapp: ws({ boardPort: ok }) } }), String(ok));
  for (const bad of [0, 1023, 65527, 5000.5, '5000', [5000]]) {
    assert.throws(() => read({ workspaces: { myapp: ws({ boardPort: bad }) } }), /workspace "myapp": "boardPort" must be a whole number from 1024 to 65526/, JSON.stringify(bad));
  }
});

test('readWorkspaces: 작업공간 이름은 폴더 이름으로 쓸 수 있어야 한다', () => {
  for (const ok of ['myapp', 'my app', '내 작업', 'a.b-c_1', 'console']) assert.doesNotThrow(() => read({ workspaces: { [ok]: ws() } }), ok);
  for (const bad of ['', '.', '..', '../x', 'a/b', 'a\\b', 'C:', 'a*', 'a"b', 'x.', 'x ', ' x', '-x', 'a\nb', 'con', 'NUL', 'com1.x']) {
    assert.throws(() => read({ workspaces: { [bad]: ws() } }), /used as a folder name/, JSON.stringify(bad));
  }
  assert.throws(() => read({ workspaces: { shop: ws(), Shop: ws() } }), /workspace "Shop": another name differs only in letter case/);
});

test('tracksDir: 설정 파일 옆 <작업공간>/tracks. SESSION_KIT_CONFIG 를 주면 진짜 홈을 가리키지 않는다', () => {
  assert.equal(tracksDir('myapp', {}), path.join(os.homedir(), '.claude', 'session-kit', 'myapp', 'tracks'));
  assert.equal(tracksDir('myapp', { SESSION_KIT_CONFIG: path.join(tmp, 'config.json') }), path.join(tmp, 'myapp', 'tracks'));
});

test('baseBranchOf: 설정한 기본 브랜치, 없으면 develop', () => {
  assert.equal(baseBranchOf(ws({ baseBranch: 'main' })), 'main');
  assert.equal(baseBranchOf(ws()), 'develop');
  assert.equal(baseBranchOf(ws({ baseBranch: '' })), 'develop');
});

// ---- 고르기 ----

const dir = (...parts) => {
  const p = path.join(tmp, ...parts);
  mkdirSync(p, { recursive: true });
  return p;
};

test('selectWorkspace: cwd 를 담은 root 로 고른다. 이름이 앞부분만 같은 폴더는 담은 것이 아니다', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2'), repos: [] }) };
  assert.deepEqual(selectWorkspace(spaces, { cwd: dir('work', 'myapp-web', 'src') }), { name: 'myapp', ...spaces.myapp });
  assert.equal(selectWorkspace(spaces, { cwd: spaces.myapp.root }).name, 'myapp');
  assert.equal(selectWorkspace(spaces, { cwd: dir('work2', 'x') }).name, 'personal');
});

test('selectWorkspace: root 가 겹치면 안쪽 작업공간이 이긴다. 설정 순서와 상관없다', () => {
  const outer = ws({ root: dir('nest') });
  const inner = ws({ root: dir('nest', 'inner') });
  const cwd = dir('nest', 'inner', 'a');
  assert.equal(selectWorkspace({ outer, inner }, { cwd }).name, 'inner');
  assert.equal(selectWorkspace({ inner, outer }, { cwd }).name, 'inner');
  assert.equal(selectWorkspace({ inner, outer }, { cwd: dir('nest', 'b') }).name, 'outer');
});

test('selectWorkspace: 이름을 주면 cwd 와 상관없이 그 작업공간', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2') }) };
  assert.equal(selectWorkspace(spaces, { name: 'personal', cwd: spaces.myapp.root }).name, 'personal');
});

test('selectWorkspace: 못 고르면 이름 목록이 든 오류 — 밖 · 모르는 이름 · 같은 root · 빈 설정', () => {
  const spaces = { myapp: ws({ root: dir('work') }), personal: ws({ root: dir('work2') }) };
  assert.throws(() => selectWorkspace(spaces, { cwd: tmp }), /no workspace root holds .*--workspace <name>.*Workspaces: myapp, personal$/);
  assert.throws(() => selectWorkspace(spaces, { name: 'shop', cwd: spaces.myapp.root }), /unknown workspace "shop"\. Workspaces: myapp, personal$/);
  const same = { a: ws({ root: dir('work') }), b: ws({ root: dir('work') }) };
  assert.throws(() => selectWorkspace(same, { cwd: dir('work') }), /a and b have the same root\. .*Workspaces: a, b$/);
  assert.throws(() => selectWorkspace({}, { cwd: tmp }), /Workspaces: \(none\)$/);
});

test('selectWorkspace: cwd 가 root 안을 가리키는 정션이어도 고른다', (t) => {
  const spaces = { myapp: ws({ root: dir('work') }) };
  const link = path.join(tmp, 'link');
  try {
    symlinkSync(dir('work', 'myapp-web'), link, 'junction');
  } catch (e) {
    t.skip(`junction not available: ${e.code}`);
    return;
  }
  try {
    assert.equal(selectWorkspace(spaces, { cwd: link }).name, 'myapp');
  } finally {
    unlinkSync(link);
  }
});

// ---- 인자와 레포 경로 ----

test('takeWorkspaceArg: 어느 자리에 있어도 떼고 나머지 순서를 지킨다. 이름이 없으면 오류', () => {
  assert.deepEqual(takeWorkspaceArg(['--watch', '30']), { name: null, rest: ['--watch', '30'] });
  assert.deepEqual(takeWorkspaceArg(['--workspace', 'myapp', '--watch', '30']), { name: 'myapp', rest: ['--watch', '30'] });
  assert.deepEqual(takeWorkspaceArg(['--watch', '30', '--workspace', 'myapp']), { name: 'myapp', rest: ['--watch', '30'] });
  assert.throws(() => takeWorkspaceArg(['--workspace']), /needs a name/);
  assert.throws(() => takeWorkspaceArg(['--workspace', '--watch']), /needs a name/);
});

test('takeArg: 값이 빈 글이거나 다른 옵션이면 오류', () => {
  assert.deepEqual(takeArg(['a', '--to', '결제팀', 'b'], '--to'), { value: '결제팀', rest: ['a', 'b'] });
  assert.deepEqual(takeArg(['a'], '--to'), { value: null, rest: ['a'] });
  for (const argv of [['--to'], ['--to', ''], ['--to', '--replaces']]) assert.throws(() => takeArg(argv, '--to'), /^Error: --to needs a value$/);
});

test('repoPaths: root 와 폴더 이름을 이은 경로. 키는 쪽 이름이고 설정 순서다', () => {
  const p = repoPaths(ws({ root: '/ws' }));
  assert.deepEqual(Object.entries(p), [['web', path.join('/ws', 'myapp-web')], ['api', path.join('/ws', 'myapp-api')]]);
  assert.deepEqual(repoPaths(ws({ repos: [] })), {});
});
