#!/usr/bin/env node
// UserPromptSubmit 훅: 지금 폴더의 트랙에 이 세션이 못 본 결정 기록이 있으면 그것만 출력한다. 출력은 대화에 들어간다.
// 어떤 오류가 나도 종료코드 0 이다. 2 는 사용자의 입력을 막는다. 까닭은 표준 오류에 쓴다.
// 입력할 때마다 돈다. 느려지지 않게 git 프로세스를 띄우지 않고 .git 파일을 읽는다.
import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseDecisions, recordLine } from './my-turn.mjs';
import { DECISIONS_END, suffixOf } from './pair-status.mjs';
import { isDirectRun, realOf } from './paths.mjs';
import { readWorkspaces, repoPaths, selectWorkspace, tracksDir } from './settings.mjs';
import { localMinute } from './track-state.mjs';

const MAX_SHOWN = 10;

// ---- 본 기록 ----

/** 세션이 본 번호를 적는 파일. 세션 id 가 파일 이름이므로 경로 기호가 든 값은 거절한다. */
function seenFile(workspaceName, session) {
  if (typeof session !== 'string' || !/^[A-Za-z0-9-]+$/.test(session)) throw new Error(`세션 id 의 꼴이 아니다: ${JSON.stringify(session)}`);
  return path.join(path.dirname(tracksDir(workspaceName)), 'seen', `${session}.jsonl`);
}

/** 이 세션이 그 트랙에서 본 것 -> { ids: 번호의 Set, started: 훅이 돈 적이 있다 }. 읽지 못하면 못 본 것으로 친다. 놓치는 것보다 한 번 더 보이는 것이 낫다. */
function readSeen(file, track) {
  const seen = { ids: new Set(), started: false };
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch { /* 아직 없거나 읽지 못한다 */ }
  for (const line of text.split('\n')) {
    try {
      const entry = JSON.parse(line);
      if (entry.track !== track) continue;
      for (const id of entry.ids) seen.ids.add(id);
      if (entry.how === 'start') seen.started = true;
    } catch { /* 읽지 못하는 줄은 건너뛴다 */ }
  }
  return seen;
}

/** 본 번호를 한 줄 덧붙인다. how: start(이 트랙의 첫 실행) · new(그 뒤에 훅이 전함) · own(이 세션이 적음). */
export function markSeen({ workspaceName, session, track, how, ids }) {
  const file = seenFile(workspaceName, session);
  mkdirSync(path.dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ at: localMinute(new Date()), track, how, ids })}\n`);
}

// ---- 트랙 찾기 ----

/** folder 를 담은 워크트리 -> { dir, origin: 원본 레포 폴더 }. 원본 레포 안이거나 git 밖이면 null. */
function worktreeOf(folder) {
  for (let dir = realOf(folder); ; dir = path.dirname(dir)) {
    const dotGit = path.join(dir, '.git');
    const stat = statSync(dotGit, { throwIfNoEntry: false });
    if (stat) {
      const target = stat.isFile() && /^gitdir: (.+)/.exec(readFileSync(dotGit, 'utf8'))?.[1].trim();
      if (!target) return null;
      const gitDir = path.resolve(dir, target); // <원본>/.git/worktrees/<이름>
      const list = path.dirname(gitDir);
      if (path.basename(list) !== 'worktrees' || path.basename(path.dirname(list)) !== '.git') return null; // 서브모듈
      // git worktree list 는 여기에 적힌 경로를 보인다. 입력의 대소문자가 달라도 decide.mjs 와 같은 이름이 된다
      const listed = path.resolve(gitDir, readFileSync(path.join(gitDir, 'gitdir'), 'utf8').trim());
      return { dir: path.dirname(listed), origin: path.dirname(path.dirname(list)) };
    }
    if (path.dirname(dir) === dir) return null;
  }
}

/** folder 의 트랙 -> { track, workspaceName }, 트랙이 아니면 null. */
function trackAt(folder, workspaces) {
  const worktree = worktreeOf(folder);
  if (!worktree) return null;
  const workspace = selectWorkspace(workspaces, { cwd: worktree.dir });
  const origin = realOf(worktree.origin);
  if (!Object.values(repoPaths(workspace)).some((repo) => path.relative(realOf(repo), origin) === '')) return null;
  const track = suffixOf(worktree.dir, path.basename(origin));
  return track === '' ? null : { track, workspaceName: workspace.name };
}

/** folders 를 차례로 보고 처음 찾은 트랙, 없으면 null. 한 폴더의 오류가 다음 폴더를 막지 않는다. */
function findTrack(folders, workspaces) {
  let failed = null;
  for (const folder of folders.filter(Boolean)) {
    try {
      const found = trackAt(folder, workspaces);
      if (found) return found;
    } catch (err) {
      failed = err;
    }
  }
  if (failed) throw failed;
  return null;
}

// ---- 알리기 ----

/** 트랙의 결정 기록 -> Map, 파일이 없으면 빈 Map. 마지막 줄바꿈 뒤는 다른 프로세스가 쓰는 중인 줄이라 버린다. */
function readLog(file) {
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return parseDecisions(`${text.slice(0, Math.max(0, text.lastIndexOf('\n')))}\n`);
}

/** 못 본 기록 -> 출력할 줄들. 이미 답한 질문과 대체된 결정은 뺀다. 남는 것이 없으면 []. */
function noticeLines(log, unseen, track, file) {
  const live = unseen.filter((r) => !r.answeredBy && !r.replacedBy);
  if (live.length === 0) return [];
  const cut = Math.max(0, live.length - MAX_SHOWN);
  return [
    `결정 기록 · 트랙 ${track} · 이 창이 못 본 기록 ${live.length}개 — ${file.split(path.sep).join('/')}`,
    ...(cut > 0 ? [`앞의 ${cut}개는 줄였다. 위 파일에 있다`] : []),
    ...live.slice(cut).map((r) => recordLine(r) + (r.answers ? ` (${r.answers}: ${log.get(r.answers).text})` : '')),
  ];
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  if (input.agent_id) return; // 서브에이전트는 부모와 세션 id 가 같다. 여기서 본 것으로 적으면 부모 창이 놓친다
  const found = findTrack([process.env.CLAUDE_PROJECT_DIR, input.cwd], readWorkspaces());
  if (!found) return;
  const { track, workspaceName } = found;
  const session = input.session_id;
  const seen = readSeen(seenFile(workspaceName, session), track);
  const file = path.join(tracksDir(workspaceName), track + DECISIONS_END);
  const log = readLog(file);
  const unseen = [...log.values()].filter((r) => !seen.ids.has(r.id));
  if (unseen.length === 0 && seen.started) return;
  const lines = noticeLines(log, unseen, track, file);
  // 출력한 뒤에 적는다. 먼저 적고 출력이 실패하면 그 결정을 놓친다. writeFileSync 는 실패하면 바로 오류를 낸다
  if (lines.length > 0) writeFileSync(1, `${lines.join('\n')}\n`);
  markSeen({ workspaceName, session, track, how: seen.started ? 'new' : 'start', ids: unseen.map((r) => r.id) });
}

if (isDirectRun(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`new-decisions: ${err.message.replace(/\s+/g, ' ')}`);
  }
}
