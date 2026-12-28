// 푸시 때의 유출 검사 시험. 훅을 건너뛴 커밋(--no-verify)이 공개되기 전에 막히는지 본다.
// 실행: node --test scripts/leak-check.test.mjs scripts/leak-check-push.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertStopped, BAD_MAIL, makeRepo, WORD, WORD_KO } from './leak-check.testkit.mjs';

let pushed;
/** 첫 커밋을 main 으로 민 레포와 bare 원격. */
function makePushed() {
  pushed ??= makeFirstPush();
  const repo = makeRepo({ from: pushed });
  return {
    ...repo,
    /** 훅 없이 커밋하고 짧은 sha 를 준다. files: { 이름: 내용 } */
    sneak: (files, { message = '고침', env = {}, args = [] } = {}) => {
      for (const [name, body] of Object.entries(files)) repo.write(name, body);
      repo.must('add', '.');
      const r = repo.run('git', ['commit', '-q', '--no-verify', '--allow-empty', '-m', message, ...args], { env });
      assert.equal(r.code, 0, r.out);
      return repo.must('rev-parse', '--short=7', 'HEAD').trim();
    },
    push: (...args) => repo.git('push', 'origin', ...args),
    /** 원격의 브랜치와 태그 -> { ref: sha } */
    remote: () => Object.fromEntries(repo.must('ls-remote', '--refs', 'origin').trim().split('\n').map((l) => l.split('\t').reverse())),
  };
}

// 원격을 .git 안에 상대 경로로 둔다. 레포를 복사하면 원격도 따로 생긴다.
function makeFirstPush() {
  const repo = makeRepo();
  repo.must('init', '-q', '--bare', '.git/remote.git');
  repo.must('remote', 'add', 'origin', '.git/remote.git');
  repo.must('checkout', '-q', '-b', 'main');
  repo.must('add', '.');
  repo.must('commit', '-q', '-m', '첫 커밋');
  repo.must('push', '-q', 'origin', 'main');
  return repo.dir;
}

const countOf = (text, part) => text.split(part).length - 1;

test('푸시: 깨끗한 푸시 · 새 브랜치 첫 푸시 · 바뀐 것 없는 푸시 · 삭제 푸시는 통과한다', () => {
  const repo = makePushed();
  const passes = (...args) => {
    const r = repo.push(...args);
    assert.equal(r.code, 0, r.out);
  };
  repo.sneak({ 'a.txt': '깨끗하다\n' });
  passes('main');
  assert.equal(repo.remote()['refs/heads/main'], repo.must('rev-parse', 'main').trim());

  repo.must('checkout', '-q', '-b', 'side');
  // GitHub 화면에서 병합한 커밋의 커미터
  repo.sneak({ 'b.txt': '깨끗하다\n' }, { env: { GIT_COMMITTER_NAME: 'GitHub', GIT_COMMITTER_EMAIL: 'noreply@github.com' } });
  passes('side');
  passes('side');
  repo.must('tag', '-a', 'v1', '-m', '첫 판');
  passes('v1');
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main', 'refs/heads/side', 'refs/tags/v1']);
  passes(':side');
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main', 'refs/tags/v1']);
});

test('푸시: --no-verify 커밋이 든 브랜치를 병합하면 그 커밋을 짚어 막는다', () => {
  const repo = makePushed();
  const before = repo.remote();
  repo.must('checkout', '-q', '-b', 'side');
  const bad = repo.sneak({ 'side.txt': `첫 줄\n${WORD}\n` });
  repo.sneak({ 'side.txt': '지웠다\n' }); // 뒤에서 지워도 이력에 남는다
  repo.must('checkout', '-q', 'main');
  repo.must('merge', '-q', '--no-ff', '-m', '병합', 'side');
  assertStopped(repo.push('main'), [`${bad} side.txt:2 · 금지 낱말`], [WORD]);
  assert.deepEqual(repo.remote(), before);
});

test('푸시: 원격에 생길 브랜치 · 태그 이름의 금지 낱말을 막는다. 로컬 이름만 그러면 통과한다', () => {
  const repo = makePushed();
  repo.must('checkout', '-q', '-b', `feat/${WORD}`);
  repo.must('tag', `v1-${WORD}`);
  assertStopped(repo.push(`feat/${WORD}`), ['refs/heads/feat/*** · 금지 낱말(브랜치 · 태그 이름)'], [WORD]);
  assertStopped(repo.push(`v1-${WORD}`), ['refs/tags/v1-*** · 금지 낱말(브랜치 · 태그 이름)'], [WORD]);
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main']);

  const renamed = repo.push(`feat/${WORD}:refs/heads/side`);
  assert.equal(renamed.code, 0, renamed.out);
  // 잘못 올린 이름을 지우는 푸시는 막지 않는다.
  repo.must('push', '-q', '--no-verify', 'origin', `feat/${WORD}`);
  const removed = repo.push(`:feat/${WORD}`);
  assert.equal(removed.code, 0, removed.out);
});

test('푸시: 병합 커밋이 스스로 더한 내용을 막는다. 이미 공개된 이력으로는 막지 않는다', () => {
  const repo = makePushed();
  repo.must('checkout', '-q', '-b', 'side');
  repo.sneak({ 'side.txt': '깨끗하다\n' });
  repo.must('checkout', '-q', 'main');
  repo.sneak({ 'old.txt': `${WORD}\n` });
  repo.must('push', '-q', '--no-verify', 'origin', 'main'); // 이미 공개된 유출
  repo.must('checkout', '-q', 'side');
  repo.must('merge', '-q', '--no-ff', '-m', '병합', 'main');
  const ok = repo.push('side');
  assert.equal(ok.code, 0, ok.out);

  repo.must('checkout', '-q', 'main');
  repo.sneak({ 'main.txt': '깨끗하다\n' });
  repo.must('checkout', '-q', 'side');
  repo.must('merge', '-q', '--no-ff', '--no-commit', 'main');
  const merge = repo.sneak({ 'evil.txt': `${WORD}\n` });
  assertStopped(repo.push('side'), [`${merge} evil.txt:1 · 금지 낱말`], [WORD]);
});

test('푸시: 루트 커밋 · 바꾼 파일 이름 · 태그로만 닿는 커밋을 본다', () => {
  const repo = makePushed();
  repo.must('checkout', '-q', '--orphan', 'fresh');
  const root = repo.sneak({ 'root.txt': `${WORD_KO}\n` });
  assertStopped(repo.push('fresh'), [`${root} root.txt:1 · 금지 낱말`], [WORD_KO]);

  repo.must('checkout', '-q', 'main');
  repo.sneak({ 'a.txt': '깨끗하다\n' });
  repo.must('mv', 'a.txt', `${WORD}.txt`);
  const renamed = repo.sneak({});
  repo.must('tag', 'light');
  repo.must('tag', '-a', 'annotated', '-m', '첫 판');
  for (const tag of ['light', 'annotated']) {
    assertStopped(repo.push(tag), [`${renamed} ***.txt:0 · 금지 낱말(파일 이름)`], [WORD]);
  }
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main']);
});

test('푸시: 커밋 메시지와 태그 메시지를 # 줄까지 본다', () => {
  const repo = makePushed();
  const bad = repo.sneak({}, { message: `제목\n\n# ${WORD}`, args: ['--cleanup=verbatim'] });
  assertStopped(repo.push('main'), [`${bad} 커밋 메시지:3 · 금지 낱말`], [WORD]);

  repo.must('reset', '-q', '--hard', 'origin/main');
  repo.must('tag', '-a', 'v1', '--cleanup=verbatim', '-m', `첫 판\n# ${WORD_KO}`);
  const tag = repo.must('rev-parse', '--short=7', 'v1').trim();
  assertStopped(repo.push('v1'), [`${tag} 태그 메시지:2 · 금지 낱말`], [WORD_KO]);
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main']);
});

test('푸시: 작성자 · 커미터의 메일은 허용 목록 밖이면, 이름은 금지 낱말이면 막는다', () => {
  const noDomain = ['someone', 'mypc'].join('@');
  const cases = [
    [{ GIT_AUTHOR_EMAIL: BAD_MAIL }, '작성자 · 메일 주소', BAD_MAIL],
    [{ GIT_COMMITTER_EMAIL: noDomain }, '커미터 · 메일 주소', noDomain],
    [{ GIT_AUTHOR_NAME: `${WORD_KO} 개발팀` }, '작성자 · 금지 낱말', WORD_KO],
    [{ GIT_COMMITTER_EMAIL: `${WORD}@users.noreply.github.com` }, '커미터 · 금지 낱말', WORD],
  ];
  const repo = makePushed();
  for (const [env, expected, secret] of cases) {
    repo.must('reset', '-q', '--hard', 'origin/main');
    const bad = repo.sneak({}, { env });
    const r = repo.push('main');
    assertStopped(r, [`${bad} ${expected}`], [secret]);
    assert.equal(countOf(r.out, bad), 1, r.out);
  }
  repo.must('reset', '-q', '--hard', 'origin/main');
  const tagged = repo.run('git', ['tag', '-a', 'v1', '-m', '첫 판'], { env: { GIT_COMMITTER_EMAIL: BAD_MAIL } });
  assert.equal(tagged.code, 0, tagged.out);
  assertStopped(repo.push('v1'), ['태그 작성자 · 메일 주소'], [BAD_MAIL]);
});

test('푸시: 여러 커밋에 되풀이된 지적은 처음 커밋 한 줄로 줄이고, 새 지적은 따로 알린다', () => {
  const repo = makePushed();
  const env = { GIT_AUTHOR_EMAIL: BAD_MAIL };
  const first = repo.sneak({ 'a.txt': `${WORD}\n` }, { env });
  repo.sneak({ 'a.txt': `줄이 밀린다\n${WORD}\n` }, { env });
  const third = repo.sneak({ 'a.txt': `줄이 밀린다\n${WORD}\n${WORD_KO}\n` }, { env });
  const r = repo.push('main');
  assertStopped(r, [
    `${first} a.txt:1 · 금지 낱말 (뒤 커밋 2개에도 있다)`,
    `${first} 작성자 · 메일 주소 (뒤 커밋 2개에도 있다)`,
    `${third} a.txt:3 · 금지 낱말`,
  ], [WORD, WORD_KO, BAD_MAIL]);
  assert.equal(countOf(r.out, 'a.txt:'), 2, r.out);
  assert.equal(countOf(r.out, '작성자'), 1, r.out);
});

test('푸시: 커밋이 아닌 것을 가리키는 태그는 검사하지 못하므로 막는다', () => {
  const repo = makePushed();
  repo.write('blob.txt', `${WORD}\n`);
  const blob = repo.must('hash-object', '-w', 'blob.txt').trim();
  repo.must('tag', 'raw', blob);
  assertStopped(repo.push('raw'), ['검사하지 못해 막는다'], [WORD]);
  assert.deepEqual(Object.keys(repo.remote()), ['refs/heads/main']);
});
