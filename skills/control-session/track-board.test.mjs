import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normPath, tabLabelsByPath, tabLabelsBySession, tabCell, formatTime, parseReflogOldest, startCell,
  pickMr, mrCell, judgeStatus, displayWidth, boardLines, renderTable, parseArgs,
  formatClock, headLine, BOARD_TAB, descendants, planOpen, pickWorkspace, boardCommand, boardSettings, mrQuery,
  prQuery, githubHeaders, mrIntervalMs, fromGithubPulls, boardTurn, boardTurnLines, clip,
} from './track-board.mjs';
import { collectRows } from './pair-status.mjs';
import { isPushed } from './track-state.mjs';

// ---- settings: 작업공간의 선택 키 baseBranch · gitlab · github ----

/** 레포 두 개(web · api)인 작업공간. */
const shop = (keys = {}) => ({
  name: 'shop', root: 'C:/w', repos: [{ name: 'shop-web', side: 'web' }, { name: 'shop-api', side: 'api' }], ...keys,
});

test('boardSettings: no keys -> base develop, no MR source', () => {
  assert.deepEqual(boardSettings(shop()), { baseBranch: 'develop', gitlab: null, github: null });
  assert.deepEqual(boardSettings(shop({ gitlab: null })), { baseBranch: 'develop', gitlab: null, github: null });
});

test('boardSettings: MR 원천의 값은 설정의 쪽마다 하나다 — 1개 · 3개', () => {
  const one = { ...shop(), repos: [{ name: 'shop-app', side: 'app' }] };
  assert.deepEqual(boardSettings({ ...one, github: { repos: { app: 'acme/shop-app' } } }).github, { repos: { app: 'acme/shop-app' } });
  const three = { ...shop(), repos: [...shop().repos, { name: 'shop-app', side: 'app' }] };
  assert.deepEqual(boardSettings({ ...three, gitlab: { host: 'h', projects: { web: 1, api: 2, app: 3 } } }).gitlab,
    { host: 'h', projects: { web: '1', api: '2', app: '3' } });
  assert.throws(() => boardSettings({ ...three, gitlab: { host: 'h', projects: { web: 1, api: 2 } } }), /settings gitlab: .*web, api, app$/);
  assert.throws(() => boardSettings({ ...three, github: { repos: { web: 'a/b', api: 'a/c' } } }), /settings github: .*web, api, app$/);
});

test('boardSettings: baseBranch and gitlab read; project ids become strings', () => {
  const s = boardSettings(shop({ baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: 12, api: 'group%2Fshop-api' } } }));
  assert.deepEqual(s, { baseBranch: 'main', gitlab: { host: 'gitlab.example.com', projects: { web: '12', api: 'group%2Fshop-api' } }, github: null });
});

test('boardSettings: a gitlab key without host or both projects throws', () => {
  assert.throws(() => boardSettings(shop({ gitlab: {} })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: { host: 'h', projects: { web: 1 } } })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: { projects: { web: 1, api: 2 } } })), /settings gitlab/);
  assert.throws(() => boardSettings(shop({ gitlab: 'h' })), /settings gitlab/);
});

test('mrQuery: target branch is the base branch, URL-encoded', () => {
  assert.equal(mrQuery('develop'), 'merge_requests?state=all&target_branch=develop&order_by=updated_at&per_page=100');
  assert.equal(mrQuery('release/1'), 'merge_requests?state=all&target_branch=release%2F1&order_by=updated_at&per_page=100');
});

test('boardSettings: github repos read as owner/repo', () => {
  const s = boardSettings(shop({ github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } }));
  assert.deepEqual(s, { baseBranch: 'develop', gitlab: null, github: { repos: { web: 'acme/shop-web', api: 'acme/shop.api' } } });
});

test('boardSettings: a github key without two owner/repo values throws', () => {
  assert.throws(() => boardSettings(shop({ github: {} })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'acme/shop-web' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'shop-web', api: 'acme/shop-api' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: { repos: { web: 'acme/shop-web', api: 'acme/x/../y' } } })), /settings github/);
  assert.throws(() => boardSettings(shop({ github: 'acme/shop-web' })), /settings github/);
});

test('boardSettings: gitlab and github together throws', () => {
  const both = { gitlab: { host: 'h', projects: { web: 1, api: 2 } }, github: { repos: { web: 'a/b', api: 'a/c' } } };
  assert.throws(() => boardSettings(shop(both)), /not both/);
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

test('mrIntervalMs: 토큰 없는 GitHub 는 레포 수와 상관없이 시간당 24회를 넘지 않고 5분보다 잦지 않다', () => {
  const gh = (n) => ({ gitlab: null, github: { repos: Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, 'a/b'])) } });
  assert.equal(mrIntervalMs(gh(1), undefined), 300000);
  assert.equal(mrIntervalMs(gh(3), undefined), 450000); // 3개 × 시간당 8번 = 24회
  assert.equal(mrIntervalMs(gh(6), undefined), 900000);
  assert.equal(mrIntervalMs(gh(6), 't0k3n'), 60000);
});

// ---- GitHub PR list -> MR shape. Fields follow the REST "List pull requests" response; values are fake. ----

const pr = (number, extra = {}) => ({
  number, html_url: `https://github.com/acme/shop-web/pull/${number}`, state: 'open', merged_at: null, updated_at: '2026-12-01T10:00:00Z',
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
    web_url: 'https://github.com/acme/shop-web/pull/1',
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

test('GitHub PR through pickMr, mrCell and judgeStatus: #number, 병합됨 only when the head sha is the local tip', () => {
  const head = 'a'.repeat(40);
  const mrs = fromGithubPulls([pr(7, { state: 'closed', merged_at: '2026-12-02T00:00:00Z' })]);
  const mr = pickMr(mrs, 'feat/x');
  assert.equal(mrCell(mr), '#7 merged');
  const s = { branch: 'feat/x', head };
  assert.equal(judgeStatus(s, { sha: head, ahead: 0 }, mr), '병합됨');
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

test('tabLabelsBySession: 세션 id 로 탭 이름을 찾는다. 세션 id 나 탭이 없는 행은 뺀다', () => {
  const session = (value) => ({ agent_session: { agent: 'claude', kind: 'id', value } });
  const labels = tabLabelsBySession(
    tabJson([tab('wA:t1', '쿠폰'), tab('wB:t1', '장바구니')]),
    agentJson([agent('wA:t1', 'C:\\w\\x', session('s-1')), agent('wB:t1', 'C:\\w\\x', session('s-2')), agent('wB:t1', 'C:\\w\\x'), agent('wZ:t9', 'C:\\w\\x', session('s-3'))]),
  );
  assert.deepEqual([...labels], [['s-1', '쿠폰'], ['s-2', '장바구니']]);
  assert.equal(tabLabelsBySession('herdr: command not found', agentJson([])), null);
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

test('status: merged MR whose sha is the local tip -> 병합됨', () => {
  assert.equal(judgeStatus(side(), { sha: HEAD, ahead: 0 }, mrOf(52, 'merged', HEAD)), '병합됨');
});

test('status: merged MR but local tip moved on -> not 병합됨', () => {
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

test('status: MR 열림 은 git 상태가 푸시됨이나 진행일 때만, 병합된 MR 의 sha 가 끝과 같으면 git 이 몰라도 병합됨', () => {
  const opened = mrOf(14, 'opened', HEAD);
  const merged = mrOf(14, 'merged', HEAD); // squash 병합이면 끝이 기본 브랜치에 없다
  const facts = {
    pushed: { created: true, inBase: false, sha: HEAD },
    doing: { created: true, inBase: false, sha: null },
    merged: { created: true, inBase: true, sha: HEAD },
    idle: { created: false, inBase: true, sha: null },
    unknown: { unknown: true },
  };
  const want = { pushed: ['푸시됨', 'MR 열림'], doing: ['진행', 'MR 열림'], merged: ['병합됨', '병합됨'], idle: ['시작 전', '시작 전'], unknown: ['?', '?'] };
  for (const [name, [alone, withMr]] of Object.entries(want)) {
    assert.equal(judgeStatus(side(), facts[name], null), alone, name);
    assert.equal(judgeStatus(side(), facts[name], opened), withMr, name);
    assert.equal(judgeStatus(side(), facts[name], merged), '병합됨', name);
  }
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
  assert.equal(displayWidth('🎉 ✅'), 5); // 이모지도 두 칸이다
  assert.equal(displayWidth('… · → ✓'), 7);
});

test('renderTable: columns line up by display width; last column not padded', () => {
  const out = renderTable(['탭', 'b'], [['작업 칸', 'x'], ['1', 'yy']]);
  assert.equal(out, ['탭       b', '-------  --', '작업 칸  x', '1        yy'].join('\n'));
});

test('boardLines: one line per present side, web before api, cells in header order', () => {
  const rows = [
    { suffix: '', sides: { web: side({ path: 'C:/w/myapp-web', branch: 'develop', upstream: 'origin/develop' }), api: null } },
    {
      suffix: 'x',
      sides: {
        web: side({ path: 'C:/w/myapp-web-x' }),
        api: side({ path: 'C:/w/myapp-api-x', ahead: null, upstream: null }),
      },
    },
    { suffix: 'gone', sides: { web: side({ path: 'C:/w/myapp-web-gone', prunable: true }), api: null } },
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

test('boardLines: 레포 3개 -> 쪽 이름과 순서는 행을 따르고, MR 은 그 쪽 목록에서 고른다', () => {
  const at = (name) => side({ path: `C:/w/${name}-x` });
  const rows = [{ suffix: 'x', sides: { web: at('myapp-web'), api: null, app: at('myapp-app') } }];
  const origin = { sha: HEAD, ahead: 0 };
  const facts = {
    tabs: null,
    mrs: { web: [], api: [], app: [mrOf(3, 'opened', HEAD)] },
    sides: new Map(['myapp-web', 'myapp-app'].map((n) => [`C:/w/${n}-x`, { origin, start: '-' }])),
  };
  assert.deepEqual(boardLines(rows, facts), [
    ['-', 'x', 'web', 'feat/x', '-', '+0/-0', '-', '푸시됨'],
    ['-', 'x', 'app', 'feat/x', '-', '+0/-0', '!3 opened', 'MR 열림'],
  ]);
});

test('boardLines: 원본 폴더가 먼저, 트랙은 가닥 순서, 워크트리 없는 트랙은 레포와 브랜치가 - 인 한 줄', () => {
  const row = (suffix, stream) => ({ suffix, track: { stream }, sides: { web: side({ path: suffix, branch: `feat/${suffix || 'root'}` }) } });
  const solo = (name, stream, due, done) => ({ name, track: { stream, due }, counts: { done, total: 2 } });
  const facts = {
    tabs: null, mrs: { web: [] }, sides: new Map(),
    streams: [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }],
    solos: [solo('price', 'pay', '2026-01-05', 1), solo('memo', 'pay', null, 0), solo('report', null, '2026-01-05', 2)],
  };
  const lines = boardLines([row('', null), row('a', null), row('b', 'orders'), row('c', 'pay')], facts);
  assert.deepEqual(lines.map((l) => l[1]), ['(root)', 'c', 'price', 'memo', 'b', 'a', 'report']);
  assert.deepEqual(lines[2], ['-', 'price', '-', '-', '-', '-', '-', '기한 01-05']);
  assert.deepEqual([lines[3][7], lines[6][7]], ['진행', '끝']);
});

test('boardLines: 상태 칸 — 병합됨에는 말을 덧붙이고, detached 는 -, facts 가 없으면 ?', () => {
  const merged = { created: true, inBase: true, sha: HEAD, deploys: { stage: true } };
  const cell = (over, origin, suffix = 'x') => boardLines([{ suffix, track: { stream: null }, sides: { web: side({ path: 'p', ...over }) } }],
    { tabs: null, mrs: { web: [] }, sides: new Map([['p', { origin, start: '-' }]]) })[0][7];
  assert.equal(cell({}, merged), '병합됨 · 정리 필요');
  assert.equal(cell({ untracked: 1 }, merged), '병합됨 · 미커밋 있음');
  assert.equal(cell({ branch: null, detached: true }, {}), '-');
  assert.equal(cell({}, undefined), '?');
});

test('boardLines: 원본 폴더는 upstream 이 아니라 origin/<브랜치> 로 보고, MR 도 본다', () => {
  const cell = (over, origin, mrs = []) => boardLines([{ suffix: '', track: { stream: null }, sides: { web: side({ path: 'p', ...over }) } }],
    { tabs: null, mrs: { web: mrs }, sides: new Map([['p', { origin, start: '-' }]]) })[0][7];
  const none = { sha: null, ahead: null };
  const same = { sha: HEAD, ahead: 0 };
  assert.equal(cell({ upstream: 'origin/develop' }, none), '진행'); // 아직 푸시하지 않았다
  assert.equal(cell({ upstream: 'origin/develop', ahead: 1 }, same), '푸시됨'); // push -u 없이 푸시했다
  assert.equal(cell({ upstream: 'develop' }, none), '진행'); // 로컬 브랜치를 따라간다
  assert.equal(cell({}, { sha: OTHER, ahead: 0 }), '푸시됨'); // 원격이 앞서 있다
  assert.equal(cell({}, { sha: OTHER, ahead: 2 }), '진행');
  assert.equal(cell({}, same, [mrOf(1, 'opened', HEAD)]), 'MR 열림');
  assert.equal(cell({}, same, [mrOf(1, 'merged', HEAD)]), '병합됨');
  assert.equal(cell({}, null), '?'); // 레포를 읽지 못했다
});

// ---- 표 앞의 「내 차례」 ----

test('boardTurn: 합쳐서 병합한 트랙은 할 일이 없다. MR 이 열려 있고 로컬과 원격이 같으면 병합 승인, 보내지 않은 것이 있으면 커밋 · 푸시다', () => {
  const own = { file: 'x.progress.md', meta: { branch: 'feat/x' }, counts: { done: 1, total: 1, decide: 0 }, requirements: [], openChecks: 0 };
  const web = (over) => side({ facts: { inBase: false, sha: HEAD, deploys: {} }, date: '2026-01-04', progress: [own], ...over });
  const asked = (over, mrs, baseBranch = 'develop') => {
    const rows = [{ suffix: 'x', sides: { web: web(over) }, track: { kind: '코드', due: null } }];
    return boardTurn({ rows, solos: [], decisions: [], lost: false }, { mrs, baseBranch, today: '2026-01-10' }).turns.map((t) => t.what);
  };
  const yes = ['병합 승인'];
  assert.deepEqual(asked({}, {}), yes); // MR 원천이 없다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'opened', HEAD)] }), yes);
  assert.deepEqual(asked({ untracked: 1 }, { web: [mrOf(1, 'opened', HEAD)] }), ['커밋 · 푸시']);
  assert.deepEqual(asked({ facts: { inBase: false, sha: OTHER, deploys: {} } }, { web: [mrOf(1, 'opened', OTHER)] }), ['커밋 · 푸시']); // 푸시하지 않은 커밋이 있다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', HEAD)] }), []);
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', OTHER)] }), yes); // 병합한 뒤 커밋을 더했다
  assert.deepEqual(asked({}, { web: [mrOf(1, 'merged', HEAD)] }, 'main'), yes); // 다른 브랜치로 병합했다
});

test('clip: 화면 너비로 자르고 … 을 붙인다. 한글은 두 칸이다', () => {
  assert.equal(clip('abcdef', 6), 'abcdef');
  assert.equal(clip('abcdefg', 6), 'abcde…');
  assert.equal(clip('쿠폰칸', 6), '쿠폰칸');
  assert.equal(clip('쿠폰칸a', 6), '쿠폰…');
  assert.equal(clip('a쿠폰칸', 6), 'a쿠폰…');
});

test('boardTurnLines: 계속 띄울 때만 7건으로 줄이고 폭에 맞춰 자른다', () => {
  const turn = { turns: Array.from({ length: 9 }, (_, i) => ({ name: 'cart', what: `질문 Q${i + 1}`, when: '오늘', text: '쿠폰 칸을 어디에 두나?' })), waits: [], unread: [] };
  const once = boardTurnLines(turn, { failed: false, watch: false, columns: 20 });
  assert.equal(once.length, 10);
  assert.equal(once[9], '  cart · 질문 Q9 · 오늘: 쿠폰 칸을 어디에 두나?');
  const watch = boardTurnLines(turn, { failed: false, watch: true, columns: 20 });
  assert.deepEqual([watch.length, watch[0], watch[7], watch[8]], [9, '내 차례 9건', '  cart · 질문 Q7 · …', '  … 외 2건']);
  assert.equal(boardTurnLines(turn, { failed: false, watch: true, columns: undefined })[7], '  cart · 질문 Q7 · 오늘: 쿠폰 칸을 어디에 두나?');
  assert.deepEqual(boardTurnLines({ turns: [], waits: [], unread: [] }, { failed: true, watch: true }), ['내 차례 없음 (못 읽은 것 있음)']);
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

test('planOpen: 작업공간 이름이 있는 watch 는 그 작업공간일 때만 옮겨 간다', () => {
  const plan = (args, name) => planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', `node "C:/k/track-board.mjs" ${args}`)] })], name).action;
  assert.equal(plan('--watch --workspace myapp', 'myapp'), 'focus');
  assert.equal(plan('--watch 30 --workspace "my app"', 'my app'), 'focus');
  assert.equal(plan('--workspace myapp --watch', 'myapp'), 'focus');
  assert.equal(plan('--watch --workspace myapp', 'personal'), 'create');
  assert.equal(plan('--workspace "my app" --watch', 'my'), 'create');
  assert.equal(plan('--watch', 'personal'), 'focus'); // 손으로 띄운 watch: 어느 작업공간인지 모른다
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

test('planOpen: 탭 이름과 스크립트를 넘기면 그것만 찾는다. 작업 보드와 현황 칸은 서로의 것이 아니다', () => {
  const board = { tab: '작업 보드', script: 'board.mjs' };
  const running = proc(1, 100, 'node.exe', 'node "C:/k/board.mjs" --watch --workspace "myapp"');
  assert.deepEqual(planOpen([pane('a', { procs: [watchProc] }), pane('b', { label: BOARD_TAB })], 'myapp', board), { action: 'create' });
  assert.deepEqual(planOpen([pane('a', { procs: [running] })], 'myapp'), { action: 'create' });
  assert.deepEqual(planOpen([pane('a', { procs: [running] })], 'myapp', board), { action: 'focus', tabId: 't-a' });
  assert.deepEqual(planOpen([pane('a', { label: '작업 보드' })], 'myapp', board), { action: 'rerun', tabId: 't-a', paneId: 'a' });
  assert.deepEqual(planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', 'node C:/k/boardxmjs --watch')] })], 'myapp', board), { action: 'create' });
});

test('planOpen: 도는 watch 의 번호를 넘기면, 이름 없는 watch 는 그 번호일 때만 이 작업공간의 것이다', () => {
  const board = (pid) => ({ tab: '작업 보드', script: 'board.mjs', pid });
  const panes = (cmdline) => [pane('a', { procs: [proc(7, 100, 'node.exe', cmdline)] })];
  const nameless = panes('node "C:/k/board.mjs" --watch');
  assert.deepEqual(planOpen(nameless, 'myapp', board(7)), { action: 'focus', tabId: 't-a' });
  for (const pid of [8, null]) assert.deepEqual(planOpen(nameless, 'myapp', board(pid)), { action: 'create' }, String(pid));
  assert.deepEqual(planOpen(panes('node C:/k/board.mjs --workspace myapp --watch'), 'myapp', board(null)), { action: 'focus', tabId: 't-a' });
  assert.deepEqual(planOpen(panes('node C:/k/board.mjs --workspace other --watch'), 'myapp', board(7)), { action: 'create' });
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

test('boardCommand: goes to the original folder, then runs the absolute script path with --watch and the workspace, quoted for blanks', () => {
  const command = boardCommand('C:/w x/myapp-web', 'C:/a b/track-board.mjs', 'my app');
  assert.equal(command, 'cd "C:/w x/myapp-web"; node "C:/a b/track-board.mjs" --watch --workspace "my app"');
  // 띄운 watch 를 다음 --open 이 찾아야 한다.
  assert.equal(planOpen([pane('a', { procs: [proc(1, 100, 'node.exe', command.split('; ')[1])] })], 'my app').action, 'focus');
});

// ---- 스크립트 직접 실행: herdr 도 네트워크도 부르기 전에 끝나는 길만 돌린다 ----

const SCRIPT = fileURLToPath(new URL('./track-board.mjs', import.meta.url));

// 명령이 끝난 뒤에도 git 자식이 잠깐 폴더를 잡는다. rmSync 는 이때의 EPERM 을 다시 시도하지 않는다.
const CLEAN = { recursive: true, force: true, maxRetries: 20, retryDelay: 50 };

/** 레포가 없는 작업공간 personal 에서 스크립트를 돌린다. use 는 임시 폴더를 받아 돌릴 스크립트 경로로 run 을 부른다. */
function runInEmptyWorkspace(args, use = (root, run) => run(SCRIPT)) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    const env = { ...process.env, SESSION_KIT_CONFIG: file };
    return use(root, (script) => spawnSync(process.execPath, [script, ...args], { cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 20000 }));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('실행: 레포 0개 -> 한 번 · --watch · --open 모두 「레포 없음」 한 줄, 종료코드 0', () => {
  for (const args of [[], ['--watch', '1'], ['--open']]) {
    const r = runInEmptyWorkspace(args);
    assert.equal(r.stdout, '레포 없음 (작업공간 personal)\n', args.join(' '));
    assert.equal(r.status, 0);
  }
});

/** PATH 를 바꾼 환경. herdr 와 glab 을 찾지 못하게 하여, 시험이 떠 있는 herdr 를 부르지 않게 한다. */
function envWithPath(dir, extra) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH' && k !== 'GITHUB_TOKEN'));
  return { ...env, PATH: dir, ...extra };
}

/** 표의 줄 -> 트랙 · 레포 · 상태 칸. */
const trackCells = (out) => out.split('\n').filter((l) => l.startsWith('-  ')).map((l) => l.split(/ {2,}/)).map((c) => [c[1], c[2], c.at(-1)]);

test('실행: 레포 0개라도 워크트리 없는 트랙이 있으면 표를 보인다', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    mkdirSync(path.join(root, 'personal', 'tracks'), { recursive: true });
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.progress.md'), '## 메타\n\n| 항목 | 값 |\n| - | - |\n| 종류 | 협의 |\n| 기한 | 2026-01-05 |\n');
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.deepEqual(trackCells(r.stdout), [['price', '-', '기한 01-05']]);
    // 머리 줄 다음, 표 앞이다
    assert.match(r.stdout, /^track-board \| .*\n내 차례 1건\n {2}price · 기한 지난 협의 · \d+일 지남\n못 읽음: price \(진행 파일 price\.progress\.md 의 태스크 표\)\n탭 이름 /);
    assert.equal(r.status, 0);
    // 결정 기록만 남아도 「레포 없음」 한 줄로 끝내지 않는다
    unlinkSync(path.join(root, 'personal', 'tracks', 'price.progress.md'));
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), '- Q1 · 2026-01-02 09:00 — 남은 질문인가?\n');
    const left = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.match(left.stdout, /\n내 차례 1건\n {2}price \(트랙 없음\) · 질문 Q1 · \d+일 전: 남은 질문인가\?\n탭 이름 /);
    // 한 번만 실행할 때는 7건으로 줄이지 않는다
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), Array.from({ length: 9 }, (_, i) => `- Q${i + 1} · 2026-01-02 09:00 — 질문 ${i + 1}\n`).join(''));
    const all = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.match(all.stdout, /\n내 차례 9건\n(?: {2}price .*\n){9}탭 이름 /);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('실행: --watch 는 내 차례를 7건까지 보이고 줄을 터미널 폭에 맞춘다', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { personal: { root, repos: [] } } }));
    mkdirSync(path.join(root, 'personal', 'tracks'), { recursive: true });
    writeFileSync(path.join(root, 'personal', 'tracks', 'price.decisions.md'), Array.from({ length: 9 }, (_, i) => `- Q${i + 1} · 2026-01-02 09:00 — 쿠폰 칸을 결제 화면과 장바구니 가운데 어디에 두나?\n`).join(''));
    const columns = path.join(root, 'columns.cjs');
    writeFileSync(columns, 'process.stdout.columns = 50;'); // 파이프에는 폭이 없다
    const child = spawn(process.execPath, ['-r', columns, SCRIPT, '--watch', '60'], { cwd: root, env: envWithPath(root, { SESSION_KIT_CONFIG: file }), windowsHide: true });
    const closed = new Promise((resolve) => child.on('close', resolve));
    let out = '';
    await new Promise((resolve) => {
      child.stdout.setEncoding('utf8').on('data', (d) => { out += d; if (/\n탭 이름 .*\n/.test(out)) resolve(); });
      closed.then(resolve);
    });
    child.kill();
    await closed;
    const lines = out.split('\n').slice(1, 10);
    assert.equal(lines[0], '내 차례 9건');
    for (const line of lines.slice(1, 8)) assert.match(line, /^ {2}price \(트랙 없음\) · 질문 Q\d · .*…$/);
    assert.deepEqual(lines.filter((l) => displayWidth(l) > 50), []);
    assert.equal(lines[8], '  … 외 2건');
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 병합된 트랙을 병합됨으로 보이고, 레포 하나가 실패하면 표 아래 ERROR 줄과 종료코드 1', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const g = (...args) => execFileSync('git', ['-C', path.join(root, 'shop-web'), '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true });
    mkdirSync(path.join(root, 'shop-web'));
    g('init', '-q', '-b', 'develop');
    g('commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    g('checkout', '-q', '-b', 'feat/cart');
    g('commit', '-q', '--allow-empty', '--no-verify', '-m', 'a');
    g('checkout', '-q', 'develop');
    g('merge', '-q', '--ff-only', 'feat/cart');
    g('worktree', 'add', '-q', path.join(root, 'shop-web-cart'), 'feat/cart');
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos: shop().repos } } })); // shop-api 폴더는 없다
    const gitDir = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(gitDir, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.deepEqual(trackCells(r.stdout), [['(root)', 'web', '진행'], ['cart', 'web', '병합됨 · 정리 필요']]);
    assert.match(r.stdout.trimEnd().split('\n').at(-1), /^ERROR: api: git -C .*shop-api /);
    assert.equal(r.stdout.split('\n')[1], '내 차례 없음 (못 읽은 것 있음)');
    assert.equal(r.status, 1);
  } finally {
    await rm(root, CLEAN);
  }
});

test('합쳐서 병합하고 원격 브랜치를 지운 트랙: MR 을 모르면 지워졌다고 알리고, MR 의 sha 가 맞으면 할 일이 없다', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const at = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const web = path.join(root, 'shop-web');
    const cart = path.join(root, 'shop-web-cart');
    const remote = path.join(root, 'remote.git');
    mkdirSync(web);
    at(root, 'init', '-q', '--bare', '-b', 'develop', remote);
    at(web, 'init', '-q', '-b', 'develop');
    at(web, 'commit', '-q', '--allow-empty', '--no-verify', '-m', 'init');
    at(web, 'remote', 'add', 'origin', remote);
    at(web, 'push', '-q', '--no-verify', '-u', 'origin', 'develop');
    at(web, 'worktree', 'add', '-q', '-b', 'feat/cart', cart);
    mkdirSync(path.join(cart, 'docs', 'plans'), { recursive: true });
    writeFileSync(path.join(cart, 'docs', 'plans', 'cart.progress.md'), '## 메타\n\n| 항목 | 값 |\n| - | - |\n| 브랜치 | feat/cart |\n\n## 태스크\n\n| 태스크 | 상태 |\n| - | - |\n| T1 | 완료 |\n');
    at(cart, 'add', '-A');
    at(cart, 'commit', '-q', '--no-verify', '-m', 'a');
    at(cart, 'push', '-q', '--no-verify', '-u', 'origin', 'feat/cart');
    const look = async (mrs) => {
      const data = await collectRows({ name: 'shop', root, repos: [{ name: 'shop-web', side: 'web' }], baseBranch: 'develop' });
      const side = data.rows.find((r) => r.suffix === 'cart').sides.web;
      return { status: judgeStatus(side, side.facts, mrs.web?.[0]), lines: boardTurnLines(boardTurn(data, { mrs, baseBranch: 'develop', today: '2026-01-10' }), { failed: false }) };
    };
    const head = at(cart, 'rev-parse', 'HEAD').trim();
    const merged = { web: [{ ...mrOf(1, 'merged', head), source_branch: 'feat/cart' }] };
    assert.match((await look({})).lines[1], /^ {2}cart · 병합 승인 · /);
    at(web, 'merge', '-q', '--squash', 'feat/cart');
    at(web, 'commit', '-q', '--no-verify', '-m', 'squash');
    at(web, 'push', '-q', '--no-verify', 'origin', 'develop', ':feat/cart');
    at(web, 'fetch', '-q', '--prune');
    assert.deepEqual(await look({}), { status: '진행', lines: ['내 차례 1건', '  cart · 커밋 · 푸시: web(원격 브랜치 지워짐)'] });
    assert.deepEqual(await look(merged), { status: '병합됨', lines: ['내 차례 없음'] });
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 원본 폴더의 상태는 origin/<브랜치> 와 견준다 — 앞선 커밋이 있으면 진행, 뒤처졌으면 푸시됨', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'track-board-'));
  try {
    const repo = path.join(root, 'shop-web');
    const g = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { windowsHide: true });
    mkdirSync(repo);
    g('init', '-q', '-b', 'develop');
    for (const m of ['a', 'b']) g('commit', '-q', '--allow-empty', '--no-verify', '-m', m);
    g('remote', 'add', 'origin', path.join(root, 'none.git'));
    const file = path.join(root, 'config.json');
    writeFileSync(file, JSON.stringify({ workspaces: { shop: { root, repos: [{ name: 'shop-web', side: 'web' }] } } }));
    const gitDir = execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim();
    const state = () => {
      const r = spawnSync(process.execPath, [SCRIPT], { cwd: root, env: envWithPath(gitDir, { SESSION_KIT_CONFIG: file }), encoding: 'utf8', windowsHide: true, timeout: 20000 });
      return trackCells(r.stdout)[0][2];
    };
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD~1');
    assert.equal(state(), '진행');
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD');
    g('reset', '-q', '--hard', 'HEAD~1');
    assert.equal(state(), '푸시됨');
    writeFileSync(path.join(repo, '.git', 'refs', 'remotes', 'origin', 'develop'), `${'1'.repeat(40)}\n`); // 없는 커밋이라 레포의 상태를 읽지 못한다
    assert.equal(state(), '?');
  } finally {
    await rm(root, CLEAN);
  }
});

test('실행: 모르는 작업공간 이름 -> 이름 목록과 종료코드 1', () => {
  const r = runInEmptyWorkspace(['--workspace', 'shop']);
  assert.equal(r.stdout, 'ERROR: unknown workspace "shop". Workspaces: personal\n');
  assert.equal(r.status, 1);
});

test('실행: 정션 경로로 불러도 돈다', (t) => {
  const r = runInEmptyWorkspace([], (root, run) => {
    const link = path.join(root, 'link');
    try {
      symlinkSync(path.dirname(SCRIPT), link, 'junction');
    } catch (e) {
      t.skip(`junction not available: ${e.code}`);
      return null;
    }
    try {
      return run(path.join(link, 'track-board.mjs'));
    } finally {
      unlinkSync(link); // 임시 폴더를 지우기 전에 끊는다. 링크를 따라가 원본을 지우지 않게 한다
    }
  });
  if (!r) return;
  assert.equal(r.stdout, '레포 없음 (작업공간 personal)\n');
  assert.equal(r.status, 0);
});
