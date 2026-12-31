// 트랙의 종류 · 가닥 · 상태를 정한다. 현황 · 현황 칸 · 결정 기록 스크립트가 함께 쓴다. 규칙은 여기 한 곳에만 둔다.
// 판정은 순수 함수이고, git 은 맨 아래 층에서 읽기만 한다. fetch 하지 않으므로 원격 정보는 마지막 fetch 기준이다.
// 판정하지 못하면 `?` 를 쓴다. 추정한 값을 쓰지 않는다.
import { execFile } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

export const STATE = { unknown: '?', detached: '-', idle: '시작 전', merged: '병합됨', pushed: '푸시됨', doing: '진행' };

const KINDS = ['코드', '기획', '협의', '시험', '단발'];
const NO_STREAM = '가닥 없음';

/** 밖의 명령(git · herdr · claude · glab) 하나를 기다리는 시간. 넘으면 그 명령을 끝내고 실패로 본다. */
export const RUN_TIMEOUT_MS = 20 * 1000;

/** 레포 하나에만 워크트리를 두는 트랙의 폴더 접미사 머리말 -> 종류. */
export const KIND_BY_PREFIX = { 'plan-': '기획', 'test-': '시험' };

// ---- 진행 파일의 표 ----

/** Markdown table row -> trimmed cells. `\|` inside a cell is text, not a column break. */
export function tableCells(line) {
  return line.trim().replace(/\\\|/g, '\u0000').replace(/^\|/, '').replace(/\|$/, '')
    .split('|').map((c) => c.replace(/\u0000/g, '|').trim());
}

/** 코드 블록(``` · ~~~)의 줄을 같은 길이의 빈칸으로 바꾼 글. 글자의 자리는 그대로다. 예시로 적은 제목과 표를 진짜로 읽지 않게 한다. */
export function hideCode(text) {
  let fence = null;
  return text.split('\n').map((line) => {
    const [, mark, rest] = /^\s*(`{3,}|~{3,})(.*)/.exec(line) ?? [];
    const blank = line.replace(/[^\r]/g, ' ');
    if (fence) {
      if (mark && mark.startsWith(fence) && rest.trim() === '') fence = null;
      return blank;
    }
    if (!mark || (mark[0] === '`' && rest.includes('`'))) return line; // 한 줄 안에서 닫은 백틱은 코드 블록이 아니다
    fence = mark;
    return blank;
  }).join('\n');
}

/** `heading` 줄 아래, 다음 큰 제목 앞까지의 줄(앞뒤 공백을 뗀다). 그 제목이 없으면 []. */
export function sectionLines(text, heading) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const start = lines.indexOf(heading);
  if (start < 0) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^#{1,2}\s/.test(l));
  return end < 0 ? rest : rest.slice(0, end);
}

/** 절의 첫 표 -> 줄마다의 칸들. 첫 줄이 머리글이고 구분 줄은 뺀다. 절이나 표가 없으면 null, 구분 줄뿐이면 [] 다. */
export function sectionTable(text, heading) {
  const lines = sectionLines(text, heading);
  const start = lines.findIndex((l) => l.startsWith('|'));
  if (start < 0) return null;
  const rest = lines.slice(start);
  const end = rest.findIndex((l) => !l.startsWith('|'));
  return (end < 0 ? rest : rest.slice(0, end)).map(tableCells).filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
}

const META_ROWS = { 목표: 'goal', 종류: 'kind', 가닥: 'stream', 상대: 'party', 기한: 'due', 산출물: 'output', 브랜치: 'branch', '기획 문서': 'plan' };

/** 괄호로 붙인 설명을 뗀다. 안쪽 괄호부터 떼고, 그 자리에 gap 을 둔다. */
export function withoutNotes(text, gap = ' ') {
  const next = text.replace(/[(（][^()（）]*[)）]/g, gap);
  return next === text ? text : withoutNotes(next, gap);
}

export const plain = (text) => withoutNotes(text).replace(/`/g, '').trim();

/** `## 메타` 아래 첫 표 -> { goal, kind, stream, party, due, output, branch, plan }. 없는 행과 빈 칸(`-`)은 키가 없다. */
export function parseMeta(text) {
  const meta = {};
  for (const [name, value = ''] of sectionTable(text, '## 메타') ?? []) {
    const key = META_ROWS[plain(name)];
    if (key && !(key in meta) && value !== '' && value !== '-') meta[key] = value;
  }
  return meta;
}

/** 「메타」 `브랜치` · `기획 문서` 값 -> 적은 이름들. 괄호 안 설명은 버린다. 백틱이 있으면 백틱 안만 이름이다. */
export function writtenNames(value) {
  const bare = withoutNotes(value);
  const quoted = [...bare.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  return quoted.length > 0 ? quoted : bare.split(/[\s,·]+/).filter(Boolean);
}

/** `없음(detached @<sha>)` 에 적은 sha 들. */
const writtenShas = (value) => [...value.matchAll(/@\s*([0-9a-f]{4,40})\b/gi)].map((m) => m[1].toLowerCase());

/**
 * 그 워크트리의 트랙이 쓰는 진행 파일 항목({ file, meta, ... })들. 워크트리에는 이미 병합한 다른 트랙의 진행 파일도 있다.
 * detached 워크트리(branch 가 null)는 적힌 sha 가 HEAD 와 맞는 파일을 쓴다. sha 를 적지 않은 파일은 하나뿐일 때만 쓴다.
 */
export function ownProgress({ branch, head, progress }) {
  const named = progress.filter(({ meta }) => meta.branch !== undefined && writtenNames(meta.branch).includes(branch ?? '없음'));
  if (branch) return named;
  const same = named.filter(({ meta }) => writtenShas(meta.branch).some((sha) => head.startsWith(sha)));
  const bare = named.filter(({ meta }) => writtenShas(meta.branch).length === 0);
  return same.length === 0 && bare.length === 1 ? bare : same;
}

/** pair-status 행의 트랙이 쓰는 진행 파일 항목들. 모든 쪽을 합친다. */
export const rowProgress = (row) => Object.values(row.sides).filter(Boolean).flatMap(ownProgress);

/** `기한` 값 -> 'YYYY-MM-DD'. 날짜가 아니면 '?'. */
function dueDate(value) {
  const found = /^\d{4}-\d{2}-\d{2}(?!\d)/.exec(plain(value));
  if (!found) return '?';
  const date = new Date(`${found[0]}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(found[0]) ? found[0] : '?';
}

/** 한 트랙의 「메타」들 -> { kind, stream, party, due, output }. 적은 값이 서로 다르면 고르지 않고 `?` 를 쓴다. */
function trackFrom(metas, defaultKind) {
  const only = (key, read = (value) => value) => {
    const values = new Set(metas.filter((m) => m[key] !== undefined).map((m) => read(m[key])));
    return values.size > 1 ? '?' : [...values][0] ?? null;
  };
  return {
    kind: only('kind', (value) => (KINDS.includes(plain(value)) ? plain(value) : '?')) ?? defaultKind,
    stream: only('stream', plain),
    party: only('party'),
    due: only('due', dueDate),
    output: only('output'),
  };
}

/** pair-status 행의 트랙. `종류` 가 없으면 폴더 접미사로 정한다. */
export function rowTrack(row) {
  const metas = rowProgress(row).map((p) => p.meta);
  const prefix = Object.keys(KIND_BY_PREFIX).find((p) => row.suffix.startsWith(p));
  return trackFrom(metas, KIND_BY_PREFIX[prefix] ?? '코드');
}

/** 워크트리가 없는 트랙. 폴더 접미사가 없어 `종류` 를 적지 않으면 정하지 못한다. */
export const soloTrack = (meta) => trackFrom([meta], '?');

/**
 * 항목({ track, ... })을 가닥으로 묶는다 -> [{ title, items }]. 순서는 설정 순서이고 「가닥 없음」이 맨 뒤다. 빈 묶음은 뺀다.
 * 설정에 가닥이 없으면 title 이 null 인 묶음 하나다. 묶음 안의 순서는 바꾸지 않는다.
 */
export function groupByStream(items, streams) {
  if (!streams?.length) return [{ title: null, items }];
  const ids = streams.map((s) => s.id);
  return [
    ...streams.map((s) => ({ title: s.title, items: items.filter((i) => i.track.stream === s.id) })),
    { title: NO_STREAM, items: items.filter((i) => !ids.includes(i.track.stream)) },
  ].filter((g) => g.items.length > 0);
}

/** 보이는 순서 -> { roots: 원본 폴더 행, groups: groupByStream 의 묶음 }. 워크트리가 없는 트랙은 묶음 안에서 뒤에 온다. */
export function arrangeTracks(rows, solos, streams) {
  const tracks = rows.filter((r) => r.suffix !== '');
  return { roots: rows.filter((r) => r.suffix === ''), groups: groupByStream([...tracks, ...solos], streams) };
}

/** `track:` 줄의 값. 예: `협의 · 주문 | 상대 <상대> | 기한 2026-01-05`. */
export function trackText(track, streams) {
  const name = track.stream === '?' ? '?' : streams?.find((s) => s.id === track.stream)?.title ?? NO_STREAM;
  const title = streams?.length ? ` · ${name}` : '';
  const extras = [['상대', track.party], ['기한', track.due], ['산출물', track.output]];
  return [track.kind + title, ...extras.filter(([, v]) => v !== null).map(([name, v]) => `${name} ${v}`)].join(' | ');
}

/** 태스크가 하나 이상이고 모두 완료면 true. counts 는 태스크 표의 건수이고, 읽지 못했으면 null 이다. */
export const isAllDone = (counts) => Boolean(counts) && counts.total > 0 && counts.done === counts.total;

/** 워크트리가 없는 트랙의 상태. git 이 없어 태스크와 기한으로 정한다. */
export function soloStateText({ counts, track }) {
  if (isAllDone(counts)) return '끝';
  return track.due ? `기한 ${track.due.replace(/^\d{4}-/, '')}` : STATE.doing;
}

// ---- 상태 ----

export const isMissing = (side) => side.prunable || side.exists === false;

export const isDirty = (side) => side.modified + side.untracked > 0;

/** 원격에서 지워진 브랜치를 아직 따라가면 true. side 는 `git status` 의 값이다. */
export const isUpstreamGone = (side) => Boolean(side.upstream) && side.ahead === null;

/** 원격 작업 브랜치(facts.sha)가 로컬 브랜치 끝과 같으면 true. */
export const isPushed = (facts, head) => Boolean(facts && facts.sha) && facts.sha === head;

/**
 * 워크트리 한 쪽의 상태. 위에서부터 처음 맞는 것이다.
 * facts = {
 *   unknown  git 이 실패했거나 기본 브랜치가 없다
 *   inBase   브랜치 끝이 기본 브랜치에 들어 있다. 아니면 병합되지 않은 커밋이 있다
 *   created  이 브랜치에서 만든 커밋이 있다. null 은 모른다는 뜻이다. inBase 일 때만 본다
 *   sha      원격 작업 브랜치의 끝, 없으면 null
 *   deploys  { <배포 브랜치>: 들어 있으면 true, 그 브랜치를 찾지 못하면 null }
 * }
 */
export function judgeState(side, facts) {
  if (facts.unknown) return STATE.unknown;
  if (!side.branch) return STATE.detached;
  if (!facts.inBase) return !isDirty(side) && isPushed(facts, side.head) ? STATE.pushed : STATE.doing;
  if (facts.created === null) return STATE.unknown;
  if (facts.created) return STATE.merged;
  return isDirty(side) ? STATE.doing : STATE.idle;
}

/** 상태와 덧붙이는 말. */
export function stateText(state, side) {
  if (state !== STATE.merged) return state;
  return `${state} · ${isDirty(side) ? '미커밋 있음' : '정리 필요'}`;
}

/** `state:` 줄의 값. 예: `병합됨 · 정리 필요 | stage 포함 | production 미포함`. */
export function stateLine(side, facts) {
  const state = judgeState(side, facts);
  const deploys = state === STATE.idle ? [] : Object.entries(facts.deploys ?? {});
  const word = (inside) => (inside === null ? '?' : inside ? '포함' : '미포함');
  return [stateText(state, side), ...deploys.map(([name, inside]) => `${name} ${word(inside)}`)].join(' | ');
}

// ---- 브랜치 reflog: 이 브랜치에서 커밋을 만들었나 ----

/** `git log -g --format=%gD%x09%H%x09%gs` -> Map(브랜치 -> [{ oid, message }]). 새 항목이 앞이다. */
export function parseReflogs(text) {
  const logs = new Map();
  for (const line of text.split(/\r?\n/)) {
    const [selector, oid, ...message] = line.split('\t');
    if (!oid) continue;
    const branch = selector.replace(/@\{.*\}$/, '').replace(/^refs\/heads\//, '');
    if (!logs.has(branch)) logs.set(branch, []);
    logs.get(branch).push({ oid, message: message.join('\t') });
  }
  return logs;
}

/** 항목이 한 일: 'made' 새 커밋을 만들었다, 'moved' 있던 커밋으로 옮겼다, null 모른다. */
export function entryKind({ oid, message }) {
  const onto = /^(?:rebase|pull)\b.*\(finish\): \S+ onto ([0-9a-f]+)/.exec(message);
  if (onto) return oid.startsWith(onto[1]) ? 'moved' : 'made'; // 옮길 커밋이 없던 rebase 는 onto 에서 끝난다
  if (/^branch: (?:Created from|Reset to) |^reset: moving to |^(?:merge|pull)\b.*: Fast-forward$|^cherry-pick: fast-forward$/.test(message)) return 'moved';
  return /^(?:commit|cherry-pick|revert|am)\b|^(?:merge|pull)\b.*: (?:Merge made by |In-index merge)/.test(message) ? 'made' : null;
}

/** 항목이 원격의 같은 브랜치를 가리키면 true. 다른 PC 에서 만든 커밋을 받았을 수 있다. */
function fromOwnRemote({ message }, branch) {
  const words = message.split(/[\s:]+/);
  return words.some((w, i) => w === `origin/${branch}` || w === `refs/remotes/origin/${branch}` || (w === branch && words[i - 1] === 'origin'));
}

// 받은 곳의 이름이 있는 빨리감기. 이름 없는 `git pull` 과 FETCH_HEAD 는 어디서 받았는지 모른다.
const NAMED_SOURCE = /^(?:merge|pull(?: -\S+)* [^\s-]\S*) (?!FETCH_HEAD)[^\s@]+: Fast-forward$/;

/**
 * 끝이 기본 브랜치에 들어 있는 브랜치에서, 여기서 만든 커밋이 있나 -> true | false | null(모른다).
 * madeLeft: 'made' 항목의 커밋이 브랜치에 남아 있다. shared: 원격에 같은 브랜치가 있거나 있었다.
 */
export function hasOwnCommits(entries, { branch, madeLeft, shared }) {
  if (madeLeft) return true;
  const birth = entries[entries.length - 1];
  if (!birth || !birth.message.startsWith('branch: Created from ')) return null; // 오래된 항목은 git 이 지운다
  const moves = entries.filter((e, i) => e !== birth && e.oid !== entries[i + 1].oid);
  const known = [birth, ...moves].every((e) => entryKind(e) === 'moved' && !fromOwnRemote(e, branch))
    && (!shared || moves.every((e) => NAMED_SOURCE.test(e.message)));
  return known ? false : null;
}

// ---- git 읽기 ----

/** git 의 출력. input 은 표준 입력으로 줄 글이다. encoding 이 'buffer' 면 출력을 바이트로 돌려준다. timeout(밀리초) 안에 끝나지 않으면 실패다. */
export function git(cwd, args, { input, encoding = 'utf8', timeout = RUN_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const child = execFile('git', ['-C', cwd, ...args], {
      windowsHide: true,
      encoding,
      timeout,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    }, (err, stdout, stderr) => {
      const why = err && (err.killed ? `${timeout / 1000}초 안에 끝나지 않아 멈췄다` : (String(stderr) || err.message).trim().split(/\r?\n/)[0]);
      if (err) reject(new Error(`git -C ${cwd} ${args.join(' ')}: ${why}`));
      else resolve(stdout);
    });
    if (input === undefined) return;
    child.stdin.on('error', () => {}); // git 이 먼저 끝나면 난다. 실패는 위에서 종료코드로 안다
    child.stdin.end(input);
  });
}

const linesOf = (text) => text.split(/\r?\n/).filter(Boolean);

/**
 * 레포의 브랜치 끝 -> { hasRemote, originUrl, heads: Map(브랜치 -> { oid, date, upstream, at }), origin: Map(브랜치 -> oid) }.
 * upstream 은 원격 브랜치를 지운 뒤에도 남는다. date 는 커밋한 날이고 at 은 커밋한 시각(ISO)이다.
 */
export async function readRefs(repo) {
  const [text, remotes] = await Promise.all([
    git(repo, ['for-each-ref', '--format=%(refname)%09%(objectname)%09%(committerdate:short)%09%(upstream)%09%(committerdate:iso-strict)', 'refs/heads', 'refs/remotes/origin']),
    git(repo, ['remote', '-v']),
  ]);
  const originUrl = /^origin\t(.+?) \(fetch\)/m.exec(remotes)?.[1] ?? null;
  const refs = { hasRemote: remotes.trim() !== '', originUrl, heads: new Map(), origin: new Map() };
  for (const line of linesOf(text)) {
    const [name, oid, date, upstream, at] = line.split('\t');
    if (name.startsWith('refs/heads/')) refs.heads.set(name.slice('refs/heads/'.length), { oid, date, upstream, at });
    else refs.origin.set(name.slice('refs/remotes/origin/'.length), oid);
  }
  return refs;
}

/** 기본 · 배포 브랜치를 읽을 ref. 원격이 있으면 origin 의 것만 본다. 없으면 null. */
function trunkRef(refs, branch) {
  if (refs.hasRemote) return refs.origin.has(branch) ? `refs/remotes/origin/${branch}` : null;
  return refs.heads.has(branch) ? `refs/heads/${branch}` : null;
}

/** 끝이 ref 에 들어 있는 로컬 브랜치 이름. ref 가 null 이면 null. */
async function mergedInto(repo, ref) {
  if (!ref) return null;
  return new Set(linesOf(await git(repo, ['for-each-ref', `--merged=${ref}`, '--format=%(refname)', 'refs/heads']))
    .map((name) => name.slice('refs/heads/'.length)));
}

/** 원본 폴더와 워크트리마다 있는 git 폴더. */
async function readGitDirs(repo) {
  const common = path.resolve(repo, (await git(repo, ['rev-parse', '--git-common-dir'])).trim());
  const linked = await readdir(path.join(common, 'worktrees')).catch(() => []);
  return [common, ...linked.map((name) => path.join(common, 'worktrees', name))];
}

const readOr = (file) => readFile(file, 'utf8').catch(() => '');

/** git 이 FETCH_HEAD 에 적는 꼴의 주소: 로그인 정보, 끝의 `/` 와 `.git` 을 뗀다. */
const fetchedUrl = (url) => url.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/@]*@|^[^/\\:@]+@(?=[^/]+:)/i, '$1').replace(/\/+$/, '').replace(/\.git$/, '');

/** origin 의 기본 브랜치를 마지막으로 받은 시각, 모르면 null. FETCH_HEAD 는 워크트리마다 있고 마지막 fetch 하나만 담는다. */
async function readFetchedAt(gitDirs, originUrl, base) {
  if (!originUrl) return null;
  const want = `branch '${base}' of ${fetchedUrl(originUrl)}`;
  const times = await Promise.all(gitDirs.map(async (dir) => {
    const file = path.join(dir, 'FETCH_HEAD');
    const got = linesOf(await readOr(file)).some((line) => line.split('\t')[2] === want);
    return got ? (await stat(file)).mtimeMs : null;
  }));
  const known = times.filter((ms) => ms !== null);
  return known.length > 0 ? new Date(Math.max(...known)) : null;
}

/** git 폴더 하나에서 rebase · bisect 하는 중인 브랜치 이름, 없으면 undefined. 그 워크트리는 detached 로 보이지만 끝나면 브랜치로 돌아온다. */
async function busyBranchIn(gitDir) {
  const names = ['rebase-merge/head-name', 'rebase-apply/head-name', 'BISECT_START'];
  const texts = await Promise.all(names.map((name) => readOr(path.join(gitDir, name))));
  return texts.map((text) => text.trim().replace(/^refs\/heads\//, '')).find(Boolean);
}

const readBusyBranches = async (gitDirs) => new Set((await Promise.all(gitDirs.map(busyBranchIn))).filter(Boolean));

/** 워크트리 폴더에서 rebase · bisect 하는 중인 브랜치 이름, 없으면 undefined. 원본 폴더는 보지 않는다. */
export async function readBusyBranch(wtPath) {
  const dir = /^gitdir: (.+)$/m.exec(await readOr(path.join(wtPath, '.git')))?.[1]; // 원본 폴더의 .git 은 폴더라 읽지 못한다
  return dir && busyBranchIn(path.resolve(wtPath, dir.trim()));
}

const CONTAINS_LIMIT = 200; // Windows 명령줄 길이 안에 든다

/** oids 가운데 하나라도 브랜치에 들어 있으면 true. 대개 브랜치 끝이 그 커밋이라 git 을 부르지 않는다. */
async function holdsAny(repo, branch, tip, oids) {
  if (oids.length === 0 || oids.includes(tip)) return oids.length > 0;
  const args = oids.slice(0, CONTAINS_LIMIT).flatMap((oid) => ['--contains', oid]);
  return (await git(repo, ['for-each-ref', '--format=%(refname)', ...args, `refs/heads/${branch}`])).trim() !== '';
}

/**
 * 레포의 모든 로컬 브랜치 -> { hasRemote, baseFound, fetchedAt, busy, heads, branches: Map(브랜치 -> judgeState 의 facts) }.
 * 브랜치마다 git 을 부르지 않게 ref 와 reflog 를 한 번에 읽는다.
 */
export async function readRepoState(repo, refs, { base, deploys }) {
  const trunks = [base, ...deploys];
  const [gitDirs, inBase, reflogs, ...inDeploys] = await Promise.all([
    readGitDirs(repo),
    mergedInto(repo, trunkRef(refs, base)),
    // 출력 인코딩을 고정한다. 설정이 다르면 한글 브랜치 이름을 찾지 못한다
    git(repo, ['log', '-g', '--encoding=UTF-8', '--format=%gD%x09%H%x09%gs', ...trunks.map((name) => `--exclude=${name}`), '--branches']).then(parseReflogs),
    ...deploys.map((name) => mergedInto(repo, trunkRef(refs, name))),
  ]);
  const [fetchedAt, busy] = await Promise.all([readFetchedAt(gitDirs, refs.originUrl, base), readBusyBranches(gitDirs)]);
  const ownCommits = async (branch, { oid, upstream }) => {
    const entries = reflogs.get(branch) ?? []; // 기본 · 배포 브랜치는 트랙이 아니라 비어 있고, 상태가 `?` 가 된다
    const madeLeft = await holdsAny(repo, branch, oid, entries.filter((e) => entryKind(e) === 'made').map((e) => e.oid));
    return hasOwnCommits(entries, { branch, madeLeft, shared: refs.origin.has(branch) || upstream === `refs/remotes/origin/${branch}` });
  };
  const branches = await Promise.all([...refs.heads].map(async ([branch, head]) => {
    const merged = inBase !== null && inBase.has(branch);
    return [branch, {
      unknown: inBase === null,
      inBase: merged,
      created: merged ? await ownCommits(branch, head) : null,
      sha: refs.origin.get(branch) ?? null,
      deploys: Object.fromEntries(deploys.map((name, i) => [name, inDeploys[i] && inDeploys[i].has(branch)])),
    }];
  }));
  return { hasRemote: refs.hasRemote, baseFound: inBase !== null, fetchedAt, busy, heads: refs.heads, branches: new Map(branches) };
}

/** 워크트리의 facts. state 가 null 이면 읽지 못한 레포다. */
export function factsOf(state, branch) {
  if (!state) return { unknown: true };
  if (branch) return state.branches.get(branch) ?? { unknown: true };
  return { unknown: !state.baseFound };
}

/** 병합됐고 워크트리가 없는 로컬 브랜치 이름. */
export function leftoverBranches(state, worktrees) {
  const used = new Set([...state.busy, ...worktrees.map((wt) => wt.branch)]);
  return [...state.heads].filter(([branch, { oid }]) => !used.has(branch)
    && judgeState({ branch, head: oid, modified: 0, untracked: 0 }, state.branches.get(branch)) === STATE.merged)
    .map(([branch]) => branch);
}

export const pad2 = (n) => String(n).padStart(2, '0');

/** 현지 날짜 `YYYY-MM-DD`. */
export const localDay = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** 현지 시각 `YYYY-MM-DD HH:mm`. */
export const localMinute = (d) => `${localDay(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/** `fetched:` 줄의 한 레포 값. 원격이 없으면 `-`, 시각을 모르면 `?`. */
export function fetchedText(state) {
  if (state && !state.hasRemote) return '-';
  return state && state.fetchedAt ? localMinute(state.fetchedAt) : '?';
}
