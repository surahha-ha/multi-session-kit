import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseWorktreePorcelain, suffixOf, pairWorktrees, parseStatusV2,
  sideFlags, sameBranch, rowFlags, formatSide,
  parseProgressTable, formatProgress, isSingleRepoTrack, isPendingDecision,
  loadSettings, repoPaths, DEFAULTS,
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

// ---- settings: env > JSON file > defaults ----

test('loadSettings: env beats file, file beats defaults, missing file is fine, broken file throws', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'session-kit-test-'));
  const file = path.join(dir, 'session-kit.config.json');
  writeFileSync(file, JSON.stringify({ workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' }));
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: file }), { workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' });
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: file, SESSION_KIT_BE_REPO: 'shop-server' }),
    { workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-server' });
  assert.deepEqual(loadSettings({ SESSION_KIT_CONFIG: path.join(dir, 'none.json') }), DEFAULTS);
  writeFileSync(file, '{ broken');
  assert.throws(() => loadSettings({ SESSION_KIT_CONFIG: file }), /settings file/);
});

test('repoPaths: workspace joined with each repo name', () => {
  const p = repoPaths({ workspace: '/ws', feRepo: 'shop-web', beRepo: 'shop-api' });
  assert.equal(p.web, path.join('/ws', 'shop-web'));
  assert.equal(p.api, path.join('/ws', 'shop-api'));
});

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
  const rows = pairWorktrees(parseWorktreePorcelain(WEB_PORCELAIN), parseWorktreePorcelain(API_PORCELAIN));
  assert.deepEqual(
    rows.map((r) => [r.suffix, r.web && r.web.path, r.api && r.api.path]),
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
  const row = { suffix: 'alpha', web: clean({ branch: 'feat/alpha' }), api: clean({ branch: 'feat/alpha' }) };
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['OK']);
});

test('rowFlags: root pair (empty suffix) with web dirty only', () => {
  const row = { suffix: '', web: clean({ branch: 'develop', untracked: 5 }), api: clean({ branch: 'develop' }) };
  assert.equal(sameBranch(row), 'Y');
  assert.deepEqual(rowFlags(row), ['DIRTY:web']);
});

test('rowFlags: branch names differ -> MISMATCH', () => {
  const row = { suffix: 'beta', web: clean({ branch: 'feat/beta-web' }), api: clean({ branch: 'feat/beta-api' }) };
  assert.equal(sameBranch(row), 'N');
  assert.deepEqual(rowFlags(row), ['MISMATCH']);
});

test('rowFlags: one side only -> UNPAIRED with that side', () => {
  const webOnly = { suffix: 'solo', web: clean({ branch: 'feat/solo' }), api: null };
  const apiOnly = { suffix: 'apionly', web: null, api: clean({ branch: 'feat/apionly', ahead: 3 }) };
  assert.equal(sameBranch(webOnly), '-');
  assert.deepEqual(rowFlags(webOnly), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags(apiOnly), ['UNPAIRED:api', 'UNPUSHED:api']);
});

test('rowFlags: detached one side -> DETACHED, not MISMATCH', () => {
  const row = {
    suffix: 'det',
    web: clean({ branch: null, detached: true, upstream: null, ahead: null, behind: null }),
    api: clean({ branch: 'feat/det' }),
  };
  assert.equal(sameBranch(row), '-');
  assert.deepEqual(rowFlags(row), ['DETACHED:web']);
});

test('rowFlags: prunable side -> MISSING', () => {
  const row = { suffix: 'gone', web: clean({ branch: 'feat/gone', prunable: true }), api: clean({ branch: 'feat/gone' }) };
  assert.deepEqual(rowFlags(row), ['MISSING:web']);
});

test('rowFlags: same flag on both sides has no side tag; fixed order', () => {
  const row = {
    suffix: 'x',
    web: clean({ branch: 'feat/a', modified: 1, upstream: null, ahead: null, behind: null }),
    api: clean({ branch: 'feat/b', untracked: 1, behind: 2 }),
  };
  assert.deepEqual(rowFlags(row), ['MISMATCH', 'DIRTY', 'UNPUSHED:web', 'BEHIND:api']);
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
  const webOnly = { suffix: 'x', web: clean({ progress: p(1), modified: 1 }), api: clean() };
  assert.deepEqual(rowFlags(webOnly), ['DIRTY:web', 'BLOCKED:web']);
  const both = { suffix: 'x', web: clean({ progress: p(1) }), api: clean({ progress: p(3) }) };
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
  assert.deepEqual(rowFlags({ suffix: 'plan-mobile', web: clean({ branch: 'docs/plan-mobile' }), api: null }), ['OK']);
  assert.deepEqual(rowFlags({ suffix: 'plan-mobile', web: null, api: clean({ branch: 'docs/plan-mobile', ahead: 1 }) }), ['UNPUSHED:api']);
  assert.deepEqual(rowFlags({ suffix: 'plan-x', web: clean({ untracked: 2 }), api: null }), ['DIRTY:web']);
});

test('rowFlags: root and other suffixes still get UNPAIRED', () => {
  assert.deepEqual(rowFlags({ suffix: '', web: clean({ branch: 'develop' }), api: null }), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags({ suffix: 'plan', web: null, api: clean() }), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags({ suffix: 'planner', web: clean(), api: null }), ['UNPAIRED:web']);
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
  assert.deepEqual(rowFlags({ suffix: 'test-login', web: clean({ ...detached, untracked: 1 }), api: null }), ['DETACHED:web', 'DIRTY:web']);
  assert.deepEqual(rowFlags({ suffix: 'test-login', web: null, api: clean({ ...detached }) }), ['DETACHED:api']);
});

test('rowFlags: suffixes other than plan- and test- still get UNPAIRED', () => {
  assert.deepEqual(rowFlags({ suffix: 'testsession', web: null, api: clean({ branch: 'chore/x' }) }), ['UNPAIRED:api']);
  assert.deepEqual(rowFlags({ suffix: 'x-test-a', web: clean(), api: null }), ['UNPAIRED:web']);
  assert.deepEqual(rowFlags({ suffix: 'dev-x', web: clean(), api: null }), ['UNPAIRED:web']);
});

// readProgress is not exported, so this runs the script itself against a throwaway local repo pair
// (temp dir, `git init` + worktree only; no remote, no network). Settings come from env, not a file.
test('report: test session progress file <topic>.test.progress.md is listed as a progress line', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pair-status-'));
  const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    for (const name of ['shop-web', 'shop-api']) {
      const repo = path.join(root, name);
      mkdirSync(repo);
      gitIn(repo, 'init', '-q');
      gitIn(repo, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    }
    // Test session worktree: detached, progress file never committed.
    const testWt = path.join(root, 'shop-api-test-login');
    gitIn(path.join(root, 'shop-api'), 'worktree', 'add', '-q', '--detach', testWt);
    const plans = path.join(testWt, 'docs', 'plans');
    mkdirSync(plans, { recursive: true });
    writeFileSync(path.join(plans, 'login.test.progress.md'), progressDoc([taskRow('T1', '완료'), taskRow('T2', '진행')]));
    writeFileSync(path.join(plans, 'login.md'), '# 계획 문서는 진행 파일이 아니다\n');

    const script = fileURLToPath(new URL('./pair-status.mjs', import.meta.url));
    const env = {
      ...process.env,
      SESSION_KIT_CONFIG: path.join(root, 'none.json'),
      SESSION_KIT_WORKSPACE: root,
      SESSION_KIT_FE_REPO: 'shop-web',
      SESSION_KIT_BE_REPO: 'shop-api',
    };
    const out = execFileSync(process.execPath, [script], { cwd: testWt, env, encoding: 'utf8', windowsHide: true });
    const lines = out.split(/\r?\n/);
    const progressLines = lines.filter((l) => /^\s+progress: /.test(l));
    // 기대값 출처: 의도(시험 세션 진행 파일도 `.progress.md` 로 끝나므로 진행 파일로 읽힌다) — T1 완료 + T2 진행 = done 1/2, doing 1.
    assert.deepEqual(progressLines, ['    progress: login.test.progress.md done 1/2, doing 1, blocked 0, waiting 0, decide 0']);
    // The line sits under the api side of the test-login row: detached, 0 modified, 1 untracked (docs/), no upstream.
    const at = lines.indexOf(progressLines[0]);
    assert.match(lines[at - 1], /^ {2}api: \(detached [0-9a-f]{7}\) 0\/1 - \d{4}-\d{2}-\d{2}$/);
    assert.equal(lines[at - 3], 'test-login same=- DETACHED:api,DIRTY:api');
    assert.equal(lines[at - 2], '  web: -');
  } finally {
    rmSync(root, { recursive: true, force: true });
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
  const planWebOnly = { suffix: 'plan-x', web: clean({ progress: p(1, 1), modified: 1 }), api: null };
  assert.deepEqual(rowFlags(planWebOnly), ['DIRTY:web', 'BLOCKED:web', 'DECIDE:web']);
  const both = { suffix: 'x', web: clean({ progress: p(1, 1) }), api: clean({ progress: p(2, 2) }) };
  assert.deepEqual(rowFlags(both), ['BLOCKED', 'DECIDE']);
});
