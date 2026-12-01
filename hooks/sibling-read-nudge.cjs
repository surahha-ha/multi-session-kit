#!/usr/bin/env node
/**
 * PreToolUse 훅 — 형제 레포(BE 레포) 소스 읽기 위임 상기. 시험 중(효과 판정 전).
 * 배선 = FE 레포 `.claude/settings.local.json` 한 곳(git 무시 파일). 전역 settings 에는 걸지 않는다 —
 * 다른 프로젝트에서는 이 규칙이 오지시가 된다.
 *
 * 동작: 같은 턴(prompt_id)에서 Agent 호출 전에 형제 레포 소스를 읽는 2건째 호출에 additionalContext 한 줄. 턴당 1회.
 *   - 막지 않는다. permissionDecision 없음, 항상 exit 0.
 *   - stdin 에 agent_id 가 있으면 서브에이전트 문맥이라 아무것도 하지 않는다.
 *   - prompt_id 가 없으면 session_id 로 대신한다(세션 전체가 한 턴). 로그에 fallback 으로 남는다.
 * 왜: 실측에서 메인의 형제 레포 소스 본문 읽기 68회 중 60회가 Grep·Bash 였다. Read 만 세면 대부분을 놓친다.
 *   턴 첫 1건은 세지 않는다 — 작은 지점 확인마다 위임을 띄우면 시작 컨텍스트가 곱해진다.
 * 측정: 발화마다 ~/.claude/logs/sibling-read-nudge.log 에 ASCII 한 줄(시각 · session · 턴 키 종류 · 도구 · 경로 앞부분).
 * 재생: node sibling-read-nudge.cjs --replay [--since ISO] [--cutoff ISO] [--detail] <세션.jsonl>...
 *   세션 기록에는 prompt_id 가 없어 사람 프롬프트 경계로 턴을 나눈다. 판정 함수는 훅과 같다.
 * 형제 레포 이름: env SESSION_KIT_BE_REPO, 아니면 설정 파일(env SESSION_KIT_CONFIG, 기본
 *   ~/.claude/skills/control-session/session-kit.config.json)의 beRepo, 아니면 DEFAULT_BE_REPO.
 * 시험 경로 바꾸기: SIBLING_READ_NUDGE_STATE_DIR · SIBLING_READ_NUDGE_LOG.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const THRESHOLD = 2;
const FILE_TOOLS = new Set(['Read', 'Grep', 'Glob']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const AGENT_TOOLS = new Set(['Agent', 'Task']);
const DEFAULT_BE_REPO = 'myapp-api';

function beRepoName() {
  if (process.env.SESSION_KIT_BE_REPO) return process.env.SESSION_KIT_BE_REPO;
  const file = process.env.SESSION_KIT_CONFIG
    || path.join(os.homedir(), '.claude', 'skills', 'control-session', 'session-kit.config.json');
  try {
    const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (cfg && typeof cfg.beRepo === 'string' && cfg.beRepo) return cfg.beRepo;
  } catch (e) {
    // 설정 파일이 없거나 깨졌으면 기본값을 쓴다. 훅은 도구 호출을 막지 않는다.
  }
  return DEFAULT_BE_REPO;
}

const BE_REPO = beRepoName();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 형제 레포 경로 조각. 앞은 경로·인용·대입 경계여야 한다 — `c--work-<repo>/memory` 는 아니다.
const SIBLING = new RegExp(
  '(^|[/\\s"\'=(<`])(' + escapeRe(BE_REPO) + '(?:-[a-z0-9._]+)*)(\\/[^\\s"\'`;&|)<>]*)?(?=[/\\s"\'`;&|)<>]|$)',
  'gi',
);
// 소스가 아닌 영역. 이 아래만 가리키면 세지 않는다.
const NON_SOURCE = /^\/(docs|build|\.harness|\.claude|\.githooks|plugins|evals|logs)(\/|$)|\.md$/i;
const SOURCE_HINT = /(^|[/\s"'=])src\/|\.(java|xml|ya?ml|properties|sql|ddl|kts)\b|\bgraft\s+ask\b/i;
const READ_VERB = /(^|[\s;&|(`$])(cat|head|tail|less|more|awk|grep|egrep|rg|findstr|get-content|gc|select-string|sls|sed)\s|\bgit\b[^;&|\n]*\b(grep|show)\b|\bgraft\s+ask\b/i;
const NOT_READ = /\bglab\s|\bgit\s+(commit|push|merge|rebase|tag)\b|\bsed\s+(-[a-z]*\s+)*-i/i;
const NOISE_TOKEN = /\S*(appdata\/local\/temp|\bbuild\/|\.claude\/projects)\S*/gi;

const MESSAGE =
  '이 턴에서 위임 전에 형제 레포(' + BE_REPO + ') 소스를 2건째 읽고 있다. ' +
  '통합 세션 규칙은 메인이 파일 본문을 읽어야 하는 순간을 위임 시점으로 본다.';

function norm(s) {
  return String(s || '').split('\\').join('/');
}

/** 텍스트 안의 형제 레포 조각들. [{repo, rest}] — rest 는 레포 뒤 경로('' 이면 레포 뿌리). */
function siblingRefs(text) {
  const out = [];
  const s = norm(text);
  SIBLING.lastIndex = 0;
  let m;
  while ((m = SIBLING.exec(s))) out.push({ repo: m[2], rest: m[3] || '' });
  return out;
}

function isSourceRest(rest) {
  return !NON_SOURCE.test(rest);
}

function fileToolTarget(toolName, input) {
  if (toolName === 'Read') return input.file_path;
  if (toolName === 'Grep') return input.path;
  return input.path || input.pattern; // Glob
}

/** 셸 명령이 형제 레포 소스를 읽는가. */
function shellReadsSibling(command) {
  const cmd = norm(command);
  const refs = siblingRefs(cmd);
  if (refs.length === 0 || !refs.some((r) => isSourceRest(r.rest))) return false;
  if (NOT_READ.test(cmd) || !READ_VERB.test(cmd)) return false;
  const gitGrep = cmd.match(/\bgit\b[^;&|\n]*\bgrep\b([^;&|\n]*)/i);
  if (gitGrep) {
    const spec = gitGrep[1].split(/\s--\s/)[1];
    if (spec === undefined || SOURCE_HINT.test(spec)) return true;
  }
  const rest = cmd.replace(NOISE_TOKEN, ' ').replace(/\S*docs\/\S*/gi, ' ');
  return SOURCE_HINT.test(rest);
}

/** 도구 호출의 종류: 'agent' · 'read'(형제 레포 소스 읽기) · 'other'. */
function classify(toolName, toolInput) {
  const input = toolInput || {};
  if (AGENT_TOOLS.has(toolName)) return 'agent';
  if (FILE_TOOLS.has(toolName)) {
    const refs = siblingRefs(fileToolTarget(toolName, input));
    return refs.length > 0 && isSourceRest(refs[refs.length - 1].rest) ? 'read' : 'other';
  }
  if (SHELL_TOOLS.has(toolName)) return shellReadsSibling(input.command) ? 'read' : 'other';
  return 'other';
}

/** 한 호출을 턴 상태에 반영한다. 알림을 낼 차례면 true. */
function step(state, turnKey, kind) {
  if (state.turn !== turnKey) {
    state.turn = turnKey;
    state.agent = false;
    state.reads = 0;
    state.fired = false;
  }
  if (kind === 'agent') {
    state.agent = true;
    return false;
  }
  if (kind !== 'read' || state.agent) return false;
  state.reads += 1;
  if (state.reads >= THRESHOLD && !state.fired) {
    state.fired = true;
    return true;
  }
  return false;
}

function ascii(s, max) {
  return String(s || '').replace(/[^\x20-\x7e]/g, '?').replace(/\t/g, ' ').slice(0, max);
}

function logLine(now, sessionId, turnKind, toolName, toolInput) {
  const input = toolInput || {};
  const text = SHELL_TOOLS.has(toolName) ? input.command : fileToolTarget(toolName, input);
  const ref = siblingRefs(text).find((r) => isSourceRest(r.rest)) || { repo: '', rest: '' };
  return [now, ascii(sessionId, 64), turnKind, toolName, ascii(ref.repo + ref.rest, 100)].join('\t') + '\n';
}

function stateDir() {
  return process.env.SIBLING_READ_NUDGE_STATE_DIR || path.join(os.tmpdir(), 'claude-sibling-read-nudge');
}

function logPath() {
  return process.env.SIBLING_READ_NUDGE_LOG || path.join(os.homedir(), '.claude', 'logs', 'sibling-read-nudge.log');
}

/** 훅 본체. 낼 stdout 문자열(없으면 '')을 돌려준다. */
function runHook(raw, now) {
  let input;
  try {
    input = JSON.parse(raw);
  } catch (e) {
    return '';
  }
  if (!input || typeof input !== 'object' || 'agent_id' in input) return '';
  const kind = classify(input.tool_name, input.tool_input);
  if (kind === 'other') return '';
  const hasPid = typeof input.prompt_id === 'string' && input.prompt_id !== '';
  const turnKey = hasPid ? input.prompt_id : 'session:' + String(input.session_id || 'default');
  const dir = stateDir();
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, String(input.session_id || 'default').replace(/[^\w-]/g, '_') + '.json');
  let state = {};
  try {
    state = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    state = {};
  }
  const notify = step(state, turnKey, kind);
  fs.writeFileSync(file, JSON.stringify(state));
  if (!notify) return '';
  const lp = logPath();
  fs.mkdirSync(path.dirname(lp), { recursive: true });
  fs.appendFileSync(lp, logLine(now, input.session_id, hasPid ? 'pid' : 'fallback', input.tool_name, input.tool_input));
  const out = JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: MESSAGE } });
  return out.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n';
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    if (content.some((x) => x && x.type === 'tool_result')) return null;
    return content.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n');
  }
  return null;
}

function resultChars(content) {
  if (typeof content === 'string') return content.length;
  if (Array.isArray(content)) return content.reduce((a, x) => a + (x && x.type === 'text' ? String(x.text || '').length : 0), 0);
  return 0;
}

/** 메인 세션 기록 한 개에 같은 판정을 다시 돌린다. 턴 = 사람 프롬프트(알림·압축 이어하기 포함) 경계. */
function replayLines(lines, opts) {
  const o = opts || {};
  const r = { reads: 0, readChars: 0, readsPre: 0, fires: 0, readsAfterFire: 0, fireThenAgent: 0, turns: 0, detail: [] };
  const state = {};
  let turn = 0;
  let firedTurn = -1;
  let agentAfterFire = -1;
  const readIds = new Map();
  const seen = new Set();
  for (const line of lines) {
    if (!line.trim()) continue;
    let e;
    try {
      e = JSON.parse(line);
    } catch (err) {
      continue;
    }
    const m = e.message;
    if (!m || typeof m !== 'object' || e.isSidechain) continue;
    if (e.type === 'user') {
      const t = textOf(m.content);
      if (t !== null && !e.isMeta && t.trim() && !/^\s*<system-reminder>[\s\S]*<\/system-reminder>\s*$/.test(t)) {
        turn += 1;
        r.turns += 1;
      } else if (Array.isArray(m.content)) {
        for (const c of m.content) if (c && c.type === 'tool_result' && readIds.has(c.tool_use_id)) r.readChars += resultChars(c.content);
      }
      continue;
    }
    if (e.type !== 'assistant') continue;
    const ts = e.timestamp || '';
    if (o.since && ts < o.since) continue;
    if (o.cutoff && ts > o.cutoff) continue;
    for (const c of m.content || []) {
      if (!c || c.type !== 'tool_use' || seen.has(c.id)) continue;
      seen.add(c.id);
      const kind = classify(c.name, c.input);
      const wasAgent = state.turn === turn && state.agent;
      const fire = step(state, turn, kind);
      if (kind === 'read') {
        r.reads += 1;
        readIds.set(c.id, true);
        if (!wasAgent) r.readsPre += 1;
        if (firedTurn === turn && !fire && !wasAgent) r.readsAfterFire += 1; // 발화 뒤에도 위임 없이 계속 읽은 수
        if (o.detail) r.detail.push({ ts, tool: c.name, input: ascii(JSON.stringify(c.input), 160) });
      }
      if (fire) {
        r.fires += 1;
        firedTurn = turn;
      }
      if (kind === 'agent' && firedTurn === turn && agentAfterFire !== turn) {
        r.fireThenAgent += 1;
        agentAfterFire = turn;
      }
    }
  }
  if (!o.detail) delete r.detail;
  return r;
}

function replayMain(argv) {
  const opts = {};
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--since') opts.since = argv[++i];
    else if (argv[i] === '--cutoff') opts.cutoff = argv[++i];
    else if (argv[i] === '--detail') opts.detail = true;
    else files.push(argv[i]);
  }
  for (const f of files) {
    const r = replayLines(fs.readFileSync(f, 'utf8').split('\n'), opts);
    process.stdout.write(JSON.stringify(Object.assign({ file: path.basename(f) }, r)) + '\n');
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--replay') {
    replayMain(argv.slice(1));
  } else {
    try {
      let raw = '';
      try {
        raw = fs.readFileSync(0, 'utf8');
      } catch (e) {
        raw = '';
      }
      const out = raw.trim() ? runHook(raw, new Date().toISOString()) : '';
      if (out) process.stdout.write(out);
    } catch (e) {
      process.stderr.write('[sibling-read-nudge] hook did not run: ' + e.message + ' (tool call is not blocked)\n');
    }
    process.exit(0);
  }
}

module.exports = { THRESHOLD, MESSAGE, BE_REPO, siblingRefs, classify, step, runHook, logLine, replayLines, stateDir, logPath };
