// 경로 비교. 정션·심링크를 푼 실경로로 비교한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 실경로. 없는 경로는 절대 경로로만 바꾼다. */
export const realOf = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };

// Windows 는 드라이브 문자 대소문자가 갈릴 수 있다.
const sameFile = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);

/**
 * 부르는 모듈(import.meta.url)이 이 프로세스의 진입점이면 true.
 * node 는 import.meta.url 만 정션을 풀고 argv[1] 은 그대로 둔다. 그대로 비교하면 정션 경로로 실행할 때 조용히 안 돈다.
 */
export function isDirectRun(importMetaUrl) {
  return Boolean(process.argv[1]) && sameFile(realOf(process.argv[1]), realOf(fileURLToPath(importMetaUrl)));
}

/**
 * dir 이 든 워크트리(`git worktree add` 로 만든 것)의 폴더. 원본 레포 안이거나 레포 밖이면 null.
 * git 은 워크트리의 `.git` 을 폴더가 아니라 `gitdir: <원본>/.git/worktrees/<이름>` 이 적힌 파일로 둔다.
 */
export function worktreeOf(dir) {
  for (let at = path.resolve(dir), up; ; at = up) {
    const dotGit = path.join(at, '.git');
    if (fs.existsSync(dotGit)) return fs.statSync(dotGit).isFile() && /^gitdir: .*\.git[\\/](.*[\\/])?worktrees[\\/]/.test(fs.readFileSync(dotGit, 'utf8')) ? at : null;
    up = path.dirname(at);
    if (up === at) return null;
  }
}

/** dir 이 root 자신이거나 그 아래면 true. */
export function isInside(dir, root) {
  const rel = path.relative(realOf(root), realOf(dir));
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}
