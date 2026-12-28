// 두 시험 파일이 함께 쓰는 도구. 임시 git 레포에 훅을 걸고 실제로 커밋 · 푸시한다.
// 걸려야 하는 값은 조각을 이어 만든다. 그대로 적으면 이 파일의 커밋이 막힌다.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TMP = mkdtempSync(path.join(os.tmpdir(), 'leak-check-'));
after(() => rmSync(TMP, { recursive: true, force: true, maxRetries: 5 }));

export const WORD = 'zebra' + 'corp';
export const WORD_KO = '얼룩' + '말상사';
export const BAD_MAIL = ['someone', 'mail.zoo.kr'].join('@');

export const LIST = path.join(TMP, 'denylist.txt');
writeFileSync(LIST, `# 시험용\n\n${WORD.toUpperCase()}\n${WORD_KO}\n`);

// Windows git 은 nul 을 설정 파일로 열지 못해 빈 파일을 쓴다.
const EMPTY_CONFIG = path.join(TMP, 'gitconfig');
writeFileSync(EMPTY_CONFIG, '');

// 바깥 git 설정과 환경이 섞이지 않게 한다. GIT_DIR 이 남으면 진짜 레포를 건드린다.
const BASE_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|SESSION_KIT_)/i.test(k)));
Object.assign(BASE_ENV, { GIT_CONFIG_GLOBAL: EMPTY_CONFIG, GIT_CONFIG_NOSYSTEM: '1' });

let seq = 0;
let template;
export function makeRepo({ list = LIST, env: extra = {}, from = (template ??= makeTemplate()) } = {}) {
  const dir = path.join(TMP, `repo${(seq += 1)}`);
  cpSync(from, dir, { recursive: true });
  const env = { ...BASE_ENV, ...extra };
  if (list) env.SESSION_KIT_DENYLIST = list;

  const run = (cmd, args, { cwd = dir, env: more = {} } = {}) => {
    const r = spawnSync(cmd, args, { cwd, env: { ...env, ...more }, encoding: 'utf8' });
    assert.equal(r.error, undefined);
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const git = (...args) => run('git', args);
  const must = (...args) => {
    const r = git(...args);
    assert.equal(r.code, 0, r.out);
    return r.out;
  };

  return {
    dir, run, git, must,
    write: (name, body) => {
      mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      writeFileSync(path.join(dir, name), body);
    },
    commits: () => {
      const r = git('rev-list', '--count', 'HEAD');
      return r.code === 0 ? Number(r.out) : 0;
    },
    check: (...args) => run(process.execPath, ['scripts/leak-check.mjs', ...args]),
  };
}

// git 실행이 느린 PC 에서도 1분 안에 끝나게, 훅을 건 빈 레포를 한 번만 만들고 복사한다.
function makeTemplate() {
  const dir = path.join(TMP, 'template');
  for (const name of ['.githooks', '.gitattributes', 'scripts/leak-check.mjs']) {
    cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
  }
  for (const name of ['pre-commit', 'commit-msg', 'pre-push']) chmodSync(path.join(dir, '.githooks', name), 0o755);
  const init = spawnSync('git', ['init', '-q'], { cwd: dir, env: BASE_ENV, encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  appendFileSync(path.join(dir, '.git/config'), '[user]\n\tname = tester\n\temail = tester@example.com\n[core]\n\thooksPath = .githooks\n');
  return dir;
}

export function assertBlocked(repo, result, expected, secrets, commits = 0) {
  assertStopped(result, expected, secrets);
  assert.equal(repo.commits(), commits, '커밋이 생겼다');
}

export function assertStopped(result, expected, secrets) {
  assert.notEqual(result.code, 0, result.out);
  for (const line of expected) assert.ok(result.out.includes(line), `「${line}」 이 없다:\n${result.out}`);
  for (const s of secrets) assert.ok(!result.out.toLowerCase().includes(s.toLowerCase()), `걸린 값이 출력에 있다:\n${result.out}`);
}
