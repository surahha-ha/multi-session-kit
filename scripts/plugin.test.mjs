// 플러그인 매니페스트 · 훅 · 문서의 경로 표기 시험. 실행: node --test scripts/plugin.test.mjs
// 검사 함수는 글과 파일 목록만 받고 「파일:줄 · 까닭」 목록을 돌려준다. 빈 목록이면 잘못이 없다.
// 옛 설치 경로는 조각을 이어 만든다. 그대로 적으면 이 파일이 5번 검사에 걸린다.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = '.claude-plugin/plugin.json';
const NOTICE_HOOK = '${CLAUDE_PLUGIN_ROOT}/skills/control-session/new-decisions.mjs';
const KIT_MEANING = '`<KIT>` 은 이 문서가 든 폴더의 위 폴더(`skills`)다. 절대 경로로 바꿔 쓴다.';
const OLD_HOME = '~/' + '.claude/';
const OLD_PATHS = ['skills/control-session', 'skills/work-session', 'commands/'].map((p) => OLD_HOME + p);

// ---- 검사 함수 ----

/** 줄마다 정규식에 맞는 것 -> [{ line, match }] */
const find = (text, regex) => text.split('\n').flatMap((s, i) => [...s.matchAll(regex)].map((match) => ({ line: i + 1, match })));

/** 레포 경로가 목록에 있는가. 빗금으로 끝나면 폴더로 본다. 대소문자를 가린다. */
function has(files, target) {
  const p = path.posix.normalize(target);
  return p === './' || (p.endsWith('/') ? files.some((f) => f.startsWith(p)) : files.includes(p));
}

const isSkillBody = (file) => /^skills\/[^/]+\/SKILL\.md$/.test(file);
const isCommand = (file) => /^commands\/.+\.md$/.test(file);
const isSnippet = (file) => /^snippets\/.+\.md$/.test(file);
/** Read 로 읽는 md 와 틀. 변수가 풀리지 않는다. */
const isAttached = (file) => /^skills\/.+\.md$/.test(file) && !isSkillBody(file);
const isKitDoc = (file) => isSkillBody(file) || isAttached(file) || isCommand(file) || isSnippet(file);

/** 1. manifests 는 { plugin.json 의 레포 경로: 내용 } 이다. */
function checkMarketplace(marketplace, manifests) {
  if (!marketplace.plugins?.length) return ['marketplace.json · 플러그인 항목이 없다'];
  return marketplace.plugins.flatMap(({ name, source }) => {
    const manifest = typeof source === 'string' ? manifests[path.posix.join(source, MANIFEST)] : undefined;
    if (!manifest) return [`marketplace.json · ${name} 의 source 에 plugin.json 이 없다: ${JSON.stringify(source)}`];
    return manifest.name === name ? [] : [`marketplace.json · 이름이 다르다: ${name} · plugin.json 은 ${manifest.name}`];
  });
}

/** 2 */
function checkHooks(config, files) {
  const handlers = Object.values(config.hooks).flat().flatMap((group) => group.hooks);
  const missing = handlers.flatMap((h) => [h.command, ...(h.args ?? [])])
    .flatMap((s) => [...s.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]*)/g)].map((m) => m[1]))
    .filter((p) => !has(files, p))
    .map((p) => `hooks.json · 없는 파일: ${p}`);
  const notices = (config.hooks.UserPromptSubmit ?? []).flatMap((group) => group.hooks)
    .filter((h) => [h.command, ...(h.args ?? [])].some((s) => s.includes(NOTICE_HOOK)));
  return notices.length === 1 ? missing : [...missing, `hooks.json · UserPromptSubmit 의 알림 훅이 ${notices.length}개다`];
}

/** 3 */
function checkAttachedVariables(file, text) {
  if (!isAttached(file) && !isSnippet(file)) return [];
  return find(text, /\$\{CLAUDE_/g).map(({ line }) => `${file}:${line} · 이 글에서는 변수가 풀리지 않는다`);
}

/** 4 */
function checkCommandVariables(file, text) {
  if (!isCommand(file)) return [];
  return find(text, /\$\{CLAUDE_SKILL_DIR\}/g).map(({ line }) => `${file}:${line} · 커맨드에서는 CLAUDE_SKILL_DIR 이 풀리지 않는다`);
}

/** 5 */
function checkOldPaths(file, text) {
  if (file === 'INSTALL.md' || file.startsWith('docs/')) return [];
  const other = file === 'snippets/handoff-worktree-branch.md' ? `${OLD_HOME}commands/handoff.md` : null;
  return text.split('\n').flatMap((s, i) => {
    const rest = other ? s.replaceAll(other, '') : s;
    return OLD_PATHS.filter((p) => rest.includes(p)).map((p) => `${file}:${i + 1} · 옛 설치 경로: ${p}`);
  });
}

/** 6 */
function checkTargets(file, text, files) {
  const bases = { '<KIT>': 'skills' };
  if (isSkillBody(file)) bases['${CLAUDE_SKILL_DIR}'] = path.posix.dirname(file);
  if (isSkillBody(file) || isCommand(file)) bases['${CLAUDE_PLUGIN_ROOT}'] = '.';
  else if (!isAttached(file)) return [];
  return find(text, /(<KIT>|\$\{[^}]*\})\/([\w./-]*)/g).flatMap(({ line, match: [whole, base, rest] }) => {
    // 문장 끝의 마침표는 경로가 아니다.
    const known = base in bases && has(files, `${bases[base]}/${rest.replace(/\.+$/, '')}`);
    return known ? [] : [`${file}:${line} · 없는 파일: ${whole}`];
  });
}

/** 7 */
function checkKitMeaning(file, text) {
  const first = text.indexOf('<KIT>');
  if (!isKitDoc(file) || first === -1) return [];
  const meaning = text.indexOf(KIT_MEANING);
  if (meaning !== -1 && meaning < first) return [];
  const line = text.slice(0, first).split('\n').length;
  return [`${file}:${line} · <KIT> 의 뜻을 적은 줄이 ${meaning === -1 ? '없다' : '처음 쓰는 자리보다 뒤에 있다'}`];
}

// ---- 지금 레포 ----

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const readJson = (file) => JSON.parse(read(file));
// 아직 add 하지 않은 새 파일도 본다. 커밋하기 전에 잡는다.
const FILES = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0').filter((f) => f && existsSync(path.join(ROOT, f)));

/** 대상 파일이 하나도 없으면 실패한다. 빈 범위는 통과가 아니다. */
function checkRepo(isTarget, check) {
  const targets = FILES.filter(isTarget);
  assert.notEqual(targets.length, 0, '검사할 파일이 없다');
  assert.deepEqual(targets.flatMap((f) => check(f, read(f), FILES)), []);
}

// ---- 시험 ----

const SKILL = 'skills/control-session/SKILL.md';
const DOC = 'skills/control-session/DECISIONS.md';
const TEMPLATE = 'skills/work-session/PROGRESS_TEMPLATE.md';
const COMMAND = 'commands/pair-status.md';
const SNIPPET = 'snippets/handoff-worktree-branch.md';
const SCRIPT = 'skills/control-session/decide.mjs';
const KNOWN = [SKILL, DOC, TEMPLATE, COMMAND, SNIPPET, SCRIPT, 'skills/control-session/new-decisions.mjs'];

test('1. marketplace 항목은 같은 이름의 plugin.json 을 가리킨다', () => {
  const manifests = { [MANIFEST]: { name: 'kit' } };
  const market = (over) => ({ plugins: [{ name: 'kit', source: './', ...over }] });
  assert.deepEqual(checkMarketplace(market(), manifests), []);
  assert.deepEqual(checkMarketplace(market({ name: 'kit2' }), manifests), ['marketplace.json · 이름이 다르다: kit2 · plugin.json 은 kit']);
  assert.deepEqual(checkMarketplace(market({ source: './kit' }), manifests), ['marketplace.json · kit 의 source 에 plugin.json 이 없다: "./kit"']);
  assert.deepEqual(checkMarketplace({ plugins: [] }, manifests), ['marketplace.json · 플러그인 항목이 없다']);
});

test('1. 지금 레포', () => {
  const manifests = Object.fromEntries(FILES.filter((f) => f.endsWith(MANIFEST)).map((f) => [f, readJson(f)]));
  assert.deepEqual(checkMarketplace(readJson('.claude-plugin/marketplace.json'), manifests), []);
});

test('2. 훅은 있는 파일을 가리키고 알림 훅은 하나다', () => {
  const hook = { type: 'command', command: 'node', args: [NOTICE_HOOK] };
  const config = (...hooks) => ({ hooks: { UserPromptSubmit: [{ hooks }] } });
  assert.deepEqual(checkHooks(config(hook), KNOWN), []);
  assert.deepEqual(checkHooks(config(hook), []), ['hooks.json · 없는 파일: skills/control-session/new-decisions.mjs']);
  const gone = { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/skills/gone.mjs"' };
  assert.deepEqual(checkHooks(config(hook, gone), KNOWN), ['hooks.json · 없는 파일: skills/gone.mjs']);
  assert.deepEqual(checkHooks(config(hook, hook), KNOWN), ['hooks.json · UserPromptSubmit 의 알림 훅이 2개다']);
  assert.deepEqual(checkHooks({ hooks: { Stop: [{ hooks: [hook] }] } }, KNOWN), ['hooks.json · UserPromptSubmit 의 알림 훅이 0개다']);
});

test('2. 지금 레포', () => {
  assert.deepEqual(checkHooks(readJson('hooks/hooks.json'), FILES), []);
});

test('3. 딸린 md · 틀 · snippets 에는 CLAUDE_ 변수를 쓰지 않는다', () => {
  const text = '첫 줄\nnode "${CLAUDE_PLUGIN_ROOT}/x.mjs"\n';
  for (const file of [DOC, TEMPLATE, SNIPPET]) {
    assert.deepEqual(checkAttachedVariables(file, text), [`${file}:2 · 이 글에서는 변수가 풀리지 않는다`]);
    assert.deepEqual(checkAttachedVariables(file, 'node "<KIT>/x.mjs"\n'), []);
  }
  for (const file of [SKILL, COMMAND]) assert.deepEqual(checkAttachedVariables(file, text), []);
});

test('3. 지금 레포', () => {
  checkRepo((f) => isAttached(f) || isSnippet(f), checkAttachedVariables);
});

test('4. 커맨드에는 CLAUDE_SKILL_DIR 을 쓰지 않는다', () => {
  const text = '첫 줄\nnode "${CLAUDE_SKILL_DIR}/x.mjs"\n';
  assert.deepEqual(checkCommandVariables(COMMAND, text), [`${COMMAND}:2 · 커맨드에서는 CLAUDE_SKILL_DIR 이 풀리지 않는다`]);
  assert.deepEqual(checkCommandVariables(COMMAND, 'node "${CLAUDE_PLUGIN_ROOT}/x.mjs"\n'), []);
  assert.deepEqual(checkCommandVariables(SKILL, text), []);
});

test('4. 지금 레포', () => {
  checkRepo(isCommand, checkCommandVariables);
});

test('5. 옛 설치 경로는 정한 파일에만 남는다', () => {
  for (const old of OLD_PATHS) {
    const text = `첫 줄\nnode ${old}/x\n`;
    for (const file of [SKILL, SNIPPET, 'README.md', SCRIPT]) assert.deepEqual(checkOldPaths(file, text), [`${file}:2 · 옛 설치 경로: ${old}`]);
    for (const file of ['INSTALL.md', 'docs/a.md']) assert.deepEqual(checkOldPaths(file, text), []);
  }
  const handoff = `${OLD_HOME}commands/handoff.md`;
  assert.deepEqual(checkOldPaths(SNIPPET, handoff), []);
  assert.equal(checkOldPaths(COMMAND, handoff).length, 1);
  assert.equal(checkOldPaths(SNIPPET, `${handoff} ${OLD_HOME}commands/pair-status.md`).length, 1);
});

test('5. 지금 레포', () => {
  checkRepo(() => true, checkOldPaths);
});

test('6. 문서가 가리키는 파일이 있다', () => {
  const good = [
    [SKILL, '"${CLAUDE_SKILL_DIR}/decide.mjs" 와 `${CLAUDE_SKILL_DIR}/` 와 "${CLAUDE_PLUGIN_ROOT}/skills/work-session/PROGRESS_TEMPLATE.md".'],
    [COMMAND, '파일은 ${CLAUDE_PLUGIN_ROOT}/skills/control-session/decide.mjs.'],
    [DOC, 'node "<KIT>/control-session/decide.mjs" export <트랙>'],
  ];
  for (const [file, text] of good) assert.deepEqual(checkTargets(file, text, KNOWN), []);
  const bad = [
    [SKILL, '${CLAUDE_SKILL_DIR}/PROGRESS_TEMPLATE.md'], // 다른 스킬 폴더의 파일이다
    [SKILL, '${CLAUDE_PLUGIN_ROOT}/control-session/decide.mjs'],
    [SKILL, '${CLAUDE_SKILL_ROOT}/decide.mjs'], // 없는 변수다
    [COMMAND, '${CLAUDE_PLUGIN_ROOT}/skills/control-session/Decide.mjs'],
    [DOC, '<KIT>/skills/control-session/decide.mjs'],
    [DOC, '<KIT>/gone/'],
  ];
  for (const [file, target] of bad) assert.deepEqual(checkTargets(file, `첫 줄\nnode "${target}"\n`, KNOWN), [`${file}:2 · 없는 파일: ${target}`]);
});

test('6. 지금 레포', () => {
  checkRepo((f) => isSkillBody(f) || isCommand(f) || isAttached(f), checkTargets);
});

test('7. <KIT> 의 뜻은 처음 쓰는 자리보다 앞에 있다', () => {
  const use = 'node "<KIT>/control-session/decide.mjs"';
  assert.deepEqual(checkKitMeaning(DOC, `- ${KIT_MEANING}\n${use}\n`), []);
  assert.deepEqual(checkKitMeaning(DOC, '경로가 없다\n'), []);
  assert.deepEqual(checkKitMeaning(DOC, `첫 줄\n${use}\n`), [`${DOC}:2 · <KIT> 의 뜻을 적은 줄이 없다`]);
  assert.deepEqual(checkKitMeaning(DOC, `${use}\n${KIT_MEANING}\n`), [`${DOC}:1 · <KIT> 의 뜻을 적은 줄이 처음 쓰는 자리보다 뒤에 있다`]);
});

test('7. 지금 레포', () => {
  checkRepo(isKitDoc, checkKitMeaning);
});
