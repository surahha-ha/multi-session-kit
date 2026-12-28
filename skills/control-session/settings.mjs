// 설정 읽기와 작업공간 고르기. pair-status.mjs 와 track-board.mjs 가 함께 쓴다.
//
// 자리: ~/.claude/session-kit/config.json. 환경 변수 SESSION_KIT_CONFIG 로 바꾼다(시험용).
// 스킬 폴더에 두지 않는다. 플러그인을 갱신하면 그 폴더가 바뀌어 설정이 사라진다.
//
// { "workspaces": { "<이름>": {
//     "root": "<레포들이 있는 절대 경로>",
//     "repos": [{ "name": "<폴더 이름>", "side": "<짧은 쪽 이름>" }],   레포가 없으면 []
//     "baseBranch": "develop", "gitlab": {...}, "github": {...}         선택. track-board.mjs 가 읽는다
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

export function settingsPath(env = process.env) {
  return env.SESSION_KIT_CONFIG || path.join(os.homedir(), '.claude', 'session-kit', 'config.json');
}

function checkWorkspace(name, ws) {
  const bad = (why) => new Error(`workspace "${name}": ${why}`);
  if (!ws || typeof ws.root !== 'string' || !path.isAbsolute(ws.root)) throw bad('"root" must be an absolute path');
  if (!Array.isArray(ws.repos)) throw bad('"repos" must be a list ([] when there is no repo)');
  for (const r of ws.repos) {
    if (!r || typeof r.name !== 'string' || !r.name) throw bad('each repo needs a "name"');
    if (typeof r.side !== 'string' || !SIDE.test(r.side)) throw bad(`repo "${r.name}" needs a "side" (letters, digits, - and _)`);
  }
  for (const key of ['name', 'side']) {
    if (new Set(ws.repos.map((r) => r[key])).size !== ws.repos.length) throw bad(`two repos have the same "${key}"`);
  }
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
  for (const [name, ws] of Object.entries(config.workspaces)) {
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

/** CLI 인자에서 `--workspace <이름>` 을 뗀다 -> { name: 이름 | null, rest: 남은 인자 }. */
export function takeWorkspaceArg(argv) {
  const at = argv.indexOf('--workspace');
  if (at < 0) return { name: null, rest: argv };
  const name = argv[at + 1];
  if (!name || name.startsWith('--')) throw new Error('--workspace needs a name');
  return { name, rest: [...argv.slice(0, at), ...argv.slice(at + 2)] };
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
