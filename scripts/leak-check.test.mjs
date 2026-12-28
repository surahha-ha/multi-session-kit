// 커밋 때의 유출 검사 시험. 실행: node --test scripts/leak-check.test.mjs scripts/leak-check-push.test.mjs
// 걸려야 하는 값은 조각을 이어 만든다. 그대로 적으면 이 파일의 커밋이 막힌다.
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { assertBlocked, assertStopped, BAD_MAIL, LIST, makeRepo, TMP, WORD, WORD_KO } from './leak-check.testkit.mjs';

const BAD_IP = ['10', '20', '30', '40'].join('.');
const BAD_IP6 = 'fd00:' + ':12:34';
const HOSTS = [
  'http://' + 'wiki/page',
  'mqtt://' + 'broker:1883',
  'db.prod.' + 'internal',
  'nas01.' + 'local',
  'files.' + 'lan',
  'ip-10-20-' + '30-40',
];

test('금지 낱말이 든 커밋을 막고 파일:줄 · 종류만 알린다', () => {
  const repo = makeRepo();
  repo.write('a.txt', `첫 줄\n앞${WORD}Api 뒤\n${WORD_KO}에서\n`);
  repo.must('add', 'a.txt');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['a.txt:2 · 금지 낱말', 'a.txt:3 · 금지 낱말'], [WORD, WORD_KO]);
});

test('메시지의 금지 낱말을 막는다. -m 의 # 줄도 본다', () => {
  const repo = makeRepo();
  repo.write('a.txt', '깨끗하다\n');
  repo.must('add', 'a.txt');
  for (const message of [`제목\n\n${WORD} 반영`, `제목\n\n# ${WORD}`]) {
    assertBlocked(repo, repo.git('commit', '-m', message), ['커밋 메시지:3 · 금지 낱말'], [WORD]);
  }
});

test('편집기로 쓴 메시지는 본문만 본다. git 이 지우는 안내 줄로 막지 않는다', () => {
  const repo = makeRepo();
  const editor = path.join(TMP, 'editor.mjs');
  writeFileSync(editor, `import { readFileSync, writeFileSync } from 'node:fs';
const f = process.argv[2];
writeFileSync(f, process.env.TEST_BODY + '\\n' + readFileSync(f, 'utf8'));
`);
  const slash = (p) => p.replaceAll('\\', '/');
  const commit = (body) => repo.run('git', ['commit'], { env: { GIT_EDITOR: `"${slash(process.execPath)}" "${slash(editor)}"`, TEST_BODY: body } });
  repo.write('a.txt', '깨끗하다\n');
  repo.write(`${WORD}.txt`, '추적 안 함\n'); // 안내 줄에 이름이 나온다
  repo.must('add', 'a.txt');
  assertBlocked(repo, commit(`${WORD} 반영`), ['커밋 메시지:1 · 금지 낱말'], []);
  const ok = commit('제목');
  assert.equal(ok.code, 0, ok.out);
  assert.equal(repo.commits(), 1);
});

test('IP · 메일 · 내부 호스트를 막는다', () => {
  const cases = [[BAD_IP, 'IP 주소'], [BAD_IP6, 'IP 주소'], [BAD_MAIL, '메일 주소'], ...HOSTS.map((h) => [h, '내부 호스트'])];
  const repo = makeRepo();
  repo.write('a.txt', cases.map(([v]) => `값은 ${v} 이다.\n`).join(''));
  repo.must('add', 'a.txt');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), cases.map(([, kind], i) => `a.txt:${i + 1} · ${kind}`), cases.map(([v]) => v));
});

test('예시값과 비슷한 꼴은 통과시킨다', () => {
  const repo = makeRepo();
  repo.write('a.txt', [
    '127.0.0.1 0.0.0.0 192.0.2.7 ::1 2001:db8::1',
    'a@example.com b@example.invalid 1+c@users.noreply.github.com git@github.com:o/r.git',
    'http://localhost:5173 http://127.0.0.1:80 https://example.com/a https://<host>/x https://${HOST}/x',
    'CLAUDE.local.md settings.local.json .env.local settings.local this.internal',
    'pkg@1.2.3 10.0.19045.3000 12:30:45 a::before std::string chrome://settings',
  ].join('\n'));
  repo.must('add', '.');
  const r = repo.git('commit', '-m', '추가 a@example.com');
  assert.equal(r.code, 0, r.out);
  assert.equal(repo.commits(), 1);
});

test('목록이 없거나 비면 막고 만드는 자리를 알린다', () => {
  const empty = path.join(TMP, 'empty.txt');
  writeFileSync(empty, '# 주석만\n\n');
  const home = path.join(TMP, 'home');
  mkdirSync(home);
  const cases = [
    [{ list: path.join(TMP, 'none.txt') }, 'SESSION_KIT_DENYLIST'],
    [{ list: empty }, 'SESSION_KIT_DENYLIST'],
    [{ list: null, env: { HOME: home, USERPROFILE: home } }, '~/.claude/session-kit/denylist.txt'],
  ];
  for (const [options, where] of cases) {
    const repo = makeRepo(options);
    repo.write('a.txt', '깨끗하다\n');
    repo.must('add', 'a.txt');
    assertBlocked(repo, repo.git('commit', '-m', '추가'), ['목록이 없거나 비었다', where], []);
  }
});

test('환경 변수가 없으면 홈의 기본 자리를 읽는다', () => {
  const home = path.join(TMP, 'home2');
  mkdirSync(path.join(home, '.claude/session-kit'), { recursive: true });
  cpSync(LIST, path.join(home, '.claude/session-kit/denylist.txt'));
  const repo = makeRepo({ list: null, env: { HOME: home, USERPROFILE: home } });
  repo.write('a.txt', `${WORD}\n`);
  repo.must('add', 'a.txt');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['a.txt:1 · 금지 낱말'], [WORD]);
});

test('인덱스 내용을 본다. 스테이징 안 한 변경은 보지 않는다', () => {
  const repo = makeRepo();
  repo.write('a.txt', `${WORD}\n`);
  repo.must('add', 'a.txt');
  repo.write('a.txt', '작업 폴더만 깨끗하다\n');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['a.txt:1 · 금지 낱말'], [WORD]);

  repo.must('add', 'a.txt');
  repo.write('a.txt', `${WORD}\n`);
  const r = repo.git('commit', '-m', '추가');
  assert.equal(r.code, 0, r.out);
});

test('이름이 한글인 파일도 보고, 이름에 든 금지 낱말은 가린다', () => {
  const repo = makeRepo();
  repo.write('문서/회의 기록.md', `가\n${WORD}\n`);
  repo.write(`문서/${WORD_KO}-${WORD}.md`, '깨끗하다\n');
  repo.must('add', '문서');
  assertBlocked(repo, repo.git('commit', '-m', '추가'),
    ['문서/회의 기록.md:2 · 금지 낱말', '문서/***-***.md:0 · 금지 낱말(파일 이름)'], [WORD, WORD_KO]);
});

test('CP949 · UTF-16 파일의 한글 낱말도 찾는다', () => {
  const repo = makeRepo({ list: path.join(TMP, 'ko.txt') });
  writeFileSync(path.join(TMP, 'ko.txt'), '가나\n');
  repo.write('cp949.txt', Buffer.from([0xb0, 0xa1, 0xb3, 0xaa, 0x0a])); // 「가나」
  repo.write('utf16.txt', Buffer.from('\ufeff가나\n', 'utf16le'));
  repo.must('add', '.');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['cp949.txt:1 · 금지 낱말', 'utf16.txt:1 · 금지 낱말'], []);
});

test('--all 은 이미 커밋된 파일까지 본다', () => {
  const repo = makeRepo();
  repo.write('old.txt', `${WORD}\n`);
  repo.must('add', '.');
  repo.must('commit', '--no-verify', '-q', '-m', '훅 이전');
  assert.equal(repo.check().code, 0);
  const all = repo.check('--all');
  assert.equal(all.code, 1, all.out);
  assert.ok(all.out.includes('old.txt:1 · 금지 낱말'), all.out);
});

test('autocrlf 로 다시 체크아웃해도 훅이 LF 로 남아 동작한다', () => {
  const repo = makeRepo();
  repo.must('config', 'core.autocrlf', 'true');
  repo.must('add', '.');
  repo.must('commit', '-q', '-m', '추가');
  rmSync(path.join(repo.dir, '.githooks'), { recursive: true });
  repo.must('checkout', '--', '.githooks');
  assert.ok(!readFileSync(path.join(repo.dir, '.githooks/pre-commit'), 'utf8').includes('\r'));
  repo.write('a.txt', `${WORD}\n`);
  repo.must('add', 'a.txt');
  assert.notEqual(repo.git('commit', '-m', '추가').code, 0);
  assert.equal(repo.commits(), 1);
});

test('목록의 줄 끝 주석을 뗀다. 낱말에 붙은 # 은 남긴다', () => {
  const list = path.join(TMP, 'comment.txt');
  writeFileSync(list, `${WORD}   # 설명\n${WORD_KO}\t# 설명\nzoo#1\n   # 들여 쓴 주석\n`);
  const repo = makeRepo({ list });
  repo.write('a.txt', `${WORD}\n${WORD_KO}\n앞 zoo#1 뒤\nzoo 는 낱말이 아니다. # 설명\n`);
  repo.must('add', 'a.txt');
  const r = repo.git('commit', '-m', '추가');
  assertBlocked(repo, r, ['a.txt:1 · 금지 낱말', 'a.txt:2 · 금지 낱말', 'a.txt:3 · 금지 낱말'], [WORD, WORD_KO]);
  assert.ok(!r.out.includes('a.txt:4'), r.out);
});

test('깨진 바이트가 든 UTF-8 파일도 한글 낱말을 찾고 줄 번호가 맞다', () => {
  const repo = makeRepo();
  repo.write('utf8.txt', Buffer.concat([Buffer.from([0xb0, 0x0a, 0xff, 0x0d, 0x0a]), Buffer.from(`셋째 줄\n${WORD_KO}\n`)]));
  // WORD_KO 의 CP949 바이트. 첫 줄은 짝 없는 앞 바이트로 끝난다.
  repo.write('cp949.txt', Buffer.from([0xb0, 0x0a, 0xbe, 0xf3, 0xb7, 0xe8, 0xb8, 0xbb, 0xbb, 0xf3, 0xbb, 0xe7, 0x0a]));
  repo.must('add', '.');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['utf8.txt:4 · 금지 낱말', 'cp949.txt:2 · 금지 낱말'], [WORD_KO]);
});

test('금지 낱말 목록이 CP949 여도 낱말을 읽고, 깨진 바이트만 있는 줄은 막지 않는다', () => {
  const list = path.join(TMP, 'cp949-list.txt');
  writeFileSync(list, Buffer.from([0xb0, 0xa1, 0xb3, 0xaa, 0x0a])); // 「가나」. UTF-8 로 읽으면 모두 깨진 글자다
  const repo = makeRepo({ list });
  repo.write('broken.txt', Buffer.alloc(12, 0xff));
  repo.must('add', 'broken.txt');
  const ok = repo.git('commit', '-m', '추가');
  assert.equal(ok.code, 0, ok.out);
  repo.write('a.txt', '가나\n');
  repo.must('add', 'a.txt');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), ['a.txt:1 · 금지 낱말'], ['가나'], 1);
});

test('그림 배율 · 판 · 서비스 이름은 메일로 보지 않는다. 비슷한 꼴의 메일은 막는다', () => {
  const repo = makeRepo();
  repo.write('a.txt', 'icon@2x.png icon@1.5x.webp\npkg@1.0.0-beta.rc actions/x@v1.2.3-rc.next\ngetty@tty1.service\n');
  repo.must('add', '.');
  const ok = repo.git('commit', '-m', '추가');
  assert.equal(ok.code, 0, ok.out);

  const mails = ['mail.zoo.kr.png', '2x.zoo.kr', '1.0.0.zoo.kr', '3zoo.com', 'mail.zoo.service'].map((d) => ['someone', d].join('@'));
  repo.write('b.txt', mails.join('\n'));
  repo.must('add', '.');
  assertBlocked(repo, repo.git('commit', '-m', '추가'), mails.map((_, i) => `b.txt:${i + 1} · 메일 주소`), mails, 1);
});

test('하위 폴더에서 돌려도 --all 과 스테이징 검사가 레포 전체를 본다', () => {
  const repo = makeRepo();
  repo.must('config', 'diff.relative', 'true');
  repo.write('top.txt', `${WORD}\n`);
  repo.write('sub/in.txt', '깨끗하다\n');
  repo.must('add', '.');
  const cwd = path.join(repo.dir, 'sub');
  for (const args of [[], ['--all']]) {
    const r = repo.run(process.execPath, ['../scripts/leak-check.mjs', ...args], { cwd });
    assert.equal(r.code, 1, r.out);
    assert.ok(r.out.includes(' top.txt:1 · 금지 낱말'), r.out);
  }
  assertBlocked(repo, repo.run('git', ['commit', '-m', '추가'], { cwd }), [' top.txt:1 · 금지 낱말'], [WORD]);
});

test('이름만 바꾼 커밋과 commit -a 도 막는다', () => {
  const repo = makeRepo();
  repo.write('a.txt', '깨끗하다\n');
  repo.must('add', '.');
  repo.must('commit', '-q', '-m', '추가');
  repo.must('mv', 'a.txt', `${WORD}.txt`);
  assertBlocked(repo, repo.git('commit', '-m', '이름'), ['***.txt:0 · 금지 낱말(파일 이름)'], [WORD], 1);
  repo.must('mv', `${WORD}.txt`, 'a.txt');
  repo.write('a.txt', `깨끗하다\n${WORD}\n`);
  assertBlocked(repo, repo.git('commit', '-am', '고침'), ['a.txt:2 · 금지 낱말'], [WORD], 1);
});

test('git worktree 에서 한 커밋도 막는다', () => {
  const repo = makeRepo();
  repo.must('add', '.');
  repo.must('commit', '-q', '-m', '추가');
  const tree = `${repo.dir}-tree`;
  repo.must('worktree', 'add', '-q', '-b', 'side', tree);
  const inTree = (...args) => repo.run('git', args, { cwd: tree });
  writeFileSync(path.join(tree, 'a.txt'), `${WORD}\n`);
  assert.equal(inTree('add', 'a.txt').code, 0);
  assertStopped(inTree('commit', '-m', '추가'), ['a.txt:1 · 금지 낱말'], [WORD]);
  assert.equal(inTree('rev-list', '--count', 'HEAD').out.trim(), '1');

  writeFileSync(path.join(tree, 'a.txt'), '깨끗하다\n');
  assert.equal(inTree('add', 'a.txt').code, 0);
  const ok = inTree('commit', '-m', '추가');
  assert.equal(ok.code, 0, ok.out);
});
