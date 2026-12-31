import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  git, hideCode,
  arrangeTracks, entryKind, factsOf, fetchedText, groupByStream, hasOwnCommits, isPushed, judgeState, leftoverBranches,
  ownProgress, parseMeta, parseReflogs, readRefs, readRepoState, rowTrack, sectionTable, soloStateText, soloTrack, stateLine, trackText, writtenNames,
} from './track-state.mjs';

// 기대값은 docs/design-v2.md 「1. 트랙 종류와 끝 조건」 「4. git 에서 읽는 상태」에서 쓴다.

const HEAD = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const side = (over = {}) => ({ branch: 'feat/x', head: HEAD, modified: 0, untracked: 0, progress: [], ...over });
const DIRTY = { modified: 1 };

// ---- 상태 판정의 순서 ----

test('judgeState: 위에서부터 처음 맞는 상태', () => {
  const none = { created: false, inBase: true, sha: null };
  const merged = { created: true, inBase: true, sha: HEAD };
  const pushed = { created: true, inBase: false, sha: HEAD };
  const cases = [
    ['git 실패', side(), { unknown: true }, '?'],
    ['기본 브랜치를 찾지 못하면 detached 도 ?', side({ branch: null }), { unknown: true }, '?'],
    ['detached', side({ branch: null }), {}, '-'],
    ['reflog 가 없다', side(), { ...merged, created: null }, '?'],
    ['만든 커밋도 미커밋 변경도 없다', side(), none, '시작 전'],
    ['만든 커밋은 없고 미커밋 변경이 있다', side(DIRTY), none, '진행'],
    ['기본 브랜치에 없는 커밋이 있으면 누가 만들었든 진행', side(), { ...none, inBase: false }, '진행'],
    ['만든 커밋을 모르는데 미커밋 변경이 있다', side(DIRTY), { ...merged, created: null }, '?'],
    ['만든 커밋이 있고 끝이 기본 브랜치에 있다', side(), merged, '병합됨'],
    ['병합 뒤 미커밋 변경', side(DIRTY), merged, '병합됨'],
    ['원격 작업 브랜치가 로컬과 같다', side(), pushed, '푸시됨'],
    ['만든 커밋을 몰라도 푸시됨', side(), { ...pushed, created: null }, '푸시됨'],
    ['같지만 미커밋 변경이 있다', side({ untracked: 1 }), pushed, '진행'],
    ['원격 작업 브랜치가 로컬과 다르다', side(), { ...pushed, sha: OTHER }, '진행'],
    ['원격 작업 브랜치가 없다', side(), { ...pushed, sha: null }, '진행'],
  ];
  for (const [name, s, facts, want] of cases) assert.equal(judgeState(s, facts), want, name);
});

test('isPushed: 원격 작업 브랜치가 있고 로컬 끝과 같다', () => {
  assert.equal(isPushed({ sha: HEAD }, HEAD), true);
  assert.equal(isPushed({ sha: OTHER }, HEAD), false);
  assert.equal(isPushed({ sha: null }, undefined), false);
});

test('stateLine: 병합됨에 말을 덧붙이고, 배포 브랜치마다 포함 여부를 적는다. 시작 전에는 적지 않는다', () => {
  const deploys = { stage: true, production: false, hotfix: null };
  const merged = { created: true, inBase: true, sha: null, deploys };
  assert.equal(stateLine(side(), merged), '병합됨 · 정리 필요 | stage 포함 | production 미포함 | hotfix ?');
  assert.equal(stateLine(side({ untracked: 1 }), merged), '병합됨 · 미커밋 있음 | stage 포함 | production 미포함 | hotfix ?');
  assert.equal(stateLine(side(), { ...merged, created: false }), '시작 전');
  assert.equal(stateLine(side({ branch: null }), {}), '-');
  assert.equal(stateLine(side(), { created: true, inBase: false, sha: HEAD, deploys: {} }), '푸시됨');
});

// ---- 「메타」 표 ----

const metaDoc = (rows, eol = '\n') => ['# x', '', '## 메타', '', '| 항목 | 값 |', '| - | - |', ...rows, '', '## 태스크', '', '| 종류 | 시험 |', ''].join(eol);

test('parseMeta: 정한 행만 읽는다. 다른 행 · 빈 칸 · 다른 절의 표는 읽지 않는다', () => {
  const rows = ['| 목표 | 가닥 정리 |', '| 메모 | 읽지 않는 행 |', '| 종류 | 협의 |', '| 가닥 | orders |', '| `상대` | 결제팀 \\| 운영팀 |', '| 기한 | 2026-01-05 |', '| 산출물 | - |', '| 브랜치 | |'];
  const want = { goal: '가닥 정리', kind: '협의', stream: 'orders', party: '결제팀 | 운영팀', due: '2026-01-05' };
  assert.deepEqual(parseMeta(metaDoc(rows)), want);
  assert.deepEqual(parseMeta(metaDoc(rows, '\r\n')), want);
  assert.deepEqual(parseMeta(metaDoc(['| 산출물 | docs/a.html |', '| 브랜치 | `feat/x` |'])), { output: 'docs/a.html', branch: '`feat/x`' });
  assert.deepEqual(parseMeta(metaDoc(['| 기획 문서 | `docs/plans/cart.md` |'])), { plan: '`docs/plans/cart.md`' });
  assert.deepEqual(parseMeta('# x\n\n| 종류 | 코드 |\n'), {});
});

test('sectionTable: 절의 첫 표만 읽는다. 작은 제목(`###`)은 절 안이고, 다음 큰 제목에서 끝난다', () => {
  const text = ['## 태스크', '', '### 1차', '', '| T | 상태 |', '| - | :-: |', '| 1 | 완료 |', '', '| T | 상태 |', '| 2 | 진행 |', '', '## 막힘', ''].join('\r\n');
  assert.deepEqual(sectionTable(text, '## 태스크'), [['T', '상태'], ['1', '완료']]);
  assert.equal(sectionTable(`## 막힘\n\n${text}`, '## 막힘'), null); // 뒤 절의 표를 읽지 않는다
  assert.equal(sectionTable(text, '## 메타'), null);
});

test('writtenNames: 백틱이나 설명이 붙은 값에서 이름만 뗀다', () => {
  const cases = [
    ['feat/x', ['feat/x']],
    ['feat/x (web · api)', ['feat/x']],
    ['`feat/x` (기준 `origin/develop` @1234567)', ['feat/x']],
    ['web `feat/x`(develop `1234567` 기준) · api `feat/y`(develop 기준) · 둘 다 upstream 없음', ['feat/x', 'feat/y']],
    ['`feat/x`(web · api). develop 에서 갈라졌다(web `1234567`).', ['feat/x']],
    ['없음(detached @1234567)', ['없음']],
    ['`없음(detached @1234567)`', ['없음']],
    ['docs/plans/cart.md (정본은 `docs/prd.md`)', ['docs/plans/cart.md']],
  ];
  for (const [value, want] of cases) assert.deepEqual(writtenNames(value), want, value);
});

const withMeta = (branch, ...metas) => side({ branch, progress: metas.map((meta) => ({ file: 'x.progress.md', counts: null, meta })) });

test('ownProgress: 브랜치가 똑같은 진행 파일만 그 워크트리의 것이다', () => {
  const owns = (value, branch) => ownProgress(withMeta(branch, { branch: value })).length === 1;
  assert.equal(owns('`feat/x` (web · api)', 'feat/x'), true);
  assert.equal(owns('`feat/old`', 'feat/x'), false);
  assert.equal(owns('`feat/x-2`', 'feat/x'), false); // 앞부분만 같다
  assert.equal(owns('`feat/y` (기준 `feat/x`)', 'feat/x'), false); // 설명에 나온 이름이다
  assert.equal(owns(undefined, 'feat/x'), false); // 브랜치 행이 없다
  assert.equal(owns('`feat/x`', null), false);
  assert.equal(owns(undefined, null), false);
});

test('ownProgress: detached 는 적은 sha 가 HEAD 의 앞자리인 파일, sha 가 없는 파일은 하나뿐일 때만', () => {
  const [mine, old, bare] = ['없음(detached @aaaaaaa)', '`없음(detached @1234567)`', '없음'].map((branch) => ({ branch }));
  const picked = (...metas) => ownProgress(withMeta(null, ...metas)).map((p) => p.meta); // HEAD 는 aaaa… 다
  assert.deepEqual(picked(old, mine), [mine]);
  assert.deepEqual(picked(old), []);
  assert.deepEqual(picked(old, bare), [bare]);
  assert.deepEqual(picked(bare, { ...bare }), []);
  assert.deepEqual(picked(bare, mine), [mine]);
});

// ---- 종류와 가닥 ----

const rowOf = (suffix, sides) => ({ suffix, sides });

test('rowTrack: 종류가 없으면 폴더 접미사로 정한다 — plan- 기획, test- 시험, 그 밖은 코드', () => {
  const kind = (suffix, meta = {}) => rowTrack(rowOf(suffix, { web: withMeta('feat/x', { branch: 'feat/x', ...meta }), api: null })).kind;
  assert.equal(kind('plan-cart'), '기획');
  assert.equal(kind('test-cart'), '시험');
  assert.equal(kind('cart'), '코드');
  assert.equal(kind('planner'), '코드');
  assert.equal(kind('plan-cart', { kind: '`코드`' }), '코드'); // 적은 값이 접미사보다 앞선다
  assert.equal(kind('cart', { kind: '코두' }), '?'); // 모르는 낱말은 짐작하지 않는다
});

test('rowTrack: 브랜치가 다른 옛 진행 파일의 값을 쓰지 않고, 한쪽 레포에만 있는 진행 파일도 쓴다', () => {
  const old = { branch: '`feat/old`', kind: '기획', stream: 'old', due: '2025-01-01' };
  const mine = { branch: '`feat/x`', kind: '코드', stream: '`orders`(주문)', due: '2026-01-05 (월)' };
  const row = rowOf('x', { web: withMeta('feat/x', old), api: withMeta('feat/x', old, mine), app: null });
  assert.deepEqual(rowTrack(row), { kind: '코드', stream: 'orders', party: null, due: '2026-01-05', output: null });
  assert.equal(rowTrack(rowOf('x', { web: withMeta('feat/x', old) })).stream, null);
});

test('rowTrack: 맞는 파일이 여럿이고 값이 다르면 그 값만 ?, 가닥이 ? 면 「가닥 없음」에 묶는다', () => {
  const a = { branch: 'feat/x', kind: '코드', stream: 'pay', due: '2026-01-05', party: '결제팀' };
  const b = { branch: 'feat/x', kind: '`코드`', stream: 'orders', due: '2026-01-06', output: 'a.html' };
  const want = { kind: '코드', stream: '?', party: '결제팀', due: '?', output: 'a.html' };
  const together = rowTrack(rowOf('x', { web: withMeta('feat/x', a, b) }));
  assert.deepEqual(together, want);
  assert.deepEqual(rowTrack(rowOf('x', { web: withMeta('feat/x', a), api: withMeta('feat/x', b) })), want); // 쪽이 달라도 같다
  assert.equal(rowTrack(rowOf('x', { web: withMeta('feat/x', a, { ...b, kind: '기획' }) })).kind, '?');
  assert.deepEqual(groupByStream([{ track: together }], STREAMS).map((g) => g.title), ['가닥 없음']);
  assert.equal(trackText(together, STREAMS), '코드 · ? | 상대 결제팀 | 기한 ? | 산출물 a.html');
});

test('soloTrack: 폴더 접미사가 없으므로 종류를 적지 않으면 ?, 날짜가 아닌 기한도 ?', () => {
  assert.equal(soloTrack({}).kind, '?');
  assert.equal(soloTrack({ kind: '단발' }).kind, '단발');
  for (const due of ['다음 주', '2026-1-5', '2026-13-40', '2026-02-30']) assert.equal(soloTrack({ due }).due, '?', due);
});

const STREAMS = [{ id: 'pay', title: '결제' }, { id: 'orders', title: '주문' }];
const inStream = (name, stream) => ({ name, track: { stream } });

test('groupByStream: 설정 순서로 묶고, 없는 값과 모르는 값은 「가닥 없음」으로 맨 뒤에 둔다', () => {
  const items = [inStream('a', 'orders'), inStream('b', null), inStream('c', 'nowhere'), inStream('d', 'pay'), inStream('e', 'orders')];
  const names = (streams) => groupByStream(items, streams).map((g) => [g.title, g.items.map((i) => i.name).join('')]);
  assert.deepEqual(names(STREAMS), [['결제', 'd'], ['주문', 'ae'], ['가닥 없음', 'bc']]);
  assert.deepEqual(names([STREAMS[1], STREAMS[0]]), [['주문', 'ae'], ['결제', 'd'], ['가닥 없음', 'bc']]);
  assert.deepEqual(names([{ id: 'ship', title: '배송' }, ...STREAMS]).map(([title]) => title), ['결제', '주문', '가닥 없음']); // 빈 가닥은 뺀다
  for (const unset of [undefined, null, []]) assert.deepEqual(names(unset), [[null, 'abcde']]);
});

test('arrangeTracks: 원본 폴더는 묶지 않고, 워크트리 없는 트랙은 묶음 안에서 뒤에 온다', () => {
  const root = { suffix: '', track: { stream: null } };
  const row = { suffix: 'z', track: { stream: 'pay' } };
  const solo = inStream('a', 'pay');
  assert.deepEqual(arrangeTracks([root, row], [solo], STREAMS), { roots: [root], groups: [{ title: '결제', items: [row, solo] }] });
});

test('trackText: 종류 · 가닥 이름, 그리고 적은 행만', () => {
  const track = { kind: '협의', stream: 'orders', party: '결제팀', due: '2026-01-05', output: null };
  assert.equal(trackText(track, STREAMS), '협의 · 주문 | 상대 결제팀 | 기한 2026-01-05');
  assert.equal(trackText(track, undefined), '협의 | 상대 결제팀 | 기한 2026-01-05');
  assert.equal(trackText({ kind: '단발', stream: 'x', party: null, due: null, output: 'a.html' }, STREAMS), '단발 · 가닥 없음 | 산출물 a.html');
});

test('soloStateText: 모두 완료면 끝, 기한이 있으면 기한, 그 밖은 진행', () => {
  const text = (done, total, due) => soloStateText({ counts: { done, total }, track: { due } });
  assert.equal(text(2, 2, '2026-01-05'), '끝');
  assert.equal(text(1, 2, '2026-01-05'), '기한 01-05');
  assert.equal(text(1, 2, '?'), '기한 ?');
  assert.equal(text(1, 2, null), '진행');
  assert.equal(text(0, 0, null), '진행'); // 태스크가 없으면 끝난 것이 아니다
  assert.equal(soloStateText({ counts: null, track: { due: null } }), '진행');
});

// ---- reflog 읽기 ----

test('parseReflogs: 브랜치마다 나눈다. 이름에 @ 가 있어도 된다', () => {
  const logs = parseReflogs(`refs/heads/feat/x@{0}\t${HEAD}\tcommit: a\tb\nrefs/heads/feat/x@{1}\t${OTHER}\tbranch: Created from HEAD\r\nrefs/heads/v@2@{0}\t${OTHER}\t\n`);
  assert.deepEqual([...logs], [
    ['feat/x', [{ oid: HEAD, message: 'commit: a\tb' }, { oid: OTHER, message: 'branch: Created from HEAD' }]],
    ['v@2', [{ oid: OTHER, message: '' }]],
  ]);
});

test('entryKind: 커밋을 만든 항목, 있던 커밋으로 옮긴 항목, 모르는 항목', () => {
  const kind = (message) => entryKind({ oid: HEAD, message });
  for (const m of [
    'commit: a', 'commit: a: Fast-forward', 'commit (amend): a', 'commit (merge): a', 'commit (initial): a', 'cherry-pick: a', 'revert: a', 'am: a',
    "merge feat/y: Merge made by the 'recursive' strategy.", "pull origin develop: Merge made by the 'ort' strategy.",
    `rebase (finish): refs/heads/feat/x onto ${OTHER}`, `pull --rebase origin develop (finish): refs/heads/feat/x onto ${OTHER}`,
  ]) assert.equal(kind(m), 'made', m);
  for (const m of [
    'branch: Created from origin/develop', 'branch: Reset to HEAD', 'reset: moving to HEAD~1', 'merge origin/develop: Fast-forward',
    'pull: Fast-forward', 'cherry-pick: fast-forward',
    `rebase (finish): refs/heads/feat/x onto ${HEAD}`, // 옮길 커밋이 없던 rebase
  ]) assert.equal(kind(m), 'moved', m);
  for (const m of ['', 'rewritten during rebase', 'rebase finished: returning to refs/heads/feat/x', 'clone: from x', 'fetch origin a:b: storing head']) {
    assert.equal(kind(m), null, m);
  }
});

test('hasOwnCommits: 만든 커밋이 남아 있으면 true, 없다고 확인되면 false, 그 밖은 null', () => {
  const log = (...messages) => messages.map((message, i) => ({ oid: String(i), message }));
  const born = 'branch: Created from origin/develop';
  const ask = (entries, over) => hasOwnCommits(entries, { branch: 'feat/x', madeLeft: false, shared: false, ...over });
  assert.equal(ask(log('commit: a', born), { madeLeft: true }), true);
  assert.equal(ask(log(born)), false);
  assert.equal(ask(log('pull: Fast-forward', born)), false);
  assert.equal(ask([]), null); // reflog 가 없다
  assert.equal(ask(log('merge origin/develop: Fast-forward')), null); // 오래된 항목이 지워져 앞을 모른다
  assert.equal(ask(log('reset: moving to origin/develop', 'commit: a', born)), null); // 만든 커밋이 지금 브랜치에 없다
  assert.equal(ask(log('moved by a tool', born)), null);
  // 원격의 같은 브랜치에서 받았다. 다른 PC 에서 만든 커밋일 수 있다
  for (const m of ['merge origin/feat/x: Fast-forward', 'pull -q origin feat/x: Fast-forward', 'reset: moving to origin/feat/x']) {
    assert.equal(ask(log(m, born)), null, m);
  }
  assert.equal(ask(log('branch: Created from refs/remotes/origin/feat/x')), null);
  // 원격에 같은 브랜치가 있고, 어디서 받았는지 적혀 있지 않다
  for (const m of ['pull: Fast-forward', 'pull -q --ff-only: Fast-forward', 'pull origin: Fast-forward', 'merge FETCH_HEAD: Fast-forward', 'reset: moving to @{u}']) {
    assert.equal(ask(log(m, born), { shared: true }), null, m);
  }
  for (const m of ['merge origin/develop: Fast-forward', 'pull -q origin develop: Fast-forward']) assert.equal(ask(log(m, born), { shared: true }), false, m);
  assert.equal(ask(log(born), { shared: true }), false); // 커밋 없이 푸시만 했다
  assert.equal(ask([{ oid: '1', message: 'reset: moving to HEAD' }, { oid: '1', message: born }], { shared: true }), false); // 움직이지 않았다
});

// ---- 진짜 git: 임시 폴더에 원격(bare)과 복제본을 만든다. 네트워크는 쓰지 않는다 ----

const tmp = mkdtempSync(path.join(os.tmpdir(), 'track-state-'));
test('hideCode: 코드 블록의 줄만 같은 길이의 빈칸이 된다', () => {
  const hidden = (...lines) => {
    const text = lines.join('\r\n');
    const out = hideCode(text);
    assert.equal(out.length, text.length);
    assert.equal(out.split('\r\n').length, lines.length);
    return out.split('\r\n').map((l) => l.trim());
  };
  assert.deepEqual(hidden('a', '```js', '## b', '```', 'c'), ['a', '', '', '', 'c']);
  assert.deepEqual(hidden('  ~~~', 'b', '```', '~~~ x', '  ~~~~', 'c'), ['', '', '', '', '', 'c']); // 같은 기호가 같거나 더 길고 뒤에 글이 없어야 닫는다
  assert.deepEqual(hidden('````', '```', 'b', '````', 'c'), ['', '', '', '', 'c']);
  assert.deepEqual(hidden('```한 줄```', 'c'), ['```한 줄```', 'c']);
  assert.deepEqual(hidden('```', 'b'), ['', '']); // 닫지 않으면 끝까지다
});

test.after(() => rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=', ...args],
  { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const TRUNKS = { base: 'develop', deploys: ['stage', 'production', 'hotfix'] };
const readState = async (repo, trunks = TRUNKS) => readRepoState(repo, await readRefs(repo), trunks);

/** 원격 하나와 복제본 하나. 브랜치마다 다른 이력을 만든다 -> 복제본 폴더. */
function makeClone() {
  const remote = path.join(tmp, 'remote.git');
  const repo = path.join(tmp, 'myapp-api');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  const commit = (message) => g('commit', '-q', '--allow-empty', '-m', message);
  const start = (branch, from = 'origin/develop') => g('checkout', '-q', '-b', branch, from);
  /** 브랜치를 원격 develop 에 merge 커밋으로 병합한다. */
  const land = (branch) => {
    g('checkout', '-q', 'develop');
    g('merge', '-q', '--no-ff', '-m', `Merge ${branch}`, branch);
    g('push', '-q', 'origin', 'develop');
  };
  commit('init');
  g('remote', 'add', 'origin', remote);
  g('push', '-q', '-u', 'origin', 'develop');
  g('push', '-q', 'origin', 'develop:production');

  start('feat/followed'); // upstream 이 origin/develop 이다. 아래에서 git pull 로 따라간다
  start('feat/merged'); commit('m1'); land('feat/merged');
  g('push', '-q', 'origin', 'develop:stage');
  start('feat/reopened'); commit('r1'); land('feat/reopened');
  g('checkout', '-q', 'feat/reopened'); commit('r2');
  start('feat/pulled'); commit('p1'); land('feat/pulled'); // 병합 뒤 기본 브랜치를 따라갔다. 끝은 이 브랜치의 커밋이 아니다
  g('checkout', '-q', 'feat/pulled'); g('merge', '-q', '--ff-only', 'origin/develop');
  start('feat/nolog'); commit('n1'); land('feat/nolog');
  start('feat/cut'); commit('c1'); land('feat/cut');
  start('feat/dropped'); commit('d1'); g('reset', '-q', '--hard', 'origin/develop');
  start('feat/pushed'); commit('u1'); g('push', '-q', 'origin', 'feat/pushed');
  start('feat/ahead'); commit('a1'); g('push', '-q', 'origin', 'feat/ahead'); commit('a2');
  start('feat/stacked', 'feat/pushed');
  start('feat/received', 'origin/feat/ahead'); // 다른 브랜치의 커밋을 받아 그 이름으로 푸시한다
  g('push', '-q', 'origin', 'feat/received');
  g('checkout', '-q', 'develop'); g('branch', '-q', '-D', 'feat/received'); g('branch', '-q', 'feat/received', 'origin/feat/received');
  g('checkout', '-q', 'feat/followed'); g('pull', '-q');
  start('feat/new');
  g('checkout', '-q', '--detach');
  const log = (branch) => path.join(repo, '.git', 'logs', 'refs', 'heads', branch);
  rmSync(log('feat/nolog'));
  g('update-ref', '-m', 'pull: Fast-forward', 'refs/heads/feat/cut', 'origin/develop');
  writeFileSync(log('feat/cut'), `${readFileSync(log('feat/cut'), 'utf8').trimEnd().split('\n').at(-1)}\n`); // 오래된 항목이 지워진 꼴
  return repo;
}

test('readRepoState: 진짜 브랜치 이력마다 상태와 배포 브랜치 포함', async (t) => {
  const repo = makeClone();
  const state = await readState(repo);
  const line = (branch, over = {}) => stateLine(side({ branch, head: state.heads.get(branch)?.oid, ...over }), factsOf(state, branch));
  const cases = [
    ['막 만든 브랜치', 'feat/new', '시작 전'],
    ['git pull 로 기본 브랜치만 따라간 브랜치', 'feat/followed', '시작 전'],
    ['커밋을 만들었다가 버린 브랜치', 'feat/dropped', '? | stage 미포함 | production 미포함 | hotfix ?'],
    ['다른 작업 브랜치 위에 새로 만들었다', 'feat/stacked', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['merge 커밋으로 병합했다', 'feat/merged', '병합됨 · 정리 필요 | stage 포함 | production 미포함 | hotfix ?'],
    ['병합한 뒤 기본 브랜치를 따라갔다', 'feat/pulled', '병합됨 · 정리 필요 | stage 미포함 | production 미포함 | hotfix ?'],
    ['병합한 뒤 새 커밋을 더했다', 'feat/reopened', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['푸시했다', 'feat/pushed', '푸시됨 | stage 미포함 | production 미포함 | hotfix ?'],
    ['푸시한 뒤 커밋을 더했다', 'feat/ahead', '진행 | stage 미포함 | production 미포함 | hotfix ?'],
    ['원격에서 받았고 여기서 만든 커밋이 없다', 'feat/received', '푸시됨 | stage 미포함 | production 미포함 | hotfix ?'],
    ['reflog 가 없다', 'feat/nolog', '? | stage 미포함 | production 미포함 | hotfix ?'],
    ['reflog 의 앞이 지워졌다', 'feat/cut', '? | stage 미포함 | production 미포함 | hotfix ?'],
  ];
  for (const [name, branch, want] of cases) await t.test(`${name} -> ${want.split(' |')[0]}`, () => assert.equal(line(branch), want));
  await t.test('병합 뒤 미커밋 변경', () => {
    assert.equal(line('feat/merged', { modified: 1 }), '병합됨 · 미커밋 있음 | stage 포함 | production 미포함 | hotfix ?');
  });
  await t.test('detached', () => assert.equal(stateLine(side({ branch: null }), factsOf(state, null)), '-'));
  await t.test('남은 브랜치: 병합됐고 워크트리가 없는 것만', () => {
    assert.deepEqual(leftoverBranches(state, []), ['feat/merged', 'feat/pulled']);
    assert.deepEqual(leftoverBranches(state, [{ branch: 'feat/merged' }, { branch: null }]), ['feat/pulled']);
  });
  await t.test('기본 브랜치가 없으면 detached 도 모두 ?', async () => {
    const lost = await readState(repo, { base: 'main', deploys: [] });
    assert.deepEqual([...lost.heads.keys(), null].map((b) => judgeState(side({ branch: b }), factsOf(lost, b))).filter((s) => s !== '?'), []);
    assert.deepEqual(leftoverBranches(lost, []), []);
  });
  await t.test('fetch 시각: 어느 워크트리에서 했든 마지막 것, 실패해 빈 파일은 세지 않는다', async () => {
    assert.equal(fetchedText({ ...state, fetchedAt: null }), '?');
    gitIn(repo, 'fetch', '-q');
    const wt = path.join(tmp, 'myapp-api-b');
    gitIn(repo, 'worktree', 'add', '-q', '--detach', wt);
    gitIn(wt, 'fetch', '-q');
    const main = path.join(repo, '.git', 'FETCH_HEAD');
    const linked = path.join(repo, '.git', 'worktrees', 'myapp-api-b', 'FETCH_HEAD');
    assert.ok(statSync(linked).size > 0);
    utimesSync(main, new Date(2026, 0, 2, 10, 0), new Date(2026, 0, 2, 10, 0));
    utimesSync(linked, new Date(2026, 0, 3, 9, 5), new Date(2026, 0, 3, 9, 5));
    assert.equal(fetchedText(await readState(repo)), '2026-01-03 09:05');
    writeFileSync(linked, '');
    assert.equal(fetchedText(await readState(repo)), '2026-01-02 10:00');
  });
});

/** 원격 · 원본 복제본 · 다른 PC 의 복제본. reflog 만으로는 누가 만든 커밋인지 알기 어려운 이력을 만든다. */
function makeHardClones() {
  const remote = path.join(tmp, 'hard.git');
  const repo = path.join(tmp, 'hard');
  const other = path.join(tmp, 'hard-other');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  let n = 0;
  // 파일을 바꾼다. rebase 는 빈 커밋을 버린다.
  const commitIn = (dir) => {
    writeFileSync(path.join(dir, `f${++n}`), String(n));
    gitIn(dir, 'add', '-A');
    gitIn(dir, 'commit', '-q', '-m', `c${n}`);
  };
  const commit = () => g('commit', '-q', '--allow-empty', '-m', `e${++n}`);
  const start = (branch, from = 'origin/develop') => g('checkout', '-q', '-b', branch, from);
  /** detached 로 커밋 하나를 만들고 그 sha 를 돌려준다. */
  const loose = () => { g('checkout', '-q', '--detach', 'origin/develop'); commit(); return g('rev-parse', 'HEAD').trim(); };
  /** origin/develop 만 움직인다. 병합하고 fetch 한 꼴이다. */
  const onDevelop = (...args) => {
    g('checkout', '-q', '--detach', 'origin/develop');
    g(...args);
    g('update-ref', 'refs/remotes/origin/develop', 'HEAD');
  };
  const land = (branch) => onDevelop('merge', '-q', '--no-ff', '-m', `Merge ${branch}`, branch);
  commitIn(repo);
  g('remote', 'add', 'origin', remote);
  g('push', '-q', '-u', 'origin', 'develop');

  // 병합되지 않은 커밋이 있다
  commit(); start('feat/oops', 'HEAD'); g('branch', '-q', '-f', 'develop', 'origin/develop');
  g('checkout', '-q', loose()); g('checkout', '-q', '-b', 'feat/loose');
  g('branch', '-q', 'feat/revived', loose());
  g('branch', '-q', 'feat/revived-same', loose()); g('push', '-q', 'origin', 'feat/revived-same');
  g('branch', '-q', 'feat/forced', 'origin/develop'); g('branch', '-q', '-f', 'feat/forced', loose());
  start('feat/rewritten'); commit(); const rewritten = loose(); g('update-ref', '-m', 'rewritten during rebase', 'refs/heads/feat/rewritten', rewritten);
  start('feat/applied'); commitIn(repo);
  start('feat/applied-in'); commitIn(repo);
  start('feat/picked'); commitIn(repo);
  start('feat/part'); commit(); commit(); g('reset', '-q', '--hard', 'HEAD~1');
  start('기능/가격'); commit();
  start('feat/shared'); g('push', '-q', '-u', 'origin', 'feat/shared');
  start('feat/pruned'); g('push', '-q', '-u', 'origin', 'feat/pruned');
  start('feat/told'); g('push', '-q', 'origin', 'feat/told');

  // 다른 PC 가 커밋하고 여기서 받는다
  gitIn(tmp, 'clone', '-q', remote, other);
  for (const branch of ['feat/shared', 'feat/pruned']) {
    gitIn(other, 'checkout', '-q', branch); gitIn(other, 'commit', '-q', '--allow-empty', '-m', 'other'); gitIn(other, 'push', '-q');
    g('checkout', '-q', branch); g('pull', '-q');
  }

  // 원격 develop 이 앞서간 뒤
  onDevelop('cherry-pick', 'feat/picked');
  for (const branch of ['feat/applied', 'feat/applied-in']) g('-c', 'rebase.backend=apply', 'rebase', '-q', 'origin/develop', branch);
  g('rebase', '-q', 'origin/develop', 'feat/picked'); // 이미 들어간 커밋이라 옮길 것이 없다
  for (const branch of ['feat/applied-in', 'feat/part', '기능/가격', 'feat/shared', 'feat/pruned']) land(branch);
  g('push', '-q', 'origin', '--delete', 'feat/pruned');
  g('checkout', '-q', 'feat/told'); g('merge', '-q', '--ff-only', 'origin/develop');
  g('checkout', '-q', 'feat/part'); g('merge', '-q', '--ff-only', 'origin/develop');
  g('branch', '-q', 'feat/unknown', 'origin/develop~1'); g('update-ref', '-m', 'moved by a tool', 'refs/heads/feat/unknown', 'origin/develop');
  g('checkout', '-q', '--detach');
  return { remote, repo };
}

test('readRepoState: 기본 브랜치에 없는 커밋이 있으면 누가 만들었든 푸시됨이나 진행이고, 들어 있으면 확인된 것만 병합됨 · 시작 전', async (t) => {
  const { remote, repo } = makeHardClones();
  const stateIn = async (dir) => {
    const state = await readState(dir, { base: 'develop', deploys: [] });
    return { state, line: (branch) => stateLine(side({ branch, head: state.heads.get(branch)?.oid }), factsOf(state, branch)) };
  };
  const { state, line } = await stateIn(repo);
  const cases = [
    ['로컬 기본 브랜치에 잘못 커밋한 뒤 갈라졌다', 'feat/oops', '진행'],
    ['detached 에서 커밋한 뒤 checkout -b', 'feat/loose', '진행'],
    ['지운 브랜치를 sha 로 되살렸다', 'feat/revived', '진행'],
    ['되살렸고 원격과 같다', 'feat/revived-same', '푸시됨'],
    ['branch -f 로 옮겼다', 'feat/forced', '진행'],
    ['모르는 메시지로 옮겨졌다', 'feat/rewritten', '진행'],
    ['rebase --apply', 'feat/applied', '진행'],
    ['rebase --apply 뒤 병합', 'feat/applied-in', '?'],
    ['서버가 옮겨 병합했고, 로컬 rebase 로 내 커밋이 사라졌다', 'feat/picked', '?'],
    ['만든 커밋 둘 중 하나를 버리고 병합한 뒤 기본 브랜치를 따라갔다', 'feat/part', '병합됨 · 정리 필요'],
    ['한글 이름', '기능/가격', '병합됨 · 정리 필요'],
    ['다른 PC 의 커밋을 git pull 로 받았고 병합했다', 'feat/shared', '?'],
    ['위와 같고 원격 브랜치를 지웠다', 'feat/pruned', '?'],
    ['빈 브랜치를 푸시한 뒤 이름을 적어 기본 브랜치를 따라갔다', 'feat/told', '시작 전'],
    ['모르는 메시지로 옮겨졌고 기본 브랜치에 있다', 'feat/unknown', '?'],
  ];
  for (const [name, branch, want] of cases) await t.test(`${name} -> ${want}`, () => assert.equal(line(branch), want));
  await t.test('git 의 출력 인코딩 설정이 달라도 한글 이름의 reflog 를 읽는다', async () => {
    gitIn(repo, 'config', 'i18n.logOutputEncoding', 'euc-kr');
    assert.equal((await stateIn(repo)).line('기능/가격'), '병합됨 · 정리 필요');
    gitIn(repo, 'config', '--unset', 'i18n.logOutputEncoding');
  });
  await t.test('clone -b 로 받은 브랜치 -> 푸시됨, 병합되면 ?', async () => {
    const cloned = path.join(tmp, 'hard-cloned');
    gitIn(tmp, 'clone', '-q', '-b', 'feat/revived-same', remote, cloned);
    assert.equal((await stateIn(cloned)).line('feat/revived-same'), '푸시됨');
    gitIn(cloned, 'push', '-q', '-f', 'origin', 'feat/revived-same:develop');
    assert.equal((await stateIn(cloned)).line('feat/revived-same'), '?');
  });
  await t.test('남은 브랜치: rebase · bisect 하는 중인 워크트리의 브랜치는 뺀다', async () => {
    const wt = path.join(tmp, 'hard-busy');
    const gitDir = path.join(repo, '.git', 'worktrees', 'hard-busy');
    const names = async () => leftoverBranches((await stateIn(repo)).state, []);
    assert.deepEqual(leftoverBranches(state, []), ['feat/part', '기능/가격']);
    gitIn(repo, 'worktree', 'add', '-q', wt, 'feat/part');
    gitIn(wt, 'bisect', 'start');
    gitIn(wt, 'checkout', '-q', '--detach');
    assert.deepEqual(await names(), ['기능/가격'], 'bisect');
    gitIn(wt, 'bisect', 'reset');
    assert.deepEqual(await names(), ['feat/part', '기능/가격']);
    assert.throws(() => gitIn(wt, 'rebase', '-q', '--force-rebase', '--exec', 'false', 'HEAD~1'));
    assert.deepEqual(await names(), ['기능/가격'], 'rebase');
    gitIn(wt, 'rebase', '--abort');
    mkdirSync(path.join(gitDir, 'rebase-apply')); // rebase --apply 가 멈춘 꼴
    writeFileSync(path.join(gitDir, 'rebase-apply', 'head-name'), 'refs/heads/feat/part\n');
    assert.deepEqual(await names(), ['기능/가격'], 'rebase --apply');
  });
});

test('fetch 시각: origin 의 기본 브랜치를 받은 기록만 센다. 가리지 못하면 ?', async () => {
  const remote = path.join(tmp, 'fetch.git');
  const repo = path.join(tmp, 'fetch');
  gitIn(tmp, 'init', '-q', '--bare', '-b', 'develop', remote);
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  gitIn(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  gitIn(repo, 'remote', 'add', 'origin', remote);
  gitIn(repo, 'push', '-q', 'origin', 'develop', 'develop:feat/a');
  const fetched = async (...args) => {
    gitIn(repo, 'fetch', '-q', ...args);
    utimesSync(path.join(repo, '.git', 'FETCH_HEAD'), new Date(2026, 0, 2, 10, 0), new Date(2026, 0, 2, 10, 0));
    return fetchedText(await readState(repo, { base: 'develop', deploys: [] }));
  };
  assert.equal(await fetched('origin'), '2026-01-02 10:00');
  assert.equal(await fetched('origin', 'feat/a'), '?'); // 다른 브랜치만 받았다
  gitIn(tmp, 'clone', '-q', '--bare', remote, path.join(tmp, 'fetch-fork.git'));
  gitIn(repo, 'remote', 'add', 'fork', path.join(tmp, 'fetch-fork.git'));
  assert.equal(await fetched('fork'), '?'); // 다른 원격의 develop 이다
  assert.equal(await fetched('--all'), '2026-01-02 10:00');
  // git 은 주소의 로그인 정보를 빼고 적는다. 가짜 ssh 가 로컬 원격에 붙여 준다
  gitIn(repo, 'config', 'core.sshCommand', `f() { git upload-pack '${remote.replace(/\\/g, '/')}'; }; f`);
  for (const url of ['git@host.example:team/myapp.git', 'ssh://git@host.example/team/myapp.git/']) {
    gitIn(repo, 'remote', 'set-url', 'origin', url);
    assert.equal(await fetched('origin'), '2026-01-02 10:00', url);
  }
});

test('readRepoState: 원격이 없으면 로컬 기본 · 배포 브랜치로 판정한다', async () => {
  const repo = path.join(tmp, 'local');
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  const g = (...args) => gitIn(repo, ...args);
  g('commit', '-q', '--allow-empty', '-m', 'init');
  g('branch', 'production');
  g('checkout', '-q', '-b', 'feat/a');
  g('commit', '-q', '--allow-empty', '-m', 'a');
  g('checkout', '-q', 'develop');
  g('merge', '-q', '--ff-only', 'feat/a');
  const state = await readState(repo);
  assert.equal(stateLine(side({ branch: 'feat/a' }), factsOf(state, 'feat/a')), '병합됨 · 정리 필요 | stage ? | production 미포함 | hotfix ?');
  assert.deepEqual(leftoverBranches(state, []), ['feat/a']); // 기본 · 배포 브랜치는 들지 않는다
  assert.equal(fetchedText(state), '-');
});

test('readRepoState: 원격은 있는데 origin/<기본 브랜치> 가 없으면 로컬로 대신하지 않고 ?', async () => {
  const repo = path.join(tmp, 'unfetched');
  gitIn(tmp, 'init', '-q', '-b', 'develop', repo);
  gitIn(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  gitIn(repo, 'branch', 'feat/a');
  gitIn(repo, 'remote', 'add', 'origin', path.join(tmp, 'none.git'));
  const state = await readState(repo);
  assert.equal(stateLine(side({ branch: 'feat/a' }), factsOf(state, 'feat/a')), '? | stage ? | production ? | hotfix ?');
  assert.equal(fetchedText(state), '?');
});

test('git: 시간 안에 끝나지 않으면 멈추고 실패한다', async () => {
  await assert.rejects(git(tmp, ['hash-object', '--stdin'], { timeout: 1500 }), /1\.5초 안에 끝나지 않아 멈췄다/); // 표준 입력을 기다리며 매달린다
});

test('factsOf: 읽지 못한 레포와 모르는 브랜치는 ?', () => {
  assert.equal(judgeState(side(), factsOf(null, 'feat/x')), '?');
  assert.equal(judgeState(side(), factsOf({ baseFound: true, branches: new Map() }, 'feat/x')), '?');
  assert.equal(fetchedText(null), '?');
});
