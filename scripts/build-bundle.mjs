#!/usr/bin/env node
// Builds SESSION-KIT.md from README.md, INSTALL.md and every kit file, so the single-file edition never drifts.
// Output is deterministic: fixed file order, LF line ends, no timestamps. Run: node scripts/build-bundle.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = 'SESSION-KIT.md';

// [kit path, install target, fence language]
const FILES = [
  ['skills/control-session/SKILL.md', '~/.claude/skills/control-session/SKILL.md', 'markdown'],
  ['skills/control-session/TRACK_OPEN.md', '~/.claude/skills/control-session/TRACK_OPEN.md', 'markdown'],
  ['skills/control-session/TRACK_CLOSE.md', '~/.claude/skills/control-session/TRACK_CLOSE.md', 'markdown'],
  ['skills/control-session/TRACK_BOARD.md', '~/.claude/skills/control-session/TRACK_BOARD.md', 'markdown'],
  ['skills/control-session/DECISIONS.md', '~/.claude/skills/control-session/DECISIONS.md', 'markdown'],
  ['skills/control-session/settings.mjs', '~/.claude/skills/control-session/settings.mjs', 'js'],
  ['skills/control-session/settings.test.mjs', '~/.claude/skills/control-session/settings.test.mjs', 'js'],
  ['skills/control-session/paths.mjs', '~/.claude/skills/control-session/paths.mjs', 'js'],
  ['skills/control-session/track-state.mjs', '~/.claude/skills/control-session/track-state.mjs', 'js'],
  ['skills/control-session/track-state.test.mjs', '~/.claude/skills/control-session/track-state.test.mjs', 'js'],
  ['skills/control-session/my-turn.mjs', '~/.claude/skills/control-session/my-turn.mjs', 'js'],
  ['skills/control-session/my-turn.test.mjs', '~/.claude/skills/control-session/my-turn.test.mjs', 'js'],
  ['skills/control-session/pair-status.mjs', '~/.claude/skills/control-session/pair-status.mjs', 'js'],
  ['skills/control-session/pair-status.test.mjs', '~/.claude/skills/control-session/pair-status.test.mjs', 'js'],
  ['skills/control-session/decide.mjs', '~/.claude/skills/control-session/decide.mjs', 'js'],
  ['skills/control-session/decide.test.mjs', '~/.claude/skills/control-session/decide.test.mjs', 'js'],
  ['skills/control-session/new-decisions.mjs', '~/.claude/skills/control-session/new-decisions.mjs', 'js'],
  ['skills/control-session/new-decisions.test.mjs', '~/.claude/skills/control-session/new-decisions.test.mjs', 'js'],
  ['skills/control-session/session-kit.config.example.json', '~/.claude/skills/control-session/session-kit.config.example.json', 'json'],
  ['skills/control-session/track-board.mjs', '~/.claude/skills/control-session/track-board.mjs', 'js'],
  ['skills/control-session/track-board.test.mjs', '~/.claude/skills/control-session/track-board.test.mjs', 'js'],
  ['skills/control-session/find-cwd.ps1', '~/.claude/skills/control-session/find-cwd.ps1 (선택, Windows 만)', 'powershell'],
  ['skills/work-session/SKILL.md', '~/.claude/skills/work-session/SKILL.md', 'markdown'],
  ['skills/work-session/PLAN_TRACK.md', '~/.claude/skills/work-session/PLAN_TRACK.md', 'markdown'],
  ['skills/work-session/TEST_SESSION.md', '~/.claude/skills/work-session/TEST_SESSION.md', 'markdown'],
  ['skills/work-session/MERGE.md', '~/.claude/skills/work-session/MERGE.md', 'markdown'],
  ['skills/work-session/PROGRESS_TEMPLATE.md', '~/.claude/skills/work-session/PROGRESS_TEMPLATE.md', 'markdown'],
  ['skills/work-session/PLAN_TEMPLATE.md', '~/.claude/skills/work-session/PLAN_TEMPLATE.md', 'markdown'],
  ['commands/pair-status.md', '~/.claude/commands/pair-status.md', 'markdown'],
  ['commands/track-board.md', '~/.claude/commands/track-board.md (선택, herdr 를 쓸 때)', 'markdown'],
  ['snippets/CLAUDE.local.track-proposal.md', '원본 폴더마다 CLAUDE.local.md 에 붙인다(설치 5단계)', 'markdown'],
  ['snippets/handoff-worktree-branch.md', '이어받기 명령에 넣는다(설치 6단계, 선택)', 'markdown'],
];

const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');

/** Body without its first `# ` title line, so the bundle keeps one title. */
function withoutTitle(text) {
  return text.replace(/^# [^\n]*\n+/, '');
}

/** Raise markdown headings one level (`#` -> `##`) so a section nests under the bundle's own heading. */
function nestHeadings(text) {
  let inFence = false;
  return text.split('\n').map((line) => {
    if (/^(```|~~~)/.test(line)) inFence = !inFence;
    return !inFence && /^#{1,5} /.test(line) ? '#' + line : line;
  }).join('\n');
}

/** Backtick fence longer than any backtick run inside the content (at least 3). */
function fenceFor(content) {
  const runs = content.match(/`+/g) || [];
  const longest = runs.reduce((m, r) => Math.max(m, r.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

const parts = [
  '# SESSION-KIT — 관제 창 · 작업 세션 · 기획 세션 · 시험 세션 구조 (단일 파일판)',
  '',
  '> 이 파일은 `scripts/build-bundle.mjs` 가 만든다. 직접 고치지 않는다. 원본은 저장소의 각 파일이다.',
  '> Claude 에게: 사용자가 「이 문서대로 환경 구성해 줘」라고 하면, 아래 「설치 절차」를 1단계부터 따른다. 파일 원본은 「파일 본문」 절의 코드 블록이다.',
  '',
  '## 소개',
  '',
  nestHeadings(withoutTitle(read('README.md'))).trimEnd(),
  '',
  '## 설치 절차',
  '',
  nestHeadings(withoutTitle(read('INSTALL.md'))).trimEnd(),
  '',
  '## 파일 본문',
  '',
  '각 블록의 내용을 그대로 「설치 자리」에 쓴다. 블록의 첫 줄과 끝 줄(울타리)은 넣지 않는다.',
];

for (const [rel, target, lang] of FILES) {
  const body = read(rel);
  const fence = fenceFor(body);
  parts.push('', `### \`${rel}\``, '', `설치 자리: ${target}`, '', fence + lang, body.replace(/\n$/, ''), fence);
}

writeFileSync(path.join(ROOT, OUT), parts.join('\n') + '\n', 'utf8');
console.log(`wrote ${OUT}: ${FILES.length} files`);
