import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseWorktreePorcelain, suffixOf, pairWorktrees, parseStatusV2,
  sideFlags, sameBranch, rowFlags, formatSide,
  parseProgressTable, parseProgressTasks, parseProgressTitle, formatProgress, isSingleRepoTrack, isPendingDecision, turnState,
} from './pair-status.mjs';

const WEB_PORCELAIN = [
  'worktree C:/w/myapp-web',
  'HEAD 1111111111111111111111111111111111111111',
  'branch refs/heads/develop',
  '',
  'worktree C:/w/myapp-web-alpha',
  'HEAD 2222222222222222222222222222222222222222',
  'branch refs/heads/feat/alpha',
  '',
  'worktree C:/w/myapp-web-beta',
  'HEAD 3333333333333333333333333333333333333333',
  'branch refs/heads/feat/beta-web',
  '',
  'worktree C:/w/myapp-web-solo',
  'HEAD 4444444444444444444444444444444444444444',
  'branch refs/heads/feat/solo',
  '',
  'worktree C:/w/myapp-web-det',
  'HEAD 5555555555555555555555555555555555555555',
  'detached',
  '',
  'worktree C:/w/myapp-web-gone',
  'HEAD 6666666666666666666666666666666666666666',
  'branch refs/heads/feat/gone',
  'prunable gitdir file points to non-existent location',
  '',
].join('\n');

const API_PORCELAIN = [
  'worktree C:/w/myapp-api',
  'HEAD aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  'branch refs/heads/develop',
  '',
  'worktree C:/w/myapp-api-alpha',
  'HEAD bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  'branch refs/heads/feat/alpha',
  '',
  'worktree C:/w/myapp-api-beta',
  'HEAD cccccccccccccccccccccccccccccccccccccccc',
  'branch refs/heads/feat/beta-api',
  '',
  'worktree C:/w/myapp-api-apionly',
  'HEAD dddddddddddddddddddddddddddddddddddddddd',
  'branch refs/heads/feat/apionly',
  '',
].join('\r\n'); // CRLF on purpose: git on Windows may emit it

// Clean side with an upstream in sync. Tests override only what they exercise.
const clean = (over = {}) => ({
  path: 'C:/w/x', head: 'f'.repeat(40), branch: 'feat/x', detached: false, prunable: false, exists: true,
  modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: 0, behind: 0, date: '2026-11-20',
  ...over,
});

/** 레포 두 개(web · api)인 작업공간의 행. */
const pair = (suffix, web, api) => ({ suffix, sides: { web, api } });

// ---- worktree list, pairing, status ----

test('parseWorktreePorcelain: branch, detached, prunable, CRLF', () => {
  const web = parseWorktreePorcelain(WEB_PORCELAIN);
  assert.equal(web.length, 6);
  assert.deepEqual(web[0], { path: 'C:/w/myapp-web', head: '1'.repeat(40), branch: 'develop', detached: false, prunable: false });
  assert.deepEqual(web[4], { path: 'C:/w/myapp-web-det', head: '5'.repeat(40), branch: null, detached: true, prunable: false });
  assert.deepEqual(web[5], { path: 'C:/w/myapp-web-gone', head: '6'.repeat(40), branch: 'feat/gone', detached: false, prunable: true });
  const api = parseWorktreePorcelain(API_PORCELAIN);
  assert.deepEqual(api.map((w) => w.branch), ['develop', 'feat/alpha', 'feat/beta-api', 'feat/apionly']);
});

test('suffixOf: root is empty, prefixed folder gives suffix, hyphen inside suffix kept', () => {
  assert.equal(suffixOf('C:/w/myapp-web', 'myapp-web'), '');
  assert.equal(suffixOf('C:\\w\\myapp-web-self-service', 'myapp-web'), 'self-service');
  assert.equal(suffixOf('C:/w/other-folder', 'myapp-web'), 'other-folder');
});

test('pairWorktrees: pairs by suffix, root first, one-sided rows kept', () => {
  const rows = pairWorktrees({ web: parseWorktreePorcelain(WEB_PORCELAIN), api: parseWorktreePorcelain(API_PORCELAIN) });
  assert.deepEqual(
    rows.map((r) => [r.suffix, r.sides.web && r.sides.web.path, r.sides.api && r.sides.api.path]),
    [
      ['', 'C:/w/myapp-web', 'C:/w/myapp-api'],
      ['alpha', 'C:/w/myapp-web-alpha', 'C:/w/myapp-api-alpha'],
      ['apionly', null, 'C:/w/myapp-api-apionly'],
      ['beta', 'C:/w/myapp-web-beta', 'C:/w/myapp-api-beta'],
      ['det', 'C:/w/myapp-web-det', null],
      ['gone', 'C:/w/myapp-web-gone', null],
      ['solo', 'C:/w/myapp-web-solo', null],
    ],
  );
});

test('parseStatusV2: counts changed and untracked, reads upstream and ahead/behind', () => {
  const st = parseStatusV2([
    '# branch.oid 1234',
    '# branch.head feat/x',
    '# branch.upstream origin/feat/x',
    '# branch.ab +2 -3',
    '1 .M N... 100644 100644 100644 aa bb src/a.ts',
    '2 R. N... 100644 100644 100644 aa bb R100 src/b.ts\tsrc/old.ts',
    'u UU N... 100644 100644 100644 100644 aa bb cc src/c.ts',
    '? .vite/',
    '? notes.txt',
    '',
  ].join('\n'));
  assert.deepEqual(st, { modified: 3, untracked: 2, upstream: 'origin/feat/x', ahead: 2, behind: 3 });
});

test('parseStatusV2: no upstream and upstream gone both leave ahead null', () => {
  assert.deepEqual(parseStatusV2('# branch.oid 1\n# branch.head feat/x\n'),
    { modified: 0, untracked: 0, upstream: null, ahead: null, behind: null });
  assert.deepEqual(parseStatusV2('# branch.oid 1\n# branch.head feat/x\n# branch.upstream origin/feat/x\n'),
    { modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: null, behind: null });
});

test('sideFlags: each rule', () => {
  assert.deepEqual(sideFlags(null), []);
  assert.deepEqual(sideFlags(clean()), []);
  assert.deepEqual(sideFlags(clean({ modified: 1 })), ['DIRTY']);
  assert.deepEqual(sideFlags(clean({ untracked: 1 })), ['DIRTY']);
  assert.deepEqual(sideFlags(clean({ ahead: 1 })), ['UNPUSHED']);
  assert.deepEqual(sideFlags(clean({ upstream: null, ahead: null, behind: null })), ['UNPUSHED']);
  assert.deepEqual(sideFlags(clean({ ahead: null, behind: null })), ['UNPUSHED']); // upstream gone
  assert.deepEqual(sideFlags(clean({ behind: 4 })), ['BEHIND']);
  // Detached: no upstream by nature, so no UNPUSHED; dirtiness still reported.
  assert.deepEqual(sideFlags(clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null })), ['DETACHED']);
  assert.deepEqual(sideFlags(clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null, modified: 2 })), ['DETACHED', 'DIRTY']);
  // Missing: only MISSING, whatever else the entry says.
  assert.deepEqual(sideFlags(clean({ prunable: true, modified: 5, ahead: null })), ['MISSING']);
  assert.deepEqual(sideFlags(clean({ exists: false })), ['MISSING']);
});

test('rowFlags + sameBranch: normal pair is OK', () => {
  const row = pair('alpha', clean({ branch: 'feat/alpha' }), clean({ branch: 'feat/alpha' }));
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['OK']);
});

test('rowFlags: root pair (empty suffix) with web dirty only', () => {
  const row = pair('', clean({ branch: 'develop', untracked: 5 }), clean({ branch: 'develop' }));
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['DIRTY:web']);
});

test('rowFlags: branch names differ -> MISMATCH', () => {
  const row = pair('beta', clean({ branch: 'feat/beta-web' }), clean({ branch: 'feat/beta-api' }));
  assert.equal(sameBranch(row), 'N');
  assert.deepEqual(rowFlags(row), ['MISMATCH']);
});

test('rowFlags: one side only -> UNPAIRED with that side', () => {
  const webOnly = pair('solo', clean({ branch: 'feat/solo' }), null);
  const apiOnly = pair('apionly', null, clean({ branch: 'feat/apionly', ahead: 3 }));
  assert.equal(sameBranch(webOnly), '-');
  assert.deepEqual(rowFlags(webOnly), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(apiOnly), ['UNPAIRED:api', 'UNPUSHED:api']);
});

test('rowFlags: detached one side -> DETACHED, not MISMATCH', () => {
  const row = pair(
    'det',
    clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null }),
    clean({ branch: 'feat/det' }),
  );
  assert.equal(sameBranch(row), '-');
  assert.deepEqual(rowFlags(row), ['DETACHED:web']);
});

test('rowFlags: prunable side -> MISSING', () => {
  const row = pair('gone', clean({ branch: 'feat/gone', prunable: true }), clean({ branch: 'feat/gone' }));
  assert.deepEqual(rowFlags(row), ['MISSING:web']);
});

test('rowFlags: same flag on both sides has no side tag; fixed order', () => {
  const row = pair(
    'x',
    clean({ branch: 'feat/a', modified: 1, upstream: null, ahead: null, behind: null }),
    clean({ branch: 'feat/b', untracked: 1, behind: 2 }),
  );
  assert.deepEqual(rowFlags(row), ['MISMATCH', 'DIRTY', 'UNPUSHED:web', 'BEHIND:api']);
});

// ---- 레포가 1개 · 3개인 행 ----

test('rowFlags: 레포 1개 -> 짝 플래그(MISMATCH · UNPAIRED)와 쪽 꼬리가 없다', () => {
  const only = (over) => ({ suffix: 'alpha', sides: { app: clean(over) } });
  assert.equal(sameBranch(only()), '-');
  assert.deepEqual(rowFlags(only()), ['OK']);
  assert.deepEqual(rowFlags(only({ modified: 1, behind: 2 })), ['DIRTY', 'BEHIND']);
});

test('rowFlags: 레포 3개 -> 브랜치가 있는 쪽 가운데 하나라도 이름이 다르면 MISMATCH', () => {
  const three = (web, api, app) => ({ suffix: 'x', sides: { web, api, app } });
  const on = (branch) => clean({ branch });
  assert.equal(sameBranch(three(on('feat/a'), on('feat/a'), on('feat/a'))), 'Y');
  assert.equal(sameBranch(three(on('feat/a'), null, on('feat/a'))), 'Y');
  assert.equal(sameBranch(three(null, null, on('feat/a'))), '-');
  const odd = three(on('feat/a'), on('feat/a'), on('feat/b'));
  assert.equal(sameBranch(odd), 'N');
  assert.deepEqual(rowFlags(odd), ['MISMATCH']);
});

test('rowFlags: 레포 3개 -> UNPAIRED 는 한 쪽에만 있을 때, 일부 쪽의 플래그는 쪽 이름을 + 로 잇는다', () => {
  const three = (web, api, app) => ({ suffix: 'x', sides: { web, api, app } });
  const dirty = clean({ modified: 1 });
  assert.deepEqual(rowFlags(three(null, null, clean())), ['UNPAIRED:app']);
  assert.deepEqual(rowFlags(three(clean(), null, clean())), ['OK']);
  assert.deepEqual(rowFlags(three(dirty, null, dirty)), ['DIRTY:web+app']);
  assert.deepEqual(rowFlags(three(dirty, dirty, dirty)), ['DIRTY']);
});

test('formatSide: upstream states', () => {
  assert.equal(formatSide(null), '-');
  assert.equal(formatSide(clean({ ahead: 1, behind: 2, modified: 3, untracked: 4 })), 'feat/x 3/4 +1/-2 2026-11-20');
  assert.equal(formatSide(clean({ upstream: null, ahead: null, behind: null })), 'feat/x 0/0 no-up 2026-11-20');
  assert.equal(formatSide(clean({ ahead: null, behind: null })), 'feat/x 0/0 gone 2026-11-20');
  assert.equal(formatSide(clean({ branch: null, detached: true, head: 'abcdef1234' })), '(detached abcdef1) 0/0 - 2026-11-20');
  assert.equal(formatSide(clean({ prunable: true })), 'feat/x MISSING');
});

// ---- progress file (PROGRESS_TEMPLATE.md shape) ----

// Progress doc with a meta table before and a blocked table after the task table:
// only the first table under `## 태스크` counts.
const progressDoc = (rows, { eol = '\n', header = '| ID | 태스크 | 의존 | 상태 | 결과 |' } = {}) => [
  '# 트랙 — 진행 파일',
  '',
  '## 메타',
  '',
  '| 항목 | 값 |',
  '| - | - |',
  '| 목표 | 상태 막힘 단어가 여기 있어도 세지 않는다 |',
  '',
  '## 태스크',
  '',
  '담당: 설명 문단.',
  '',
  header,
  '| - | - | - | - | - |',
  ...rows,
  '',
  '## 막힘',
  '',
  '| ID | 원인 | 상태 | 필요한 것 |',
  '| - | - | - | - |',
  '| T9 | 승인 대기 | 막힘 | 사용자 결정 |',
  '',
].join(eol);

const taskRow = (id, status) => `| ${id} | 일 | - | ${status} | 결과 |`;
const zero = { done: 0, doing: 0, blocked: 0, waiting: 0, decide: 0, total: 0 };

test('parseProgressTable: no task rows -> all zero', () => {
  assert.deepEqual(parseProgressTable(progressDoc([])), zero);
});

test('parseProgressTable: all done', () => {
  assert.deepEqual(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '완료'), taskRow('T3', '완료')])),
    { ...zero, done: 3, total: 3 });
});

test('parseProgressTable: blocked, with and without a trailing parenthesis', () => {
  assert.deepEqual(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '막힘'), taskRow('T3', '막힘(승인 필요)')])),
    { ...zero, done: 1, blocked: 2, total: 3 });
});

test('parseProgressTable: four statuses mixed, extra spaces in the status cell', () => {
  const rows = [taskRow('T1', '완료'), taskRow('T2', '  완료  '), taskRow('T3', '진행'), taskRow('T4', '막힘'), taskRow('T5', '대기'), taskRow('T6', '대기')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { done: 2, doing: 1, blocked: 1, waiting: 2, decide: 0, total: 6 });
});

test('parseProgressTable: CRLF gives the same counts as LF', () => {
  const rows = [taskRow('T1', '완료'), taskRow('T2', '진행'), taskRow('T3', '막힘'), taskRow('T4', '대기')];
  assert.deepEqual(parseProgressTable(progressDoc(rows, { eol: '\r\n' })), { done: 1, doing: 1, blocked: 1, waiting: 1, decide: 0, total: 4 });
});

test('parseProgressTable: escaped pipe inside a cell is not a column break', () => {
  // Real file shape: a progress file had `'Y' \| 'N'` in a task cell.
  const rows = ["| T4 | 타입 `'Y' \\| 'N'` | - | 완료 | 결과 |", taskRow('T5', '진행')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, doing: 1, total: 2 });
});

test('parseProgressTable: other formats -> null (unparsed)', () => {
  assert.equal(parseProgressTable('# 메모\n\n그냥 문단.\n'), null); // no `## 태스크`
  assert.equal(parseProgressTable('| ID | 상태 |\n| - | - |\n| T1 | 완료 |\n'), null); // status table, but no `## 태스크`
  assert.equal(parseProgressTable('## 태스크\n\n표 없음.\n\n## 결정 기록\n'), null); // section without table
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료')], { header: '| ID | 태스크 | 의존 | Status | 결과 |' })), null);
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료'), taskRow('T2', '보류')])), null); // unknown status
  assert.equal(parseProgressTable(progressDoc([taskRow('T1', '완료'), '| T2 | 일 | 완료 |'])), null); // cell count differs
});

test('formatProgress: counts, unparsed, non-ASCII file name', () => {
  assert.equal(formatProgress({ file: 'a.progress.md', counts: { done: 2, doing: 1, blocked: 1, waiting: 3, decide: 0, total: 7 } }),
    'progress: a.progress.md done 2/7, doing 1, blocked 1, waiting 3, decide 0');
  assert.equal(formatProgress({ file: 'p.progress.md', counts: { done: 1, doing: 0, blocked: 2, waiting: 0, decide: 2, total: 3 } }),
    'progress: p.progress.md done 1/3, doing 0, blocked 2, waiting 0, decide 2');
  assert.equal(formatProgress({ file: 'b.progress.md', counts: null }), 'progress: b.progress.md unparsed');
  assert.equal(formatProgress({ file: '트랙.progress.md', counts: null }), 'progress: ??.progress.md unparsed');
});

test('sideFlags + rowFlags: BLOCKED when any parsed file has blocked > 0', () => {
  const p = (blocked) => [{ file: 'x.progress.md', counts: { ...zero, blocked, total: blocked } }];
  assert.deepEqual(sideFlags(clean({ progress: p(1) })), ['BLOCKED']);
  assert.deepEqual(sideFlags(clean({ progress: p(0) })), []);
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }] })), []); // unparsed is not BLOCKED
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }, ...p(2)] })), ['BLOCKED']);
  const webOnly = pair('x', clean({ progress: p(1), modified: 1 }), clean());
  assert.deepEqual(rowFlags(webOnly), ['DIRTY:web', 'BLOCKED:web']);
  const both = pair('x', clean({ progress: p(1) }), clean({ progress: p(3) }));
  assert.deepEqual(rowFlags(both), ['BLOCKED']);
});

// ---- planning track: plan- suffix is single-repo, D<n> blocked rows are pending decisions ----

test('isSingleRepoTrack: only a suffix that starts with plan-', () => {
  assert.equal(isSingleRepoTrack('plan-mobile'), true);
  assert.equal(isSingleRepoTrack('plan-a-b'), true);
  assert.equal(isSingleRepoTrack(''), false); // root
  assert.equal(isSingleRepoTrack('plan'), false);
  assert.equal(isSingleRepoTrack('planner'), false);
  assert.equal(isSingleRepoTrack('self-service'), false);
  assert.equal(isSingleRepoTrack('x-plan-a'), false);
});

test('rowFlags: plan- row on one side has no UNPAIRED, other flags stay', () => {
  assert.deepEqual(rowFlags(pair('plan-mobile', clean({ branch: 'docs/plan-mobile' }), null)), ['OK']);
  assert.deepEqual(rowFlags(pair('plan-mobile', null, clean({ branch: 'docs/plan-mobile', ahead: 1 }))), ['UNPUSHED:api']);
  assert.deepEqual(rowFlags(pair('plan-x', clean({ untracked: 2 }), null)), ['DIRTY:web']);
});

test('rowFlags: root and other suffixes still get UNPAIRED', () => {
  assert.deepEqual(rowFlags(pair('', clean({ branch: 'develop' }), null)), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(pair('plan', null, clean())), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags(pair('planner', clean(), null)), ['UNPAIRED:web']);
});

// ---- test session: test- suffix is single-repo too (detached worktree, uncommitted progress file) ----

test('isSingleRepoTrack: a suffix that starts with test- is single-repo', () => {
  assert.equal(isSingleRepoTrack('test-login'), true);
  assert.equal(isSingleRepoTrack('test-a-b'), true);
  assert.equal(isSingleRepoTrack('test'), false);
  assert.equal(isSingleRepoTrack('testsession'), false);
  assert.equal(isSingleRepoTrack('x-test-a'), false);
  assert.equal(isSingleRepoTrack('dev-x'), false);
});

test('rowFlags: test- row on one side has no UNPAIRED, DETACHED and DIRTY stay', () => {
  const detached = { branch: null, detached: true, upstream: null, ahead: 0, behind: 0 };
  assert.deepEqual(rowFlags(pair('test-login', clean({ ...detached, untracked: 1 }), null)), ['DETACHED:web', 'DIRTY:web']);
  assert.deepEqual(rowFlags(pair('test-login', null, clean({ ...detached }))), ['DETACHED:api']);
});

test('rowFlags: suffixes other than plan- and test- still get UNPAIRED', () => {
  assert.deepEqual(rowFlags(pair('testsession', null, clean({ branch: 'chore/x' }))), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags(pair('x-test-a', clean(), null)), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(pair('dev-x', clean(), null)), ['UNPAIRED:web']);
});

// ---- 스크립트 직접 실행: 임시 폴더의 버리는 레포(`git init` + worktree)만 쓴다. 원격도 네트워크도 없다 ----

const SCRIPT = fileURLToPath(new URL('./pair-status.mjs', import.meta.url));
test('parseProgressTasks: 줄마다 번호 · 글 · 의존 · 상태를 읽는다. 막힌 까닭은 막힘 표, 결과 칸, 상태의 괄호 순서로 찾는다', () => {
  const doc = progressDoc([
    '| `T1` | 쿠폰 칸 | - | 완료(취소) | 뺐다 |',
    '| T2 | 결제 a \\| b | T1 | 진행 | |',
    '| T9 | 할인 | T1 · T2 | 막힘 | 결과 칸 |',
    '| T4 | 배송 | - | 막힘 | 주소를 모른다 |',
    '| T5 | 환불 | - | 막힘(승인 필요) | - |',
    '| T6 | 반품 | - | 막힘 | <근거> |',
  ]);
  assert.deepEqual(parseProgressTasks(doc), [
    { id: 'T1', task: '쿠폰 칸', deps: '-', status: 'done', note: '취소', reason: null },
    { id: 'T2', task: '결제 a | b', deps: 'T1', status: 'doing', note: null, reason: null },
    { id: 'T9', task: '할인', deps: 'T1 · T2', status: 'blocked', note: null, reason: '승인 대기' },
    { id: 'T4', task: '배송', deps: '-', status: 'blocked', note: null, reason: '주소를 모른다' },
    { id: 'T5', task: '환불', deps: '-', status: 'blocked', note: '승인 필요', reason: '승인 필요' },
    { id: 'T6', task: '반품', deps: '-', status: 'blocked', note: null, reason: null },
  ]);
  assert.equal(parseProgressTasks('# 표 없음\n'), null);
  assert.equal(parseProgressTasks(progressDoc([taskRow('T1', '보류')])), null);
});

test('parseProgressTitle: 「진행 파일」이라는 말을 뗀다. 자리 표시와 코드 블록의 제목은 읽지 않는다', () => {
  assert.equal(parseProgressTitle('# 쿠폰 발급 — 진행 파일\n'), '쿠폰 발급');
  assert.equal(parseProgressTitle('```\n# 예시\n```\n\n# 진행 — 장바구니 — 2차\r\n'), '장바구니 — 2차');
  assert.equal(parseProgressTitle('# 주문 진행 파일\n'), '주문');
  assert.equal(parseProgressTitle('# <트랙 이름> — 진행 파일\n'), null);
  assert.equal(parseProgressTitle('## 메타\n'), null);
});

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

/** sides = { <쪽>: <레포 폴더 이름> }. root 아래에 레포를 만들고 작업공간 shop 의 설정 파일을 쓴다 -> 실행 env. keys 는 더할 설정 키다. */
function makeWorkspace(root, sides, keys = {}) {
  for (const name of Object.values(sides)) {
    const repo = path.join(root, name);
    mkdirSync(repo);
    gitIn(repo, 'init', '-q', '-b', 'develop');
    gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
  }
  const file = path.join(root, 'config.json');
  const repos = Object.entries(sides).map(([side, name]) => ({ name, side }));
  writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos, ...keys } } }));
  return { ...process.env, SESSION_KIT_CONFIG: file };
}

const runCli = (env, cwd, args = [], script = SCRIPT) => spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8', windowsHide: true });

/** 출력의 줄들. `pair status` 줄에서 나눈다: { top: 「내 차례」, rest: 그 아래 }. */
function split(out) {
  const lines = out.trimEnd().split(/\r?\n/);
  const at = lines.findIndex((l) => l.startsWith('pair status |'));
  return { top: lines.slice(0, at), rest: lines.slice(at + 1) };
}

/** `pair status` 줄 아래의 줄들에서 날짜를 지운다. 나머지는 그대로 비교한다. */
const body = (out) => split(out).rest.map((l) => l.replace(/ \d{4}-\d{2}-\d{2}$/, ' DATE'));

// 명령이 끝난 뒤에도 git 자식이 잠깐 폴더를 잡는다. rmSync 는 이때의 EPERM 을 다시 시도하지 않는다.
const CLEAN = { recursive: true, force: true, maxRetries: 20, retryDelay: 50 };

async function inTempDir(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  try {
    fn(root);
  } finally {
    await rm(root, CLEAN);
  }
}

test('실행: 레포 0개 -> 「레포 없음」 한 줄, 종료코드 0', () => inTempDir((root) => {
  const r = runCli(makeWorkspace(root, {}), root);
  assert.equal(r.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
  assert.equal(r.status, 0);
}));

test('실행: 레포 1개 -> 쪽이 하나인 행, 짝 플래그 없음', () => inTempDir((root) => {
  const env = makeWorkspace(root, { app: 'shop-app' });
  gitIn(path.join(root, 'shop-app'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-app-cart'));
  const r = runCli(env, path.join(root, 'shop-app-cart'));
  assert.deepEqual(body(r.stdout), [
    'rows 2: ok 0, flagged 2 | worktrees app 2',
    'fetched: app -', // 원격이 없다
    '(root) same=- UNPUSHED', // 원격이 없는 레포라 upstream 이 없다
    '  app: develop 0/0 no-up DATE',
    'cart same=- UNPUSHED',
    '  track: 코드',
    '  app: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 레포 3개 -> 끝 이름으로 묶고 없는 쪽은 -, 쪽 순서는 설정 순서', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api', app: 'shop-app' });
  for (const name of ['shop-web', 'shop-app']) {
    gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, `${name}-cart`));
  }
  gitIn(path.join(root, 'shop-api'), 'worktree', 'add', '-q', '-b', 'fix/tax', path.join(root, 'shop-api-tax'));
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout), [
    'rows 3: ok 0, flagged 3 | worktrees web 2, api 2, app 2',
    'fetched: web -, api -, app -',
    '(root) same=Y UNPUSHED',
    '  web: develop 0/0 no-up DATE',
    '  api: develop 0/0 no-up DATE',
    '  app: develop 0/0 no-up DATE',
    'cart same=Y UNPUSHED:web+app',
    '  track: 코드',
    '  web: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
    '  api: -',
    '  app: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
    'tax same=- UNPAIRED:api,UNPUSHED:api',
    '  track: 코드',
    '  web: -',
    '  api: fix/tax 0/0 no-up DATE',
    '    state: 시작 전',
    '  app: -',
  ]);
  assert.equal(r.status, 0);
}));

/** 「메타」 표가 있는 진행 파일을 쓴다. rows 는 메타 행 { <이름>: <값> }, tasks 는 태스크 상태들, goals 는 요구 표의 줄들이다. */
function writeTrack(dir, file, rows, tasks = ['진행'], goals = []) {
  mkdirSync(dir, { recursive: true });
  const meta = Object.entries(rows).map(([name, value]) => `| ${name} | ${value} |`);
  writeFileSync(path.join(dir, file), [
    '# 트랙 — 진행 파일', '', '## 메타', '', '| 항목 | 값 |', '| - | - |', ...meta, '',
    '## 완료 기준', '', ...(goals.length > 0 ? ['| R | 요구 | 확인 방법 | 결과 |', '| - | - | - | - |', ...goals] : []), '',
    '## 태스크', '', '| ID | 태스크 | 상태 |', '| - | - | - |', ...tasks.map((s, i) => `| T${i + 1} | 일 | ${s} |`), '',
  ].join('\n'));
}

const STREAMS = [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }];

test('실행: 가닥 순서로 묶는다 — 원본 폴더가 먼저, 「가닥 없음」이 맨 뒤, 묶음 안에서 워크트리 없는 트랙이 뒤', () => inTempDir((root) => {
  const env = makeWorkspace(root, { app: 'shop-app' }, { streams: STREAMS, deployBranches: ['stage'] });
  const repo = path.join(root, 'shop-app');
  for (const name of ['cart', 'refund', 'zip']) gitIn(repo, 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-app-${name}`));
  const plans = (name) => path.join(root, `shop-app-${name}`, 'docs', 'plans');
  writeTrack(plans('cart'), 'cart.progress.md', { 브랜치: '`feat/cart` (기준 `origin/develop`)', 종류: '코드', 가닥: 'orders' });
  writeTrack(plans('cart'), 'old.progress.md', { 브랜치: '`feat/old`', 종류: '기획', 가닥: 'pay' }); // 이미 병합한 다른 트랙의 파일
  writeTrack(plans('refund'), 'refund.progress.md', { 브랜치: 'feat/refund', 가닥: '`pay`' });
  const tracks = path.join(root, 'shop', 'tracks');
  writeTrack(tracks, 'price.progress.md', { 종류: '협의', 가닥: 'orders', 상대: '결제팀', 기한: '2026-01-05' }, ['완료', '대기']);
  writeTrack(tracks, 'report.progress.md', { 종류: '단발', 가닥: 'nowhere', 산출물: 'docs/report.html' }, ['완료']);
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout).slice(1), [
    'fetched: app -',
    '(root) same=- UNPUSHED',
    '  app: develop 0/0 no-up DATE',
    '== 결제',
    'refund same=- DIRTY,UNPUSHED',
    '  track: 코드 · 결제',
    '  app: feat/refund 0/1 no-up DATE',
    '    state: 진행 | stage ?',
    '    progress: refund.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '== 주문',
    'cart same=- DIRTY,UNPUSHED',
    '  track: 코드 · 주문',
    '  app: feat/cart 0/1 no-up DATE',
    '    state: 진행 | stage ?',
    '    progress: cart.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '    progress: old.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    'price (워크트리 없음)',
    '  track: 협의 · 주문 | 상대 결제팀 | 기한 DATE',
    '    progress: price.progress.md done 1/2, doing 0, blocked 0, waiting 1, decide 0',
    '== 가닥 없음',
    'zip same=- UNPUSHED',
    '  track: 코드 · 가닥 없음',
    '  app: feat/zip 0/0 no-up DATE',
    '    state: 시작 전',
    'report (워크트리 없음)',
    '  track: 단발 · 가닥 없음 | 산출물 docs/report.html',
    '    progress: report.progress.md done 1/1, doing 0, blocked 0, waiting 0, decide 0',
  ]);
  assert.match(r.stdout, /\| 기한 2026-01-05\n/);
  assert.equal(r.status, 0);
}));

test('실행: 레포 0개 + 워크트리 없는 트랙 -> 「레포 없음」 다음에 트랙. 가닥 설정이 없으면 == 줄도 가닥도 없다', () => inTempDir((root) => {
  const env = makeWorkspace(root, {});
  writeTrack(path.join(root, 'shop', 'tracks'), 'price.progress.md', { 종류: '협의', 가닥: 'orders', 상대: '결제팀' });
  const r = runCli(env, root);
  assert.equal(r.stdout, [
    '내 차례 없음',
    '레포 없음 (작업공간 shop)',
    'price (워크트리 없음)',
    '  track: 협의 | 상대 결제팀',
    '    progress: price.progress.md done 0/1, doing 1, blocked 0, waiting 0, decide 0',
    '',
  ].join('\n'));
  assert.equal(r.status, 0);
}));

test('실행: 레포 하나가 실패해도 나머지를 보이고, ERROR 줄과 종료코드 1 로 끝난다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' });
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  rmSync(path.join(root, 'shop-api'), { recursive: true, force: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.deepEqual(lines.slice(0, -1), [
    'rows 2: ok 0, flagged 2 | worktrees web 2',
    'fetched: web -, api ?',
    '(root) same=- UNPUSHED', // api 를 읽지 못했으니 짝이 없다고(UNPAIRED) 하지 않는다
    '  web: develop 0/0 no-up DATE',
    'cart same=- UNPUSHED',
    '  track: 코드',
    '  web: feat/cart 0/0 no-up DATE',
    '    state: 시작 전',
  ]);
  assert.match(lines.at(-1), /^ERROR: api: git -C .*shop-api /);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)']);
  assert.equal(r.status, 1);
}));

const QUESTION_LINES = ['- Q1 · 2026-01-02 14:03 — 쿠폰을 여러 장 쓸 수 있나?', '- D1 · 2026-01-02 14:05 · Q1 의 답 — 한 장만 쓴다'];

/** 임시 작업공간의 결정 기록을 쓴다. */
function writeDecisions(root, name, lines) {
  mkdirSync(path.join(root, 'shop', 'tracks'), { recursive: true });
  writeFileSync(path.join(root, 'shop', 'tracks', `${name}.decisions.md`), ['# 결정 기록', '', ...lines, ''].join('\n'));
}

test('실행: 맨 위에 내 차례 — 질문 · 눈 확인 · 병합 승인 · 지난 기한 · 마무리 필요 · 커밋 · 푸시를 모으고, 다른 트랙의 진행 파일은 넣지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  const remote = path.join(root, 'remote.git');
  gitIn(root, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(web, 'remote', 'add', 'origin', remote);
  gitIn(web, 'push', '-q', '--no-verify', 'origin', 'develop');
  const day = '2026-01-04T12:00:00';
  for (const [name, tasks, goals] of [
    ['cart', ['진행']],
    ['checkout', ['완료'], ['| R1 | 할인 금액이 보인다 | 사용자 | |']],
    ['refund', ['완료'], ['| R1 | 환불이 된다 | 사용자 | 확인함 |']],
  ]) {
    const dir = path.join(root, `shop-web-${name}`);
    gitIn(web, 'worktree', 'add', '-q', '-b', `feat/${name}`, dir);
    const plans = path.join(dir, 'docs', 'plans');
    writeTrack(plans, `${name}.progress.md`, { 브랜치: `feat/${name}` }, tasks, goals);
    writeTrack(plans, 'old.progress.md', { 브랜치: 'feat/old' }, ['막힘']); // 이미 병합한 다른 트랙의 파일
    writeFileSync(path.join(plans, 'older.progress.md'), '## 메타\n\n| 브랜치 | feat/older |\n\n## 완료 기준\n\n| R | 요구 |\n');
    gitIn(dir, 'add', '-A');
    execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--no-verify', '-m', 'a'],
      { windowsHide: true, env: { ...process.env, GIT_COMMITTER_DATE: day, GIT_AUTHOR_DATE: day } });
    gitIn(dir, 'push', '-q', '--no-verify', 'origin', `feat/${name}`);
  }
  const search = path.join(root, 'shop-web-plan-search');
  gitIn(web, 'worktree', 'add', '-q', '-b', 'docs/plan-search', search);
  writeTrack(path.join(search, 'docs', 'plans'), 'search.progress.md', { 브랜치: 'docs/plan-search' }, ['완료']); // 커밋하지 않았다
  const tracks = path.join(root, 'shop', 'tracks');
  writeTrack(tracks, 'price.progress.md', { 종류: '협의', 상대: '결제팀', 기한: '2026-01-05' });
  writeFileSync(path.join(tracks, 'memo.progress.md'), '## 메타\n\n| 종류 | 단발 |\n\n## 태스크\n\n| 태스크 | 상태 |\n| - | - |\n| T1 | 완료 |\n\n## 완료 기준\n\n- [x] 린트\n- [ ] 화면\n- [ ] 문구\n');
  writeDecisions(root, 'cart', [...QUESTION_LINES, '- Q2 · 2026-01-03 09:00 · 상대 결제팀 — 주문 번호를 넣어 주나?', '- Q3 · 2026-01-03 09:01 — 쿠폰 칸을 어디에 두나?']);
  writeDecisions(root, 'gone', ['- Q1 · 2026-01-01 09:00 — 남은 질문인가?']);
  const r = runCli(env, root);
  assert.deepEqual(split(r.stdout).top.map((l) => l.replace(/\d+일 /, 'N일 ')), [
    '내 차례 7건',
    '  gone (트랙 없음) · 질문 Q1 · N일 전: 남은 질문인가?',
    '  cart · 질문 Q3 · N일 전: 쿠폰 칸을 어디에 두나?',
    '  checkout · 눈 확인 R1 · N일 전: 할인 금액이 보인다',
    '  refund · 병합 승인 · N일 전',
    '  price · 기한 지난 협의 · N일 지남: 상대 결제팀',
    '  plan-search · 커밋 · 푸시: web',
    '  memo · 마무리 필요: 빈 항목 2개',
    '상대 답 대기 1건',
    '  cart · Q2 → 결제팀 · N일 전: 주문 번호를 넣어 주나?',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 결정 기록 하나를 읽지 못해도 나머지를 보이고, 못 읽음과 ERROR 줄을 적고 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  writeTrack(path.join(root, 'shop-web-cart', 'docs', 'plans'), 'cart.progress.md', { 브랜치: 'feat/cart' }, ['보류']);
  writeTrack(path.join(root, 'shop', 'tracks'), 'memo.progress.md', { 종류: '단발' });
  writeDecisions(root, 'memo', [...QUESTION_LINES, '- 손으로 적은 줄']);
  const r = runCli(env, root);
  assert.deepEqual(split(r.stdout).top, [
    '내 차례 없음 (못 읽은 것 있음)',
    '못 읽음: memo (결정 기록 5번째 줄), cart (진행 파일 cart.progress.md 의 태스크 표)',
  ]);
  const lines = body(r.stdout);
  assert.ok(lines.includes('cart same=- DIRTY,UNPUSHED'));
  assert.equal(lines.at(-1), 'ERROR: 결정 기록 memo: 5번째 줄: 결정 기록의 꼴이 아니다');
  assert.equal(r.status, 1);
}));

test('turnState: 폴더가 지워진 워크트리는 미커밋 변경을 몰라 ? 다', () => {
  const facts = { inBase: false, sha: 'a', deploys: {} };
  const side = { branch: 'feat/cart', head: 'a', modified: 0, untracked: 0, facts };
  assert.equal(turnState(side), '푸시됨');
  assert.equal(turnState({ ...side, prunable: true }), '?');
  assert.equal(turnState({ ...side, exists: false }), '?');
});

test('실행: 레포 3개 중 하나를 읽지 못하면, 남은 둘 중 한 쪽에만 있는 트랙에 UNPAIRED 를 붙이지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api', app: 'shop-app' });
  for (const name of ['shop-web', 'shop-app']) gitIn(path.join(root, name), 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, `${name}-cart`));
  const flags = () => body(runCli(env, root).stdout).find((l) => l.startsWith('cart '));
  assert.equal(flags(), 'cart same=Y UNPUSHED:web+app');
  rmSync(path.join(root, 'shop-app'), { recursive: true, force: true });
  assert.equal(flags(), 'cart same=- UNPUSHED:web');
}));

test('실행: 레포의 상태만 읽지 못하면 행은 보이고 상태는 ?, ERROR 줄과 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  gitIn(web, 'remote', 'add', 'origin', path.join(root, 'none.git'));
  gitIn(web, 'worktree', 'add', '-q', '-b', 'feat/cart', path.join(root, 'shop-web-cart'));
  const origin = path.join(web, '.git', 'refs', 'remotes', 'origin');
  mkdirSync(origin, { recursive: true });
  writeFileSync(path.join(origin, 'develop'), `${'1'.repeat(40)}\n`); // 없는 커밋을 가리킨다
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.deepEqual(lines.slice(4, -1), ['cart same=- UNPUSHED', '  track: 코드', '  web: feat/cart 0/0 no-up DATE', '    state: ?']);
  assert.match(lines.at(-1), /^ERROR: web: git -C .*shop-web /);
  assert.equal(r.status, 1);
}));

test('실행: 진행 파일 하나를 읽지 못해도 다른 트랙을 보이고, 그 트랙은 못 읽음 · ERROR 줄 · 종료코드 1', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  mkdirSync(path.join(root, 'shop', 'tracks', 'price.progress.md'), { recursive: true }); // 파일이 아니라 폴더다
  writeTrack(path.join(root, 'shop', 'tracks'), 'memo.progress.md', { 종류: '단발' });
  for (const name of ['cart', 'tax']) gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-web-${name}`));
  mkdirSync(path.join(root, 'shop-web-cart', 'docs', 'plans', 'cart.progress.md'), { recursive: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  assert.equal(lines[2], '(root) same=- UNPUSHED');
  for (const line of ['tax same=- UNPUSHED', '    progress: cart.progress.md unparsed', 'memo (워크트리 없음)', 'price (워크트리 없음)']) assert.ok(lines.includes(line), line);
  assert.match(lines.at(-2), /^ERROR: 진행 파일 .*shop-web-cart.docs.plans.cart\.progress\.md: EISDIR/);
  assert.match(lines.at(-1), /^ERROR: 진행 파일 .*tracks.price\.progress\.md: EISDIR/);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (진행 파일 cart.progress.md), price (진행 파일 price.progress.md)']);
  assert.equal(r.status, 1);
}));

test('실행: 구분 줄만 있는 표는 그 파일만 못 읽은 것이다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const meta = '## 메타\n\n| 브랜치 | feat/cart |\n| - | - |\n\n';
  const both = '## 태스크\n\n| - | - |\n\n## 완료 기준\n\n| - | - |\n';
  for (const name of ['cart', 'tax']) gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', `feat/${name}`, path.join(root, `shop-web-${name}`));
  mkdirSync(path.join(root, 'shop-web-cart', 'docs', 'plans'), { recursive: true });
  writeFileSync(path.join(root, 'shop-web-cart', 'docs', 'plans', 'cart.progress.md'), meta + both);
  const r = runCli(env, root);
  assert.ok(body(r.stdout).includes('    progress: cart.progress.md unparsed'));
  assert.ok(body(r.stdout).includes('tax same=- UNPUSHED'));
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (진행 파일 cart.progress.md 의 태스크 표), cart (진행 파일 cart.progress.md 의 요구 표)']);
  assert.equal(r.status, 0);
}));

test('실행: 끝난 트랙의 워크트리가 detached 이거나 폴더가 없으면 그렇게 적는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  for (const name of ['cart', 'tax']) {
    const dir = path.join(root, `shop-web-${name}`);
    gitIn(web, 'worktree', 'add', '-q', '-b', `feat/${name}`, dir);
    writeTrack(path.join(dir, 'docs', 'plans'), `${name}.progress.md`, { 브랜치: `feat/${name}` }, ['완료']);
    gitIn(dir, 'add', '-A');
    gitIn(dir, 'commit', '-q', '--no-verify', '-m', 'a');
  }
  gitIn(path.join(root, 'shop-web-cart'), 'checkout', '-q', '--detach');
  rmSync(path.join(root, 'shop-web-tax'), { recursive: true, force: true });
  assert.deepEqual(split(runCli(env, root).stdout).top, ['내 차례 없음 (못 읽은 것 있음)', '못 읽음: cart (web 의 브랜치 없음), tax (web 의 폴더 없음)']);
}));

test('실행: 오늘은 이 PC 의 현지 날짜다', () => inTempDir((root) => {
  const env = makeWorkspace(root, {});
  writeDecisions(root, 'gone', ['- Q1 · 2026-01-02 09:00 — 남은 질문인가?']);
  // 어느 시각에 돌려도 둘 가운데 하나는 UTC 와 날짜가 다르다
  for (const [TZ, hours] of [['Etc/GMT-14', 14], ['Etc/GMT+12', -12]]) {
    const days = () => Math.floor((Date.now() + hours * 3600000) / 86400000) - Date.parse('2026-01-02') / 86400000;
    const from = days();
    const shown = Number(/질문 Q1 · (\d+)일 전/.exec(runCli({ ...env, TZ }, root).stdout)[1]);
    assert.ok([from, days()].includes(shown), `${TZ}: ${shown}, ${from}`);
  }
}));

test('실행: 읽지 못한 레포가 있으면, 결정 기록만 남은 이름에 (트랙 없음) 을 붙이지 않는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const tracks = path.join(root, 'shop', 'tracks');
  writeDecisions(root, 'gone', QUESTION_LINES.slice(0, 1));
  const asked = () => split(runCli(env, root).stdout).top[1];
  assert.match(asked(), /^ {2}gone \(트랙 없음\) · 질문 Q1 · /);
  mkdirSync(path.join(tracks, 'price.progress.md')); // 읽지 못하는 진행 파일. 이름은 알므로 gone 이 없는 것은 확실하다
  assert.match(asked(), /^ {2}gone \(트랙 없음\) · 질문 Q1 · /);
  rmSync(path.join(root, 'shop-web'), { recursive: true, force: true });
  assert.match(asked(), /^ {2}gone · 질문 Q1 · /);
}));

test('실행: 기록 폴더를 읽지 못하면 ERROR: tracks 를 한 줄만 적는다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  mkdirSync(path.join(root, 'shop'));
  writeFileSync(path.join(root, 'shop', 'tracks'), ''); // 폴더가 아니라 파일이다
  const r = runCli(env, root);
  assert.equal(r.stdout.split('\n').filter((l) => l.startsWith('ERROR: ')).length, 1);
  assert.match(body(r.stdout).at(-1), /^ERROR: tracks: /);
  assert.deepEqual(split(r.stdout).top, ['내 차례 없음 (못 읽은 것 있음)']);
  assert.equal(r.status, 1);
}));

test('실행: 새 파일을 숨기는 git 설정이 있어도 병합 뒤의 새 파일은 미커밋 변경이다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const web = path.join(root, 'shop-web');
  const wt = path.join(root, 'shop-web-cart');
  gitIn(web, 'worktree', 'add', '-q', '-b', 'feat/cart', wt);
  gitIn(wt, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'a');
  gitIn(web, 'merge', '-q', '--ff-only', 'feat/cart');
  gitIn(web, 'config', 'status.showUntrackedFiles', 'no');
  writeFileSync(path.join(wt, 'new.txt'), 'x');
  assert.deepEqual(body(runCli(env, root).stdout).slice(4), [
    'cart same=- DIRTY,UNPUSHED', '  track: 코드', '  web: feat/cart 0/1 no-up DATE', '    state: 병합됨 · 미커밋 있음',
  ]);
}));

test('실행: 병합하고 워크트리를 지운 브랜치는 「남은 브랜치」, 기본 브랜치를 찾지 못한 레포는 모두 ?', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' }, { deployBranches: ['stage'] });
  const web = path.join(root, 'shop-web');
  for (const name of ['feat/a', 'feat/b', 'stage']) {
    gitIn(web, 'checkout', '-q', '-b', name, 'develop');
    gitIn(web, 'commit', '-q', '--allow-empty', '--no-verify', '-m', name);
    gitIn(web, 'checkout', '-q', 'develop');
    gitIn(web, 'merge', '-q', '--no-ff', '--no-verify', '-m', 'merge', name);
  }
  gitIn(web, 'branch', 'feat/empty'); // 커밋이 없던 브랜치는 병합된 것이 아니다
  gitIn(web, 'worktree', 'add', '-q', path.join(root, 'shop-web-b'), 'feat/b');
  const api = path.join(root, 'shop-api');
  gitIn(api, 'branch', '-m', 'develop', 'main');
  gitIn(api, 'worktree', 'add', '-q', '-b', 'feat/b', path.join(root, 'shop-api-b'));
  const r = runCli(env, root);
  assert.deepEqual(body(r.stdout).slice(5), [
    'b same=Y UNPUSHED',
    '  track: 코드',
    '  web: feat/b 0/0 no-up DATE',
    '    state: 병합됨 · 정리 필요 | stage 포함',
    '  api: feat/b 0/0 no-up DATE',
    '    state: ? | stage ?',
    '남은 브랜치 web: feat/a',
  ]);
  assert.equal(r.status, 0);
}));

test('실행: 폴더가 지워진 워크트리는 MISSING 이고, 미커밋 변경을 모르므로 state 줄이 없다', () => inTempDir((root) => {
  const env = makeWorkspace(root, { web: 'shop-web' });
  const wt = path.join(root, 'shop-web-cart');
  gitIn(path.join(root, 'shop-web'), 'worktree', 'add', '-q', '-b', 'feat/cart', wt);
  rmSync(wt, { recursive: true, force: true });
  const r = runCli(env, root);
  const lines = body(r.stdout);
  const at = lines.indexOf('cart same=- MISSING');
  assert.equal(lines[at + 1], '  track: 코드');
  assert.match(lines[at + 2], /^ {2}web: feat\/cart MISSING/);
  assert.equal(lines.length, at + 3);
  assert.equal(r.status, 0);
}));

test('실행: 작업공간 밖이면 이름 목록과 종료코드 1, --workspace 를 주면 돈다', () => inTempDir((root) => {
  const inside = path.join(root, 'ws');
  mkdirSync(inside);
  const env = makeWorkspace(inside, {});
  const outside = runCli(env, root);
  assert.match(outside.stdout, /^ERROR: no workspace root holds .*Workspaces: shop\n$/);
  assert.equal(outside.status, 1);
  const named = runCli(env, root, ['--workspace', 'shop']);
  assert.equal(named.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
  assert.equal(named.status, 0);
}));

test('실행: 모르는 인자 -> 사용법 오류, 종료코드 1', () => inTempDir((root) => {
  const r = runCli(makeWorkspace(root, {}), root, ['--worksapce', 'shop']);
  assert.match(r.stdout, /^ERROR: usage: pair-status\.mjs /);
  assert.equal(r.status, 1);
}));

test('실행: 정션 경로로 불러도 돈다', (t) => inTempDir((root) => {
  const link = path.join(root, 'link');
  try {
    symlinkSync(path.dirname(SCRIPT), link, 'junction');
  } catch (e) {
    t.skip(`junction not available: ${e.code}`);
    return;
  }
  try {
    const r = runCli(makeWorkspace(root, {}), root, [], path.join(link, 'pair-status.mjs'));
    assert.equal(r.stdout, '내 차례 없음\n레포 없음 (작업공간 shop)\n');
    assert.equal(r.status, 0);
  } finally {
    unlinkSync(link); // 링크만 지운다. 원본 폴더는 그대로다
  }
}));

// readProgress is not exported, so this runs the script itself against a throwaway local repo pair.
test('report: test session progress file <topic>.test.progress.md is listed as a progress line', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  try {
    const env = makeWorkspace(root, { web: 'shop-web', api: 'shop-api' });
    // Test session worktree: detached, progress file never committed.
    const testWt = path.join(root, 'shop-api-test-login');
    gitIn(path.join(root, 'shop-api'), 'worktree', 'add', '-q', '--detach', testWt);
    const plans = path.join(testWt, 'docs', 'plans');
    mkdirSync(plans, { recursive: true });
    writeFileSync(path.join(plans, 'login.test.progress.md'), progressDoc([taskRow('T1', '완료'), taskRow('T2', '진행')]));
    writeFileSync(path.join(plans, 'login.md'), '# 계획 문서는 진행 파일이 아니다\n');

    const out = execFileSync(process.execPath, [SCRIPT], { cwd: testWt, env, encoding: 'utf8', windowsHide: true });
    const lines = out.split(/\r?\n/);
    const progressLines = lines.filter((l) => /^\s+progress: /.test(l));
    // 기대값 출처: 의도(시험 세션 진행 파일도 `.progress.md` 로 끝나므로 진행 파일로 읽힌다) — T1 완료 + T2 진행 = done 1/2, doing 1.
    assert.deepEqual(progressLines, ['    progress: login.test.progress.md done 1/2, doing 1, blocked 0, waiting 0, decide 0']);
    // The line sits under the api side of the test-login row: detached, 0 modified, 1 untracked (docs/), no upstream.
    const at = lines.indexOf(progressLines[0]);
    assert.equal(lines[at - 1], '    state: -');
    assert.match(lines[at - 2], /^ {2}api: \(detached [0-9a-f]{7}\) 0\/1 - \d{4}-\d{2}-\d{2}$/);
    assert.equal(lines[at - 5], 'test-login same=- DETACHED:api,DIRTY:api');
    assert.equal(lines[at - 4], '  track: 시험');
    assert.equal(lines[at - 3], '  web: -');
  } finally {
    await rm(root, CLEAN);
  }
});

test('isPendingDecision: blocked status and task cell D<number>', () => {
  assert.equal(isPendingDecision('D1 시간 단위', 'blocked'), true);
  assert.equal(isPendingDecision('D12', 'blocked'), true);
  assert.equal(isPendingDecision('D1 시간 단위', 'done'), false);
  assert.equal(isPendingDecision('D1 시간 단위', 'waiting'), false);
  assert.equal(isPendingDecision('DDL 적용', 'blocked'), false);
  assert.equal(isPendingDecision('T1 D1 확인', 'blocked'), false);
  assert.equal(isPendingDecision('d1 소문자', 'blocked'), false);
});

const taskRowT = (id, task, status) => `| ${id} | ${task} | - | ${status} | 결과 |`;

test('parseProgressTable: decide 0 when no D row is blocked', () => {
  const rows = [taskRowT('T1', 'D1 시간 단위', '완료'), taskRowT('T2', 'D2 칸 수', '대기'), taskRowT('T3', '화면 설계', '진행')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, waiting: 1, doing: 1, total: 3 });
});

test('parseProgressTable: decide 1', () => {
  const rows = [taskRowT('T1', '요구사항 정리', '완료'), taskRowT('T2', 'D1 시간 단위', '막힘')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, done: 1, blocked: 1, decide: 1, total: 2 });
});

test('parseProgressTable: decide counts several D rows, with trailing parenthesis', () => {
  const rows = [taskRowT('T1', 'D1 시간 단위', '막힘'), taskRowT('T2', 'D2 칸 수', '막힘(사용자 답 대기)'), taskRowT('T3', 'D10 문구', '막힘')];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, blocked: 3, decide: 3, total: 3 });
});

test('parseProgressTable: blocked rows that are not D<number> are not decide', () => {
  const rows = [
    taskRowT('T1', '빌드 실패', '막힘'),
    taskRowT('T2', 'DDL 적용', '막힘'),
    taskRowT('D3', '시간 단위', '막힘'), // ID cell is D, task cell is not
    taskRowT('T4', 'D4 칸 수', '막힘'),
  ];
  assert.deepEqual(parseProgressTable(progressDoc(rows)), { ...zero, blocked: 4, decide: 1, total: 4 });
});

test('parseProgressTable: no 태스크 column -> decide 0, other counts kept', () => {
  const doc = progressDoc([taskRowT('T1', 'D1 시간 단위', '막힘')], { header: '| ID | 일 | 의존 | 상태 | 결과 |' });
  assert.deepEqual(parseProgressTable(doc), { ...zero, blocked: 1, total: 1 });
});

test('sideFlags + rowFlags: DECIDE when any parsed file has decide > 0, after BLOCKED', () => {
  const p = (blocked, decide) => [{ file: 'x.progress.md', counts: { ...zero, blocked, decide, total: blocked } }];
  assert.deepEqual(sideFlags(clean({ progress: p(1, 1) })), ['BLOCKED', 'DECIDE']);
  assert.deepEqual(sideFlags(clean({ progress: p(2, 0) })), ['BLOCKED']);
  assert.deepEqual(sideFlags(clean({ progress: [{ file: 'y.progress.md', counts: null }] })), []);
  const planWebOnly = pair('plan-x', clean({ progress: p(1, 1), modified: 1 }), null);
  assert.deepEqual(rowFlags(planWebOnly), ['DIRTY:web', 'BLOCKED:web', 'DECIDE:web']);
  const both = pair('x', clean({ progress: p(1, 1) }), clean({ progress: p(2, 2) }));
  assert.deepEqual(rowFlags(both), ['BLOCKED', 'DECIDE']);
});
