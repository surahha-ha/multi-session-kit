// 설정 읽기와 작업공간 고르기. 이 폴더의 명령 스크립트가 함께 쓴다.
//
// 자리: ~/.claude/session-kit/config.json. 환경 변수 SESSION_KIT_CONFIG 로 바꾼다(시험용).
// 스킬 폴더에 두지 않는다. 플러그인을 갱신하면 그 폴더가 바뀌어 설정이 사라진다.
//
// { "workspaces": { "<이름>": {
//     "root": "<레포들이 있는 절대 경로>",
//     "repos": [{ "name": "<폴더 이름>", "side": "<짧은 쪽 이름>" }],   레포가 없으면 []
//     "baseBranch": "develop",                                          선택. 없으면 develop
//     "deployBranches": ["stage"],                                      선택. 포함 여부를 볼 배포 브랜치
//     "streams": [{ "id": "orders", "title": "주문" }],                 선택. 가닥. 적은 순서가 우선순위다
//     "boardPort": 47610,                                             선택. 작업 보드의 주소. board.mjs 가 읽는다
//     "gitlab": {...}, "github": {...}                                  선택. track-board.mjs 가 읽는다
// } } }
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isInside, realOf } from './paths.mjs';

const SHAPE = '{ "workspaces": { "myapp": { "root": "<absolute folder>", "repos": ['
  + '{ "name": "myapp-web", "side": "web" }, { "name": "myapp-api", "side": "api" }] } } }';
const OLD_KEYS = ['workspace', 'feRepo', 'beRepo'];

// 쪽 이름은 플래그 꼬리(DIRTY:web+api)와 객체 키로 쓴다. 글자로 시작해야 키 순서가 설정 순서로 남는다.
const SIDE = /^[A-Za-z][A-Za-z0-9_-]*$/;

// 작업공간 이름은 폴더 이름으로 쓴다(tracksDir). 경로 기호, 점으로 시작하거나 끝나는 이름, Windows 장치 이름(con, nul 등)을 막는다.
const WORKSPACE_NAME = /^[\p{L}\p{N}_](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}_-])?$/u;
const RESERVED_NAME = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;

// 가닥 id 는 「메타」 표 칸에 적는다. 괄호와 백틱은 읽을 때 떼므로, id 에 있으면 찾지 못한다.
const STREAM_ID = /^[^\s`|()]+$/;

const DEFAULT_BASE_BRANCH = 'develop';

export function settingsPath(env = process.env) {
  return env.SESSION_KIT_CONFIG || path.join(os.homedir(), '.claude', 'session-kit', 'config.json');
}

/** 레포에 없는 트랙 파일(결정 기록, 워크트리가 없는 트랙의 진행 파일)의 폴더. 설정 파일 옆이라 시험이 진짜 홈을 건드리지 않는다. */
export function tracksDir(workspaceName, env = process.env) {
  return path.join(path.dirname(settingsPath(env)), workspaceName, 'tracks');
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const absent = (v) => v === undefined || v === null;

/** 트랙을 병합하는 기본 브랜치. */
export const baseBranchOf = ({ baseBranch }) => (isText(baseBranch) ? baseBranch : DEFAULT_BASE_BRANCH);

function checkWorkspace(name, ws) {
  const bad = (why) => new Error(`workspace "${name}": ${why}`);
  if (!WORKSPACE_NAME.test(name) || RESERVED_NAME.test(name)) throw bad('the name is used as a folder name: use letters, digits, blanks, . _ and -');
  if (!ws || typeof ws.root !== 'string' || !path.isAbsolute(ws.root)) throw bad('"root" must be an absolute path');
  if (!Array.isArray(ws.repos)) throw bad('"repos" must be a list ([] when there is no repo)');
  for (const r of ws.repos) {
    if (!r || typeof r.name !== 'string' || !r.name) throw bad('each repo needs a "name"');
    if (typeof r.side !== 'string' || !SIDE.test(r.side)) throw bad(`repo "${r.name}" needs a "side" (letters, digits, - and _)`);
  }
  for (const key of ['name', 'side']) {
    if (new Set(ws.repos.map((r) => r[key])).size !== ws.repos.length) throw bad(`two repos have the same "${key}"`);
  }
  if (!absent(ws.deployBranches) && !(Array.isArray(ws.deployBranches) && ws.deployBranches.every(isText))) {
    throw bad('"deployBranches" must be a list of branch names');
  }
  if (!absent(ws.boardPort) && !(Number.isInteger(ws.boardPort) && ws.boardPort >= 1024 && ws.boardPort <= 65526)) { // 쓰는 중이면 다음 번호를 9번까지 본다
    throw bad('"boardPort" must be a whole number from 1024 to 65526');
  }
  if (absent(ws.streams)) return;
  if (!Array.isArray(ws.streams)) throw bad('"streams" must be a list');
  for (const s of ws.streams) {
    if (!s || typeof s.id !== 'string' || !STREAM_ID.test(s.id)) throw bad('each stream needs an "id" without blanks, backticks, | or parentheses');
    if (!isText(s.title)) throw bad(`stream "${s.id}" needs a "title"`);
  }
  if (new Set(ws.streams.map((s) => s.id)).size !== ws.streams.length) throw bad('two streams have the same "id"');
}

/** 설정 파일 -> { <이름>: 작업공간 }. 파일이 없거나 꼴이 다르면 새 꼴을 안내하는 오류를 낸다. */
export function readWorkspaces(env = process.env) {
  const file = settingsPath(env);
  const bad = (why) => new Error(`settings file ${file}: ${why}`);
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); // PowerShell 5.1 이 BOM 을 붙인다
  } catch (err) {
    throw bad(err.code === 'ENOENT' ? `not found. Shape: ${SHAPE}` : err.message);
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (isObject(config) && OLD_KEYS.some((k) => k in config)) {
    throw bad(`the old shape (${OLD_KEYS.join(' / ')}) is not supported. New shape: ${SHAPE}`);
  }
  if (!isObject(config) || !isObject(config.workspaces)) throw bad(`needs "workspaces". Shape: ${SHAPE}`);
  const folders = new Set();
  for (const [name, ws] of Object.entries(config.workspaces)) {
    // Windows 폴더 이름은 대소문자를 가리지 않는다. 두 작업공간의 트랙 파일이 한 폴더에 섞인다.
    if (folders.has(name.toLowerCase())) throw bad(`workspace "${name}": another name differs only in letter case`);
    folders.add(name.toLowerCase());
    try {
      checkWorkspace(name, ws);
    } catch (err) {
      throw bad(err.message);
    }
  }
  return config.workspaces;
}

/**
 * 이름으로, 이름이 없으면 cwd 를 담은 root 로 고른다 -> { name, ...작업공간 }.
 * root 가 겹치면 가장 안쪽을 고른다. 같은 root 가 둘이면 고르지 않는다.
 */
export function selectWorkspace(workspaces, { name = null, cwd }) {
  const names = Object.keys(workspaces);
  const list = names.join(', ') || '(none)';
  if (name !== null) {
    if (!names.includes(name)) throw new Error(`unknown workspace "${name}". Workspaces: ${list}`);
    return { name, ...workspaces[name] };
  }
  const depth = (n) => realOf(workspaces[n].root).length;
  const holding = names.filter((n) => isInside(cwd, workspaces[n].root));
  const deepest = Math.max(...holding.map(depth));
  const hits = holding.filter((n) => depth(n) === deepest);
  if (hits.length !== 1) {
    const why = hits.length ? `${hits.join(' and ')} have the same root` : `no workspace root holds ${cwd}`;
    throw new Error(`${why}. Use --workspace <name>. Workspaces: ${list}`);
  }
  return { name: hits[0], ...workspaces[hits[0]] };
}

/** CLI 인자에서 `<flag> <값>` 을 뗀다 -> { value: 값 | null, rest: 남은 인자 }. */
export function takeArg(argv, flag, what = 'value') {
  const at = argv.indexOf(flag);
  if (at < 0) return { value: null, rest: argv };
  const value = argv[at + 1];
  if (!value || value.startsWith('--')) throw new Error(`${flag} needs a ${what}`);
  return { value, rest: [...argv.slice(0, at), ...argv.slice(at + 2)] };
}

/** CLI 인자에서 `--workspace <이름>` 을 뗀다 -> { name: 이름 | null, rest: 남은 인자 }. */
export function takeWorkspaceArg(argv) {
  const { value, rest } = takeArg(argv, '--workspace', 'name');
  return { name: value, rest };
}

/** 이 실행의 작업공간. */
export function loadWorkspace(name) {
  return selectWorkspace(readWorkspaces(), { name, cwd: process.cwd() });
}

/** 쪽 이름 -> 원본 레포 폴더. 순서는 설정 순서다. */
export function repoPaths(workspace) {
  return Object.fromEntries(workspace.repos.map((r) => [r.side, path.join(workspace.root, r.name)]));
}

/** 레포가 없는 작업공간의 출력 한 줄. */
export const noRepoLine = (workspace) => `레포 없음 (작업공간 ${workspace.name})`;
