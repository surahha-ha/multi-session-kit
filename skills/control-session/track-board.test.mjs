import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normPath, tabLabelsByPath, tabCell, formatTime, parseReflogOldest, startCell,
  isPushed, pickMr, mrCell, judgeStatus, displayWidth, boardLines, renderTable, parseArgs,
  formatClock, headLine, BOARD_TAB, descendants, planOpen, pickWorkspace, boardCommand, boardSettings, mrQuery,
  prQuery, githubHeaders, mrIntervalMs, fromGithubPulls,
} from './track-board.mjs';

// ---- settings: optional baseBranch and gitlab keys of session-kit.config.json ----

test('boardSettings: no keys -> base develop, no MR source', () => {
  assert.deepEqual(boardSettings({}), { baseBranch: 'develop', gitlab: null, github: null });
  assert.deepEqual(boardSettings({ workspace: '/ws', gitlab: null }), { baseBranch: 'develop', gitlab: null, github: null });
});

test('boardSettings: baseBranch and gitlab read; project ids become strings', () => {
  const s = boardSettings({ baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: 12, api: 'group%2Fshop-api' } } });
  assert.deepEqual(s, { baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: '12', api: 'group%2Fshop-api' } }, github: null });
});

test('boardSettings: a gitlab key without host or both projects throws', () => {
  assert.throws(() => boardSettings({ gitlab: {} }), /settings gitlab/);
  assert.throws(() => boardSettings({ gitlab: { host: 'h', projects: { web: 1 } } }), /settings gitlab/);
  assert.throws(() => boardSettings({ gitlab: { projects: { web: 1, api: 2 } } }), /settings gitlab/);
  assert.throws(() => boardSettings({ gitlab: 'h' }), /settings gitlab/);
});

test('mrQuery: target branch is the base branch, URL-encoded', () => {
  assert.equal(mrQuery('develop'), 'merge_requests?state=all&target_branch=develop&order_by=updated_at&per_page=100');
  assert.equal(mrQuery('release/1'), 'merge_requests?state=all&target_branch=release%2F1&order_by=updated_at&per_page=100');
});

test('boardSettings: github repos read as owner/repo', () => {
  const s = boardSettings({ github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } });
  assert.deepEqual(s, { baseBranch: 'develop', gitlab: null, github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } });
});

test('boardSettings: a github key without two owner/repo values throws', () => {
  assert.throws(() => boardSettings({ github: {} }), /settings github/);
  assert.throws(() => boardSettings({ github: { repos: { web: 'acme/shop-web' } } }), /settings github/);
  assert.throws(() => boardSettings({ github: { repos: { web: 'shop-web', api: 'acme/shop-api' } } }), /settings github/);
  assert.throws(() => boardSettings({ github: { repos: { web: 'acme/shop-web', api: 'acme/x/../y' } } }), /settings github/);
  assert.throws(() => boardSettings({ github: 'acme/shop-web' }), /settings github/);
});

test('boardSettings: gitlab and github together throws', () => {
  const both = { gitlab: { host: 'h', projects: { web: 1, api: 2 } }, github: { repos: { web: 'a/b', api: 'a/c' } } };
  assert.throws(() => boardSettings(both), /not both/);
});

test('prQuery: PRs to the base branch, all states, latest updated first, URL-encoded', () => {
  assert.equal(prQuery('develop'), 'pulls?state=all&base=develop&sort=updated&direction=desc&per_page=100');
  assert.equal(prQuery('release/1'), 'pulls?state=all&base=release%2F1&sort=updated&direction=desc&per_page=100');
});

test('githubHeaders: no token -> no Authorization; token -> Bearer; User-Agent always set', () => {
  const anon = githubHeaders(undefined);
  assert.equal('Authorization' in anon, false);
  assert.equal(anon['User-Agent'], 'session-kit-track-board');
  assert.equal(anon.Accept, 'application/vnd.github+json');
  assert.equal(githubHeaders('').Authorization, undefined);
  assert.equal(githubHeaders('t0k3n').Authorization, 'Bearer t0k3n');
});

test('mrIntervalMs: GitHub without a token reads every 5 min; with a token or GitLab every 60 s', () => {
  const gh = { github: { repos: { web: 'a/b', api: 'a/c' } }, gitlab: null };
  const gl = { github: null, gitlab: { host: 'h', projects: { web: '1', api: '2' } } };
  assert.equal(mrIntervalMs(gh, undefined), 300000);
  assert.equal(mrIntervalMs(gh, 't0k3n'), 60000);
  assert.equal(mrIntervalMs(gl, undefined), 60000);
});

// ---- GitHub PR list -> MR shape. Fields follow the REST "List pull requests" response; values are fake. ----

const pr = (number, extra = {}) => ({
  number, state: 'open', merged_at: null, updated_at: '2026-12-01T10:00:00Z',
  head: { ref: 'feat/x', sha: 'a'.repeat(40), repo: { full_name: 'acme/shop-web' } },
  base: { ref: 'develop', repo: { full_name: 'acme/shop-web' } },
  ...extra,
});

test('fromGithubPulls: open -> opened, merged_at set -> merged, closed without merged_at -> closed', () => {
  const out = fromGithubPulls([
    pr(1),
    pr(2, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' }),
    pr(3, { state: 'closed' }),
  ]);
  assert.deepEqual(out.map((m) => m.state), ['opened', 'merged', 'closed']);
  assert.deepEqual(out[0], {
    iid: 1, mark: '#', state: 'opened', sha: 'a'.repeat(40), source_branch: 'feat/x', target_branch: 'develop', updated_at: '2026-12-01T10:00:00Z',
  });
});

test('fromGithubPulls: a fork PR (other head repo, or head repo deleted) gets no source branch', () => {
  const fork = pr(4, { head: { ref: 'feat/x', sha: 'c'.repeat(40), repo: { full_name: 'someone/shop-web' } } });
  const gone = pr(5, { head: { ref: 'feat/x', sha: 'c'.repeat(40), repo: null } });
  assert.deepEqual(fromGithubPulls([fork, gone]).map((m) => m.source_branch), [null, null]);
  assert.equal(pickMr(fromGithubPulls([fork, gone]), 'feat/x'), null);
});

test('fromGithubPulls: not a list (error body) -> null, so the MR cell shows ?', () => {
  assert.equal(fromGithubPulls({ message: 'API rate limit exceeded' }), null);
  assert.equal(mrCell(pickMr(fromGithubPulls({ message: 'Not Found' }), 'feat/x')), '?');
});

test('GitHub PR through pickMr, mrCell and judgeStatus: #number, 끝 only when the head sha is the local tip', () => {
  const head = 'a'.repeat(40);
  const mrs = fromGithubPulls([pr(7, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' })]);
  const mr = pickMr(mrs, 'feat/x');
  assert.equal(mrCell(mr), '#7 merged');
  const s = { branch: 'feat/x', head };
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, mr), '끝');
  assert.equal(judgeStatus({ ...s, head: 'b'.repeat(40) }, { sha: 'b'.repeat(40), ahead: 0 }, mr), '푸시됨');
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, pickMr(fromGithubPulls([pr(8)]), 'feat/x')), 'MR 열림');
});

// ---- fixtures: herdr 0.9.5 list JSON shape (one line, result.tabs / result.agents). Paths and ids are fake. ----

const tabJson = (tabs) => JSON.stringify({ id: 'cli:tab:list', result: { tabs, type: 'tab_list' } });
const agentJson = (agents) => JSON.stringify({ id: 'cli:agent:list', result: { agents, type: 'agent_list' } });
const tab = (tab_id, label) => ({ agent_status: 'idle', focused: false, label, number: 1, pane_count: 1, tab_id, workspace_id: tab_id.split(':')[0] });
const agent = (tab_id, cwd, extra = {}) => ({
  agent: 'claude', agent_status: 'idle', cwd, focused: false, pane_id: `${tab_id}:p1`, tab_id,
  terminal_title: '✳ 세션 제목은 쓰지 않는다', terminal_title_stripped: '세션 제목은 쓰지 않는다', workspace_id: tab_id.split(':')[0], ...extra,
});

// ---- tab label matching ----

test('tab match: backslash, forward slash and \\\\?\\ cwd forms, any letter case, find the worktree path', () => {
  const labels = tabLabelsByPath(
    tabJson([tab('wA:t1', 'alpha'), tab('wB:t1', 'beta'), tab('wC:t1', 'gamma')]),
    agentJson([
      agent('wA:t1', 'C:\\Work\\myapp-api-alpha'),
      agent('wB:t1', 'C:/Work/myapp-web-beta'),
      agent('wC:t1', '\\\\?\\C:\\Work\\myapp-web-gamma'),
    ]),
  );
  // git worktree list gives forward slashes; herdr gives any of the three forms.
  assert.equal(tabCell(labels, 'C:/Work/myapp-api-alpha'), 'alpha');
  assert.equal(tabCell(labels, 'c:/work/MYAPP-WEB-BETA'), 'beta');
  assert.equal(tabCell(labels, 'C:/Work/myapp-web-gamma'), 'gamma');
  assert.equal(tabCell(labels, 'C:\\Work\\myapp-web-gamma\\'), 'gamma');
});

test('normPath: the three forms give one key', () => {
  const key = 'c:/x/y';
  assert.equal(normPath('C:\\x\\y'), key);
  assert.equal(normPath('C:/x/y'), key);
  assert.equal(normPath('\\\\?\\C:\\x\\y'), key);
});

test('tab match: the label is the tab label, not the session title', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '작업 현황 칸')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api')]));
  assert.equal(tabCell(labels, 'C:/w/myapp-api'), '작업 현황 칸');
});

test('tab match: a worktree with no herdr session -> -', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '1')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api')]));
  assert.equal(tabCell(labels, 'C:/w/myapp-api-other'), '-');
});

test('tab match: herdr not read (null) or not herdr JSON -> every cell -', () => {
  assert.equal(tabCell(null, 'C:/w/myapp-api'), '-');
  assert.equal(tabLabelsByPath('herdr: command not found', agentJson([])), null);
  assert.equal(tabLabelsByPath(tabJson([]), '{"id":"cli:agent:list","result":{}}'), null);
});

test('tab match: two agents in one tab give one label; two tabs on one path give both', () => {
  const labels = tabLabelsByPath(
    tabJson([tab('wA:t1', '1'), tab('wB:t1', '1'), tab('wB:t2', '2')]),
    agentJson([
      agent('wA:t1', 'C:\\w\\infra'), agent('wA:t1', 'C:\\w\\infra'),
      agent('wB:t1', 'C:\\w\\myapp-web'), agent('wB:t2', 'C:\\w\\myapp-web'),
    ]),
  );
  assert.equal(tabCell(labels, 'C:/w/infra'), '1');
  assert.equal(tabCell(labels, 'C:/w/myapp-web'), '1,2');
});

test('tab match: an agent whose tab_id is not in the tab list is skipped', () => {
  const labels = tabLabelsByPath(tabJson([tab('wA:t1', '1')]), agentJson([agent('wZ:t9', 'C:\\w\\gone')]));
  assert.equal(tabCell(labels, 'C:/w/gone'), '-');
});

// ---- start time ----

test('formatTime: local MM-DD HH:mm', () => {
  assert.equal(formatTime(new Date(2026, 11, 3, 17, 11, 56)), '12-03 17:11');
  assert.equal(formatTime(new Date(2026, 0, 5, 9, 4, 0)), '01-05 09:04');
});

test('startCell: original folder (root) row -> - even when times exist', () => {
  assert.equal(startCell({ root: true, adminBirth: new Date(2026, 9, 1, 11, 22), reflogOldest: new Date(2026, 9, 1, 11, 22) }), '-');
});

test('startCell: admin folder birthtime first, then reflog, then -', () => {
  const birth = new Date(2026, 10, 13, 17, 9, 55);
  const reflog = new Date(2026, 10, 12, 8, 0, 0);
  assert.equal(startCell({ root: false, adminBirth: birth, reflogOldest: reflog }), '11-13 17:09');
  assert.equal(startCell({ root: false, adminBirth: null, reflogOldest: reflog }), '11-12 08:00');
  // birthtime 0 (file system without birthtime) counts as absent
  assert.equal(startCell({ root: false, adminBirth: new Date(0), reflogOldest: reflog }), '11-12 08:00');
  assert.equal(startCell({ root: false, adminBirth: null, reflogOldest: null }), '-');
});

test('parseReflogOldest: last line is the oldest entry (branch creation); empty -> null', () => {
  const text = 'chore/x@{1796290000}\nchore/x@{1796286000}\nchore/x@{1796285516}\n';
  assert.deepEqual(parseReflogOldest(text), new Date(1796285516 * 1000));
  assert.equal(parseReflogOldest(''), null);
});

// ---- push and status ----

const HEAD = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const side = (extra = {}) => ({
  path: 'C:/w/myapp-api-x', branch: 'feat/x', head: HEAD, detached: false, prunable: false, exists: true,
  modified: 0, untracked: 0, upstream: 'origin/feat/x', ahead: 0, behind: 0, ...extra,
});
const mrOf = (iid, state, sha, extra = {}) => ({
  iid, state, sha, source_branch: 'feat/x', target_branch: 'develop', updated_at: '2026-12-01T10:00:00.000Z', ...extra,
});

test('status: local commits not on origin/<branch> -> 진행', () => {
  assert.equal(judgeStatus(side({ ahead: 2 }), { sha: OTHER, ahead: 2 }, null), '진행');
});

test('status: origin/<branch> exists and local is not ahead -> 푸시됨', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, null), '푸시됨');
});

test('status: opened MR -> MR 열림', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(14, 'opened', HEAD)), 'MR 열림');
});

test('status: merged MR whose sha is the local tip -> 끝', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', HEAD)), '끝');
});

test('status: merged MR but local tip moved on -> not 끝', () => {
  // new local commits after the merge, not pushed
  assert.equal(judgeStatus(side({ ahead: 1 }), { sha: OTHER, ahead: 1 }, mrOf(52, 'merged', OTHER)), '진행');
  // new commits pushed, no new MR yet
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', OTHER)), '푸시됨');
});

test('status: upstream is only origin/develop (before first push) -> not pushed', () => {
  const beforePush = side({ upstream: 'origin/develop', ahead: 0, behind: 0 });
  assert.equal(isPushed({ sha: null, ahead: null }), false);
  assert.equal(judgeStatus(beforePush, { sha: null, ahead: null }, null), '진행');
});

test('status: GitLab unknown (undefined MR) falls back to git only', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, undefined), '푸시됨');
});

// ---- MR pick ----

test('pickMr: latest develop MR of the branch; other branch and other target ignored', () => {
  const mrs = [
    mrOf(60, 'opened', HEAD, { source_branch: 'feat/y' }),
    mrOf(59, 'merged', HEAD, { target_branch: 'master', updated_at: '2026-12-03T00:00:00.000Z' }),
    mrOf(40, 'merged', OTHER, { updated_at: '2026-11-01T00:00:00.000Z' }),
    mrOf(45, 'opened', HEAD, { updated_at: '2026-12-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[3]);
});

test('pickMr: another base branch picks MRs to that branch only', () => {
  const mrs = [mrOf(3, 'merged', HEAD, { target_branch: 'main' }), mrOf(4, 'opened', HEAD)];
  assert.deepEqual(pickMr(mrs, 'feat/x', 'main'), mrs[0]);
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[1]);
});

test('pickMr: same updated_at -> higher iid', () => {
  const mrs = [mrOf(7, 'closed', HEAD), mrOf(9, 'opened', HEAD)];
  assert.deepEqual(pickMr(mrs, 'feat/x'), mrs[1]);
});

test('pickMr + mrCell: none -> -, GitLab failed -> ?, found -> !iid state', () => {
  assert.equal(pickMr([], 'feat/x'), null);
  assert.equal(mrCell(pickMr([], 'feat/x')), '-');
  assert.equal(pickMr(null, 'feat/x'), undefined);
  assert.equal(mrCell(pickMr(null, 'feat/x')), '?');
  assert.equal(mrCell(mrOf(52, 'merged', HEAD)), '!52 merged');
  assert.equal(pickMr(null, null), null); // detached: no branch, no MR
});

// ---- table ----

test('displayWidth: Hangul takes two columns', () => {
  assert.equal(displayWidth('abc'), 3);
  assert.equal(displayWidth('끝'), 2);
  assert.equal(displayWidth('MR 열림'), 7);
});

test('renderTable: columns line up by display width; last column not padded', () => {
  const out = renderTable(['탭', 'b'], [['작업 칸', 'x'], ['1', 'yy']]);
  assert.equal(out, ['탭       b', '-------  --', '작업 칸  x', '1        yy'].join('\n'));
});

test('boardLines: one line per present side, web before api, cells in header order', () => {
  const rows = [
    { suffix: '', web: side({ path: 'C:/w/myapp-web', branch: 'develop', upstream: 'origin/develop' }), api: null },
    {
      suffix: 'x',
      web: side({ path: 'C:/w/myapp-web-x' }),
      api: side({ path: 'C:/w/myapp-api-x', ahead: null, upstream: null }),
    },
    { suffix: 'gone', web: side({ path: 'C:/w/myapp-web-gone', prunable: true }), api: null },
  ];
  const facts = {
    tabs: tabLabelsByPath(tabJson([tab('wA:t1', '2')]), agentJson([agent('wA:t1', 'C:\\w\\myapp-api-x')])),
    mrs: { web: [mrOf(14, 'opened', HEAD)], api: null },
    sides: new Map([
      ['C:/w/myapp-web', { origin: { sha: HEAD, ahead: 0 }, start: '-' }],
      ['C:/w/myapp-web-x', { origin: { sha: HEAD, ahead: 0 }, start: '12-01 09:00' }],
      ['C:/w/myapp-api-x', { origin: { sha: null, ahead: null }, start: '12-01 09:01' }],
    ]),
  };
  assert.deepEqual(boardLines(rows, facts), [
    ['-', '(root)', 'web', 'develop', '-', '+0/-0', '-', '푸시됨'],
    ['-', 'x', 'web', 'feat/x', '12-01 09:00', '+0/-0', '!14 opened', 'MR 열림'],
    ['2', 'x', 'api', 'feat/x', '12-01 09:01', 'no-up', '?', '진행'],
    ['-', 'gone', 'web', 'feat/x', '-', 'MISSING', '-', '-'],
  ]);
});

// ---- head line ----

test('formatClock: local HH:MM:SS, two digits each', () => {
  assert.equal(formatClock(new Date(2026, 11, 3, 17, 42, 15)), '17:42:15');
  assert.equal(formatClock(new Date(2026, 0, 5, 9, 4, 7)), '09:04:07');
});

test('headLine: watch run shows refresh time, interval and last GitLab read time', () => {
  const out = headLine({
    refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'gitlab', mrAt: new Date(2026, 11, 3, 17, 41, 30), mrFailed: [],
  });
  assert.equal(out, 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30');
});

test('headLine: failed GitLab read is marked with the failed repos', () => {
  const at = new Date(2026, 11, 3, 17, 41, 30);
  const base = { refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'gitlab', mrAt: at };
  assert.equal(headLine({ ...base, mrFailed: ['api'] }), 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(api)');
  assert.equal(headLine({ ...base, mrFailed: ['web', 'api'] }), 'track-board | refreshed 17:42:15 | every 15s | gitlab 17:41:30 FAILED(web,api)');
});

test('headLine: GitHub source is named github', () => {
  const out = headLine({
    refreshed: new Date(2026, 11, 3, 17, 42, 15), watchSec: 15, source: 'github', mrAt: new Date(2026, 11, 3, 17, 40, 0), mrFailed: ['web'],
  });
  assert.equal(out, 'track-board | refreshed 17:42:15 | every 15s | github 17:40:00 FAILED(web)');
});

test('headLine: one run says once; no GitLab read yet -> gitlab -', () => {
  const out = headLine({ refreshed: new Date(2026, 11, 3, 8, 0, 5), watchSec: null, source: 'gitlab', mrAt: null, mrFailed: [] });
  assert.equal(out, 'track-board | refreshed 08:00:05 | once | gitlab -');
});

test('headLine: no MR source set -> only -, with no source name', () => {
  const out = headLine({ refreshed: new Date(2026, 11, 3, 8, 0, 5), watchSec: 15, source: null, mrAt: null, mrFailed: [] });
  assert.equal(out, 'track-board | refreshed 08:00:05 | every 15s | -');
});

test('headLine: ASCII only, so herdr panes show it without width problems', () => {
  const out = headLine({ refreshed: new Date(), watchSec: 3, source: 'github', mrAt: new Date(), mrFailed: ['web'] });
  assert.equal(/^[\x20-\x7e]*$/.test(out), true);
});

// ---- CLI args ----

test('parseArgs: none -> one run; --watch -> 15 s; --watch N -> N s; anything else throws', () => {
  assert.deepEqual(parseArgs([]), { watchSec: null });
  assert.deepEqual(parseArgs(['--watch']), { watchSec: 15 });
  assert.deepEqual(parseArgs(['--watch', '30']), { watchSec: 30 });
  assert.throws(() => parseArgs(['--watch', '0']));
  assert.throws(() => parseArgs(['--watch', 'x']));
  assert.throws(() => parseArgs(['--fetch']));
});

test('parseArgs: --open alone asks for the board pane; --open with anything else throws', () => {
  assert.deepEqual(parseArgs(['--open']), { open: true });
  assert.throws(() => parseArgs(['--open', '30']));
  assert.throws(() => parseArgs(['--watch', '--open']));
});

// ---- --open: which pane becomes the board ----

const proc = (pid, ppid, name, cmdline) => ({ pid, ppid, name, cmdline });
const watchProc = proc(900, 100, 'node.exe', '"C:\\n\\node.exe" C:/w/myapp-api/skills/control-session/track-board.mjs --watch');
const otherProc = proc(901, 100, 'vim.exe', 'vim notes.txt');
/** One herdr pane as planOpen takes it; by default an idle shell in a tab with the herdr default label. */
const pane = (paneId, extra = {}) => ({ paneId, tabId: `t-${paneId}`, label: '1', agent: false, procs: [], ...extra });

test('board tab name is 현황 칸', () => {
  assert.equal(BOARD_TAB, '현황 칸');
});

test('planOpen: no pane at all, or only unrelated panes -> create', () => {
  assert.deepEqual(planOpen([]), { action: 'create' });
  assert.deepEqual(planOpen([pane('a'), pane('b', { procs: [otherProc] }), pane('c', { agent: true })]), { action: 'create' });
});

test('planOpen: the tab name must match exactly -> an idle shell or an agent in a tab that only contains it is never used', () => {
  for (const label of ['작업 현황 칸', '현황 칸 2', '현황칸', '1']) {
    assert.deepEqual(planOpen([pane('a', { label })]), { action: 'create' }, label);
  }
  assert.deepEqual(planOpen([pane('a', { label: '작업 현황 칸', agent: true })]), { action: 'create' });
});

test('planOpen: a running watch is focused whatever its tab is called (started by hand)', () => {
  assert.deepEqual(planOpen([pane('a'), pane('b', { label: 'x', procs: [watchProc] })]), { action: 'focus', tabId: 't-b' });
});

test('planOpen: a hand-started watch counts in each command form', () => {
  for (const cmdline of [
    'node skills/control-session/track-board.mjs --watch',
    '"C:\\Program Files\\nodejs\\node.exe" "C:\\a b\\track-board.mjs" --watch 30',
    'node track-board.mjs --watch 3',
  ]) {
    assert.deepEqual(planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', cmdline)] })]), { action: 'focus', tabId: 't-a' }, cmdline);
  }
});

test('planOpen: not a watch -> another node script, a one-run or --open board, a test file, a shell that only names the watch', () => {
  for (const p of [
    proc(1, 100, 'node.exe', 'node server.mjs --watch'),
    proc(1, 100, 'node.exe', 'node track-board.mjs'),
    proc(1, 100, 'node.exe', 'node track-board.mjs --open'),
    proc(1, 100, 'node.exe', 'node my-track-board.mjs --watch'),
    proc(1, 100, 'node.exe', 'node --test --watch track-board.test.mjs'),
    proc(1, 100, 'bash.exe', 'bash -c "node track-board.mjs --watch"'),
    proc(1, 100, 'node.exe', null),
  ]) {
    assert.deepEqual(planOpen([pane('a', { procs: [p] })]), { action: 'create' }, String(p.cmdline));
  }
});

test('planOpen: 현황 칸 tab whose watch died (idle shell) -> rerun in that pane', () => {
  assert.deepEqual(planOpen([pane('a'), pane('b', { label: BOARD_TAB })]), { action: 'rerun', tabId: 't-b', paneId: 'b' });
});

test('planOpen: 현황 칸 tab where another program or an agent runs -> left alone, create', () => {
  assert.deepEqual(planOpen([pane('a', { label: BOARD_TAB, procs: [otherProc] })]), { action: 'create' });
  assert.deepEqual(planOpen([pane('a', { label: BOARD_TAB, agent: true })]), { action: 'create' });
});

test('planOpen: a watch that an agent runs in the background is not on screen -> not focused', () => {
  assert.deepEqual(planOpen([pane('a', { agent: true, procs: [proc(1, 100, 'claude.exe', 'claude'), watchProc] })]), { action: 'create' });
});

test('planOpen: several tabs -> a running watch wins over a dead 현황 칸 tab, in either order', () => {
  const dead = pane('dead', { label: BOARD_TAB });
  const live = pane('live', { label: 'x', procs: [watchProc] });
  assert.deepEqual(planOpen([dead, live]), { action: 'focus', tabId: 't-live' });
  assert.deepEqual(planOpen([live, dead]), { action: 'focus', tabId: 't-live' });
});

test('planOpen: several 현황 칸 tabs -> the busy one is skipped, the idle one is rerun', () => {
  const busy = pane('busy', { label: BOARD_TAB, procs: [otherProc] });
  const idle = pane('idle', { label: BOARD_TAB });
  assert.deepEqual(planOpen([busy, idle]), { action: 'rerun', tabId: 't-idle', paneId: 'idle' });
});

test('descendants: children and grandchildren of the pane shell, not the shell itself or its siblings', () => {
  const table = [
    proc(100, 1, 'powershell.exe', 'powershell'), proc(200, 1, 'powershell.exe', 'powershell'),
    proc(110, 100, 'bash.exe', 'bash'), proc(111, 110, 'node.exe', 'node x'), proc(210, 200, 'vim.exe', 'vim'),
  ];
  assert.deepEqual(descendants(table, 100).map((p) => p.pid), [110, 111]);
  assert.deepEqual(descendants(table, 111), []);
});

test('descendants: pid 0 is its own parent in the Windows table -> still ends', () => {
  assert.deepEqual(descendants([proc(0, 0, 'System Idle Process', null), proc(4, 0, 'System', null)], 0).map((p) => p.pid), [4]);
});

// ---- --open: where the board runs ----

test('pickWorkspace: the workspace of an original folder, web before api, never the one of a worktree', () => {
  const ws = (workspace_id, checkout_path) => ({ workspace_id, label: 'x', ...(checkout_path ? { worktree: { checkout_path } } : {}) });
  const repos = { web: 'C:/w/myapp-web', api: 'C:/w/myapp-api' };
  const track = ws('wT', 'C:/w/myapp-api-x');
  const api = ws('wB', '\\\\?\\C:\\w\\myapp-api');
  const web = ws('wA', '\\\\?\\C:\\w\\myapp-web');
  assert.equal(pickWorkspace([track, ws('wN'), api, web], repos), 'wA');
  assert.equal(pickWorkspace([track, api], repos), 'wB');
  assert.equal(pickWorkspace([track, ws('wN')], repos), null);
});

test('boardCommand: goes to the original folder, then runs the absolute script path with --watch, quoted for blanks', () => {
  assert.equal(
    boardCommand('C:/w x/myapp-web', 'C:/a b/track-board.mjs'),
    'cd "C:/w x/myapp-web"; node "C:/a b/track-board.mjs" --watch',
  );
});
