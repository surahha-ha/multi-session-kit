#!/usr/bin/env node
// 작업 보드: 트랙의 진행 · 내 차례 · 할 일 · 이슈를 HTML 한 장으로 만든다. 자료는 board-data.mjs, 화면은 board-view.mjs 가 만든다.
// git 과 기록은 읽기만 한다. 쓰는 파일은 보드, 끝난 때와 멈춤을 적는 board-state.json, 잠금 파일 board.lock, 버튼의 기록 board-actions.jsonl, 메인 창을 적는 board-main.json 이고 모두 한 폴더에 있다.
//
// 사용: board.mjs [--workspace <이름>] [--out <파일>] [--watch [초] | --main]
//       board.mjs [--workspace <이름>] --open
//   --watch 없이는 한 번 만든다. --watch 는 되풀이한다(기본 60초). 작업공간마다 하나만 돈다. 이미 돌면 그 파일의 자리만 말하고 끝난다.
//   --watch 는 띄운 프로세스나 띄운 Claude Code 창이 끝나면 스스로 끝난다.
//   --watch 는 버튼이 되는 주소도 띄운다(board-server.mjs). 띄우지 못해도 보드는 만든다. 열쇠는 주소로 연 화면에만 넣는다. 파일에 넣지 않는다.
//   --main 은 부른 Claude Code 창을 메인 창으로 적고 끝난다. 도는 보드가 그 파일을 읽는다. 파일이 없으면 메인 창은 보드를 띄운 창이다. 워크트리 폴더에서는 거절한다.
//   --open 은 herdr 의 「작업 보드」 탭에서 --watch 를 띄운다. 초점은 옮기지 않는다. 이미 돌면 자리와 주소만 말한다. Windows 의 herdr 안에서만 된다.
//   --out 이 없으면 설정 파일 옆 <작업공간>/board.html 이다. 이름이 없으면 지금 폴더로 작업공간을 고른다.
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { collectBoard, mainOf, readAgents, writeWhole } from './board-data.mjs';
import { boardCells, startBoardServer } from './board-server.mjs';
import { renderBoard, staleAfter } from './board-view.mjs';
import { isDirectRun, worktreeOf } from './paths.mjs';
import { loadWorkspace, repoPaths, takeArg, takeWorkspaceArg, tracksDir } from './settings.mjs';
import { boardSettings, noMrs, openTab } from './track-board.mjs';
import { windowLink } from './window-link.mjs';

const DEFAULT_WATCH_SEC = 60;
const OWNER_CHECK_MS = 2000;
const BOARD_TAB = '작업 보드';
const FIRST_PAGE_MS = 30 * 1000;
const DROP_TRIES = 20; // 끝날 때 잠금을 지워 보는 횟수
const DROP_WAIT_MS = 50;

/** CLI 인자 -> { name, out, watchSec, main?, open? }. watchSec 가 null 이면 한 번만 만든다. main 이나 open 이 있으면 보드를 만들지 않는다. */
export function parseBoardArgs(argv) {
  const { name, rest } = takeWorkspaceArg(argv);
  const { value: out, rest: left } = takeArg(rest, '--out', 'file');
  const [flag, sec = String(DEFAULT_WATCH_SEC)] = left;
  if (left.length === 0) return { name, out, watchSec: null };
  if (flag === '--main' && left.length === 1) return { name, out, watchSec: null, main: true };
  if (flag === '--open' && left.length === 1 && out === null) return { name, out, watchSec: null, open: true };
  if (flag === '--watch' && left.length <= 2 && /^[1-9]\d{0,4}$/.test(sec)) return { name, out, watchSec: Number(sec) };
  throw new Error(`usage: board.mjs [--workspace <name>] [--out <file>] [--watch [seconds] | --main | --open] (got: ${left.join(' ')})`);
}

/** 그 프로세스가 살아 있으면 true. */
function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

// ---- 잠금: { pid, intervalSec, url, okAt }. url 은 버튼이 되는 주소이고, 띄우지 못했으면 null, 아직 모르면 없다. okAt 은 마지막으로 성공한 갱신의 때(ISO)이고, 아직 없으면 띄운 때다 ----
// 아래의 held 는 { intervalSec, url } 이다

const lockText = (held, okAt) => JSON.stringify({ pid: process.pid, ...held, okAt });

/**
 * 잠금 -> { pid, live, url }. 파일이 없으면 null, 내용이 깨졌으면 pid 가 null 이다. 읽기가 다른 까닭으로 실패하면 오류를 낸다. 없는 것으로 보면 안 된다.
 * live: 프로세스가 살아 있고, 화면이 「갱신이 멈췄습니다」라고 하기 전이다. 죽은 보드의 번호를 다른 프로그램이 물려받기도 한다.
 */
async function readLock(lock) {
  const text = await readFile(lock, 'utf8').catch((err) => { if (err.code === 'ENOENT') return null; throw err; });
  if (text === null) return null;
  try {
    const { pid, intervalSec, okAt, url } = JSON.parse(text);
    return { pid, url, live: pid !== process.pid && isAlive(pid) && Date.now() - Date.parse(okAt) <= staleAfter(intervalSec) };
  } catch {
    return { pid: null, live: false };
  }
}

/** 잠금 파일을 만든다. 이미 있으면 false. */
const makeLock = (lock, held) => writeFile(lock, lockText(held, new Date().toISOString()), { flag: 'wx' })
  .then(() => true, (err) => { if (err.code === 'EEXIST') return false; throw err; });

/** 죽은 보드의 잠금은 넘겨받는다. 둘이 함께 넘겨받으면 나중 것이 남고, 앞의 것은 다음 갱신 때 keepLock 으로 안다. */
async function takeLock(lock, held) {
  if (await makeLock(lock, held)) return true;
  if ((await readLock(lock))?.live) return false;
  await unlink(lock).catch((err) => { if (err.code !== 'ENOENT') throw err; });
  return makeLock(lock, held);
}

/** 아직 이 보드의 잠금이면 true. 누가 지웠거나 깨뜨렸으면 다시 만든다. okAt 을 주면 새로 적는다. */
async function keepLock(lock, held, okAt = null) {
  const holder = await readLock(lock);
  if (!holder) return await makeLock(lock, held) || keepLock(lock, held, okAt); // 그 사이에 생겼으면, 누구의 것인지 다시 읽는다
  if (holder.pid !== null && holder.pid !== process.pid) return false;
  if (okAt || holder.pid === null) await writeWhole(lock, lockText(held, okAt ?? new Date().toISOString()));
  return true;
}

/** 이 보드의 잠금이면 지운다. 다른 프로그램이 잠깐 잡고 있으면 다시 한다. 끝내 못 지운 것은 다음 보드가 넘겨받는다. */
async function dropLock(lock) {
  for (let i = 0; i < DROP_TRIES; i += 1) {
    try {
      if ((await readLock(lock))?.pid === process.pid) await unlink(lock);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, DROP_WAIT_MS));
    }
  }
}

// ---- 실행 ----

/**
 * 되풀이해 만든다. 띄운 쪽이 끝나거나 잠금을 빼앗기면 돌아온다.
 * 띄운 쪽이 끝나면, 하던 갱신을 기다리지 않는다. 다만 시작한 쓰기는 기다리고, 새 쓰기는 하지 않는다. 지운 잠금을 다시 만들지 않게 한다.
 * make(write): 보드의 파일은 write(act) 로 쓴다. where: 처음에 말할 자리. close(): 하던 버튼의 일을 잠깐 기다린 뒤 주소를 닫는다. 잠금을 놓기 전에 부른다. 이어받는 보드가 같은 번호를 쓰게 한다.
 */
async function watchBoard({ make, where, close, stateFile, lock, held, owners }) {
  const watchSec = held.intervalSec;
  const told = new Set(); // 이미 말한 오류. 갱신마다 같은 말을 되풀이하지 않는다
  let first = true;
  let timer;
  const ended = new Promise((resolve) => {
    timer = setInterval(() => { if (!owners.every(isAlive)) resolve(true); }, OWNER_CHECK_MS);
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => resolve(true)); // SIGHUP 은 터미널의 탭을 닫을 때 온다
  });
  let ending = false;
  let writing = null; // 마지막으로 시작한 쓰기. 갱신은 하나씩 쓴다
  const write = async (act) => {
    if (ending) return false;
    writing = act();
    return writing;
  };
  /** 갱신 한 번 -> 잠금을 빼앗겼으면 false. */
  const update = async () => {
    try {
      if (!await write(() => keepLock(lock, held))) return false;
      const okAt = await make(write);
      return await write(() => keepLock(lock, held, okAt));
    } catch (err) {
      if (!told.has(err.message)) console.log(`ERROR: ${err.message}`);
      told.add(err.message);
      return true;
    }
  };
  for (;;) {
    const started = Date.now();
    const kept = await Promise.race([ended.then(() => null), update()]);
    if (kept === null) break;
    if (!kept) {
      clearInterval(timer);
      await close();
      console.log('다른 보드가 이어받아 끝낸다.');
      return;
    }
    if (first) console.log(where);
    first = false;
    const rest = Math.max(0, watchSec * 1000 - (Date.now() - started));
    if (await Promise.race([ended, new Promise((resolve) => setTimeout(resolve, rest))])) break;
  }
  ending = true;
  clearInterval(timer);
  await close();
  await writing?.catch(() => {});
  await unlink(`${stateFile}.decide.tmp`).catch(() => {}); // 상태 파일은 collectBoard 가 쓴다. 쓰던 중이면 replaceFile 의 임시 파일이 남는다
  await dropLock(lock);
}

/** 이미 도는 보드를 말하는 한 줄. 옛 판의 보드는 잠금에 주소를 적지 않는다. */
const whereIs = (file, url) => `${file}${url === undefined ? '' : url === null ? ' · 버튼 없음' : ` · 버튼이 되는 주소: ${url}`}`;

/** `--open` -> 말할 한 줄. 잠금의 번호를 넘긴다. 이름 없이 도는 다른 작업공간의 보드를 이 작업공간의 멈춘 보드로 보지 않게 한다. */
async function openBoard(workspace, { file, lock }) {
  const { action, tabId } = await openTab(workspace, {
    tab: BOARD_TAB, script: 'board.mjs', pid: (await readLock(lock))?.pid ?? null, focus: false, started: async () => { const holder = await readLock(lock); return holder?.live && holder.url !== undefined; },
  });
  if (action === 'focus') throw new Error(`보드가 herdr 탭 ${tabId} 에 떠 있지만 갱신이 멈췄다. 그 탭을 닫은 뒤 다시 부른다.`);
  const url = (await readLock(lock))?.url;
  for (const end = Date.now() + FIRST_PAGE_MS; url && Date.now() < end;) { // 첫 화면이 되기 전에 주소를 열면 「만드는 중」만 나온다
    if (await fetch(url).then((res) => res.ok, () => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return `보드: ${whereIs(file, url)} · herdr 탭: ${BOARD_TAB}(${tabId})`;
}

async function main() {
  const { name, out, watchSec, main: isMain, open } = parseBoardArgs(process.argv.slice(2));
  let workspace = loadWorkspace(name);
  const tree = isMain ? worktreeOf(process.cwd()) : null; // 작업 세션의 자리다. 메인이 되면, 창이 없는 모든 작업의 답이 그 창으로 간다
  if (tree) throw new Error(`워크트리 폴더(${tree})에서는 메인 창으로 적지 않는다. 이 폴더에서 연 창에서 부른다: ${[workspace.root, ...Object.values(repoPaths(workspace))].join(', ')}`);
  // 폴더를 옮기기 전에 상대 경로를 모두 푼다
  if (process.env.SESSION_KIT_CONFIG) process.env.SESSION_KIT_CONFIG = path.resolve(process.env.SESSION_KIT_CONFIG);
  const file = path.resolve(out ?? path.join(tracksDir(workspace.name), '..', 'board.html'));
  const dir = path.dirname(file);
  await mkdir(dir, { recursive: true });
  process.chdir(dir); // 띄운 워크트리 폴더를 잡고 있으면 그 폴더를 지우지 못한다
  const lock = path.join(dir, 'board.lock');
  const stateFile = path.join(dir, 'board-state.json');
  const logFile = path.join(dir, 'board-actions.jsonl');
  const mainFile = path.join(dir, 'board-main.json');

  if (isMain) {
    const sessionId = process.env.CLAUDE_CODE_SESSION_ID;
    if (!sessionId) throw new Error('CLAUDE_CODE_SESSION_ID 가 없다. Claude Code 창에서 부른다.');
    await writeWhole(mainFile, `${JSON.stringify({ sessionId, at: new Date().toISOString() })}\n`);
    console.log(`이 창을 메인 창으로 적었다: ${mainFile}`);
    return 0;
  }

  const held = { intervalSec: watchSec };
  const taken = watchSec === null ? !(await readLock(lock))?.live : await takeLock(lock, held);
  if (!taken) {
    console.log(`보드가 이미 돌고 있다: ${whereIs(file, (await readLock(lock))?.url)}`);
    return 0;
  }
  if (open) {
    console.log(await openBoard(workspace, { file, lock }));
    return 0;
  }

  /** 메인 창의 세션 번호. --main 으로 적은 파일이 먼저다. 파일이 있는데 읽지 못하면 null 이다. 띄운 창으로 짐작하지 않는다. */
  const mainSession = async () => {
    try {
      return JSON.parse(await readFile(mainFile, 'utf8'))?.sessionId ?? null;
    } catch (err) {
      return err.code === 'ENOENT' ? process.env.CLAUDE_CODE_SESSION_ID ?? null : null;
    }
  };
  const owners = [process.ppid].filter(isAlive);
  let session = null; // 이 보드를 띄운 Claude Code 창의 프로세스. 부모인 셸은 창이 닫혀도 남을 수 있다
  const agents = async () => {
    const list = await readAgents();
    session ??= list.find((a) => a.pid && a.sessionId === process.env.CLAUDE_CODE_SESSION_ID)?.pid ?? null;
    if (session !== null && !owners.includes(session)) owners.push(session);
    return list;
  };
  /** 설정을 다시 읽는다 -> 알림에 넣을 줄들. 읽지 못하면 앞의 설정으로 계속한다. */
  const reload = () => {
    try {
      const next = loadWorkspace(workspace.name); // 폴더를 옮긴 뒤라 이름으로 고른다
      boardSettings(next); // 값이 틀렸으면 오류를 낸다
      workspace = next;
      return [];
    } catch (err) {
      return [`설정을 다시 읽지 못해 앞의 설정으로 계속합니다: ${err.message}`];
    }
  };
  const mr = noMrs();
  const link = windowLink();
  const cells = boardCells({ link, logFile });
  let latest = null; // 가장 새 자료. 버튼으로 바뀌는 칸은 화면을 줄 때마다 cells 로 채운다
  const show = (problem, live) => renderBoard({ ...cells.fill(latest), notices: [...latest.notices, ...(problem ? [problem] : [])] }, live);
  /** 주소로 연 화면. 누른 결과가 바로 보이게 창의 상태와 기록을 다시 읽는다. 파일은 쓰지 않으므로, 하던 갱신과 겹쳐도 된다. */
  const page = async ({ token, problem }) => {
    if (!latest) return null;
    const sessionId = await mainSession();
    latest = { ...latest, main: mainOf(latest, sessionId) }; // 메인 창이 바뀐 것을 갱신 전에 따라간다
    if (!problem) await cells.look(); // herdr 가 답하지 않으면 창의 상태도 읽지 못한다. 화면을 그만큼 더 기다리게 하지 않는다
    return show(problem, { live: token ? { token } : null });
  };
  let server = null;
  let noServer = null; // 주소를 띄우지 못한 까닭
  if (watchSec !== null) {
    try {
      server = await startBoardServer({ port: workspace.boardPort ?? undefined, data: () => latest, page, logFile, link, sentOf: cells.sentOf });
    } catch (err) {
      noServer = err.message;
    }
    held.url = server?.url ?? null;
    await keepLock(lock, held, new Date().toISOString()).catch(() => {}); // 주소를 바로 알린다. 실패하면 갱신이 다시 적는다
  }
  /** 보드를 한 번 만든다 -> 만든 때(ISO). */
  const make = async (write) => {
    const told = watchSec === null ? [] : reload();
    if (noServer) told.push(noServer);
    const [data, problem] = await Promise.all([
      collectBoard(workspace, { mr, agents, stateFile, intervalSec: watchSec, told, look: cells.look }),
      server && link.problem(),
    ]);
    const sessionId = await mainSession();
    latest = { ...data, main: mainOf(data, sessionId) };
    await write(() => writeWhole(file, show(problem, { liveUrl: server && !problem ? server.url : null })));
    return data.generatedAt;
  };
  const live = server ? `버튼이 되는 주소: ${server.url}` : `버튼 없음: ${noServer}`;
  if (watchSec !== null) await watchBoard({ make, where: `보드: ${file} (${watchSec}초마다 갱신) · ${live}`, close: async () => server?.close(), stateFile, lock, held, owners });
  else {
    await make((act) => act());
    console.log(`보드: ${file}`);
  }
  return 0;
}

if (isDirectRun(import.meta.url)) {
  process.stdout.on('error', () => {}); // 띄운 쪽이 먼저 닫히면 쓸 곳이 없다. 그 일로 멈추지 않는다
  main().then((code) => process.exit(code), (err) => {
    console.log(`ERROR: ${err.message}`);
    process.exit(1);
  });
}
