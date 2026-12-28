#!/usr/bin/env node
// 회사 정보가 이 공개 레포에 들어오는 것을 커밋과 푸시 전에 막는다.
//
//   node scripts/leak-check.mjs                    스테이징한 내용 (pre-commit)
//   node scripts/leak-check.mjs --message <파일>   커밋 메시지 (commit-msg)
//   node scripts/leak-check.mjs --push <원격>      그 원격에 아직 없는 커밋 (pre-push. 표준 입력은 git 이 준다)
//   node scripts/leak-check.mjs --all              추적 파일 전체 (인덱스 내용)
//
// 종료코드: 0 통과 · 1 걸림 · 2 검사하지 못함. 1 과 2 는 모두 커밋 · 푸시를 막는다.
// 걸린 값은 출력하지 않는다. 출력이 로그나 대화에 남으면 그것도 유출이다.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isIPv6 } from 'node:net';
import os from 'node:os';
import path from 'node:path';

const LIST_ENV = 'SESSION_KIT_DENYLIST';
const LIST_DEFAULT = '~/.claude/session-kit/denylist.txt';

const IP = 'IP 주소';
const MAIL = '메일 주소';
const HOST = '내부 호스트';
const WORD = '금지 낱말';

// 예시로 쓰라고 정해진 값과 신원이 드러나지 않는 값은 통과시킨다.
const OK_IPV4 = /^(127\.0\.0\.1|0\.0\.0\.0|255\.255\.255\.255|192\.0\.2\.\d+|198\.51\.100\.\d+|203\.0\.113\.\d+)$/;
const OK_IPV6 = /^(::1?|2001:0?db8:.*)$/i;
const OK_MAIL = /^(.+@(.+\.)?(example\.(com|org|net)|example|invalid|test)|.+@users\.noreply\.github\.com|noreply@(github|anthropic)\.com|git@github\.com)$/i;
// 메일과 꼴이 같은 이름: 그림 배율(icon@2x.png) · 판(pkg@1.0.0-beta.rc) · systemd 서비스(getty@tty1.service)
const NOT_MAIL = /@(\d+(\.\d+)?x\.(png|jpe?g|gif|svg|webp|avif)|v?\d+\.\d+\.\d+(-[\w.-]+)?|[\w-]+\.service)$/i;

const RE_IPV4 = /(?<!\d)\d{1,3}(?:\.\d{1,3}){3}(?!\d)/g;
const RE_IPV6 = /(?<![\w:])[0-9a-f:]{3,}(?![\w:])/gi;
// 끝 라벨은 글자만 받는다. `pkg@1.2.3` 같은 판 표기를 거른다.
const RE_MAIL = /[\w.+-]{1,64}@(?:[\w-]+\.)+[a-z]{2,}/gi;
// 앱 전용 주소(chrome:// 등)는 호스트가 아니므로 서버에 붙는 방식만 본다.
const RE_URL = /\b(?:https?|wss?|s?ftp|ssh|git|mqtts?|tcp|mysql|mariadb|postgres(?:ql)?|rediss?|mongodb|amqps?|kafka|ldaps?|smb|sqlserver):\/\/([^\s/'"`)\]}>|,;]+)/gi;
const RE_INTERNAL = /(?<![\w.-])((?:[\w-]+\.)+)(local|internal|corp|lan|intra|intranet|localdomain)(?![\w-]|\.\w)(:\d+)?/gi;
// 클라우드가 사설 IP 로 만드는 이름
const RE_IP_NAME = /\bip-\d{1,3}(?:-\d{1,3}){3}\b/gi;

function hostOfUrl(authority) {
  const host = authority.slice(authority.lastIndexOf('@') + 1).replace(/:.*$/, '');
  return /^[\w-]+(\.[\w-]+)*$/.test(host) ? host : ''; // `<host>` · `${HOST}` 같은 자리 표시는 뺀다
}

function scanLine(line, words) {
  const hits = [];
  const add = (kind, value) => hits.push({ kind, value });

  for (const [v] of line.matchAll(RE_IPV4)) {
    if (v.split('.').every((n) => Number(n) <= 255) && !OK_IPV4.test(v)) add(IP, v);
  }
  for (const [raw] of line.matchAll(RE_IPV6)) {
    const v = raw.replace(/(?<!:):$/, '');
    if (/\d/.test(v) && isIPv6(v) && !OK_IPV6.test(v)) add(IP, v);
  }
  for (const [v] of line.matchAll(RE_MAIL)) {
    if (!OK_MAIL.test(v) && !NOT_MAIL.test(v)) add(MAIL, v);
  }
  for (const [, authority] of line.matchAll(RE_URL)) {
    const host = hostOfUrl(authority);
    if (!host || host.toLowerCase() === 'localhost') continue;
    if (!host.includes('.') || /\.(local|internal)$/i.test(host)) add(HOST, host);
  }
  for (const [v, labels, tld, port] of line.matchAll(RE_INTERNAL)) {
    // `settings.local` · `this.internal` 같은 파일 이름 · 코드를 거른다.
    const vague = /^(local|internal)$/i.test(tld);
    if (!vague || port || /\d/.test(labels) || labels.split('.').length > 2) add(HOST, v);
  }
  for (const [v] of line.matchAll(RE_IP_NAME)) add(HOST, v);

  const lower = line.toLowerCase();
  for (const w of words) if (lower.includes(w)) add(WORD, w);
  return hits;
}

const EOL = /\r\n|\r|\n/;
const toLines = (text) => text.normalize('NFC').split(EOL);

// 한글이 든 CP949 · UTF-16 파일도 줄로 읽는다. 텍스트가 아니면 null.
function readLines(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return toLines(new TextDecoder('utf-16le').decode(buf));
  if (buf[0] === 0xfe && buf[1] === 0xff) return toLines(new TextDecoder('utf-16be').decode(buf));
  if (buf.includes(0)) return null;
  try {
    return toLines(new TextDecoder('utf-8', { fatal: true }).decode(buf));
  } catch {
    // CP949 인지 바이트가 깨진 UTF-8 인지 알 수 없다. 줄마다 두 해석을 \n 으로 이어 모두 검사한다.
    // 바이트에서 줄을 먼저 나눠야 깨진 바이트가 줄 끝을 삼키지 않는다.
    return buf.toString('latin1').split(EOL).map((raw) => {
      if (!/[\x80-\xff]/.test(raw)) return raw;
      const bytes = Buffer.from(raw, 'latin1');
      return ['utf-8', 'euc-kr'].map((e) => new TextDecoder(e).decode(bytes)).join('\n').normalize('NFC');
    });
  }
}

function loadWords() {
  const custom = process.env[LIST_ENV];
  const file = custom || path.join(os.homedir(), LIST_DEFAULT.slice(2));
  let lines = [];
  try {
    lines = readLines(readFileSync(file)) ?? [];
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error(`금지 낱말 목록을 읽지 못했다(${e.code}).`);
  }
  const words = lines.flatMap((l) => l.split('\n'))
    .map((l) => l.replace(/(^|\s)#.*$/, '').trim().toLowerCase())
    .filter((l) => l && !l.includes('\ufffd')); // 잘못 읽은 쪽의 깨진 글자는 낱말이 아니다
  if (!words.length) {
    const where = custom ? `환경 변수 ${LIST_ENV} 가 가리키는 파일` : LIST_DEFAULT;
    throw new Error(`금지 낱말 목록이 없거나 비었다. ${where} 에 회사 · 제품 · 서버 이름을 한 줄에 하나씩 적는다(줄 앞이나 공백 뒤의 # 부터는 주석).`);
  }
  return words;
}

const git = (args, input) => execFileSync('git', args, { input, maxBuffer: Infinity, stdio: ['pipe', 'pipe', 'inherit'] });

// 작업 폴더가 아니라 인덱스에서 읽는다. 커밋에 들어가는 것은 인덱스 내용이다.
function indexEntries(all) {
  // -z: 한글 이름이 \355\225 꼴로 바뀌지 않게 한다. `:/` · diff.relative=false: 하위 폴더에서도 레포 전체를 본다.
  const parts = git(all ? ['ls-files', '-s', '-z', '--full-name', '--', ':/'] : ['-c', 'diff.relative=false', 'diff', '--cached', '--raw', '--no-abbrev', '--no-renames', '--diff-filter=d', '-z'])
    .toString('utf8').split('\0').filter(Boolean);
  const entries = [];
  if (all) {
    for (const p of parts) {
      const tab = p.indexOf('\t');
      const [mode, sha] = p.slice(0, tab).split(' ');
      entries.push({ mode, sha, file: p.slice(tab + 1) });
    }
  } else {
    for (let i = 0; i < parts.length; i += 2) {
      const [, mode, , sha] = parts[i].split(' ');
      entries.push({ mode, sha, file: parts[i + 1] });
    }
  }
  return entries;
}

const isZero = (sha) => /^0+$/.test(sha); // git 은 없는 쪽의 sha 를 0 으로 준다
const SUBMODULE = '160000'; // 서브모듈은 내용이 없다

/** 객체를 준 순서대로 읽는다. 이력이 길어도 메모리에 다 올리지 않게 나눠 읽는다. */
function* readObjects(shas) {
  const list = [...new Set(shas)];
  for (let i = 0; i < list.length; i += 1000) {
    const part = list.slice(i, i + 1000);
    const out = git(['cat-file', '--batch'], `${part.join('\n')}\n`);
    let at = 0;
    for (const sha of part) {
      const eol = out.indexOf(10, at);
      const [, type, size] = out.toString('utf8', at, eol).split(' ');
      if (!size) throw new Error('git 객체를 읽지 못했다.');
      at = eol + 1 + Number(size) + 1;
      yield { sha, type, body: out.subarray(eol + 1, at - 1) };
    }
  }
}

/** 파일 내용을 한 번씩만 검사한다 -> Map(sha -> [{ line, kind, value }]). 바이너리는 null. */
function scanBlobs(entries, words) {
  const found = new Map();
  for (const { sha, body } of readObjects(entries.filter((e) => e.mode !== SUBMODULE).map((e) => e.sha))) {
    const lines = readLines(body);
    found.set(sha, lines && lines.flatMap((line, i) => scanLine(line, words).map((h) => ({ line: i + 1, ...h }))));
  }
  const binary = [...found.values()].filter((hits) => hits === null).length;
  if (binary) console.error(`[유출 검사] 바이너리 ${binary}개는 이름만 봤다. 내용은 직접 확인한다.`);
  return found;
}

/** 파일 하나의 이름과 내용에서 걸린 것 -> [{ place, kind, value }]. */
function fileHits({ file, sha }, blobs, words) {
  const nameHits = scanLine(file.normalize('NFC'), words);
  const label = maskName(file.normalize('NFC'), nameHits);
  return [
    ...nameHits.map(({ kind, value }) => ({ place: `${label}:0`, kind: `${kind}(파일 이름)`, value })),
    ...(blobs.get(sha) ?? []).map(({ line, kind, value }) => ({ place: `${label}:${line}`, kind, value })),
  ];
}

function maskName(name, hits) {
  let shown = name;
  for (const { value } of [...hits].sort((a, b) => b.value.length - a.value.length)) {
    shown = shown.replace(new RegExp(value.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'), 'gi'), '***');
  }
  return shown;
}

const showHit = ({ place, kind }) => `${place} · ${kind}`;
const messageHits = (label, lines, words) => lines.flatMap((line, i) => scanLine(line, words).map((h) => ({ place: `${label}:${i + 1}`, ...h })));

function checkIndex(all, words, report) {
  const entries = indexEntries(all);
  const blobs = scanBlobs(entries, words);
  for (const e of entries) for (const h of fileHits(e, blobs, words)) report.add(showHit(h));
  return `파일 ${entries.length}개`;
}

function hasConfig(key) {
  try {
    return git(['config', key]).length > 0;
  } catch (e) {
    if (e.status === 1) return false;
    throw e;
  }
}

function checkMessage(file, words, report) {
  let lines = readLines(readFileSync(file)) ?? [];
  // 편집기로 쓴 메시지의 `#` 안내 줄은 git 이 지운다. 거기 나온 브랜치 · 파일 이름으로 막지 않는다.
  // 편집기를 안 쓰면(-m) git 이 GIT_EDITOR=: 를 넘기고 `#` 줄도 남기므로 전부 본다.
  const edited = process.env.GIT_EDITOR !== ':' && !hasConfig('commit.cleanup') && !hasConfig('core.commentChar');
  if (edited) {
    const cut = lines.findIndex((l) => /^# -{24} >8 -{24}$/.test(l));
    lines = lines.map((l, i) => (l.startsWith('#') || (cut >= 0 && i > cut) ? '' : l));
  }
  for (const h of messageHits('커밋 메시지', lines, words)) report.add(showHit(h));
  return '커밋 메시지';
}

const PEOPLE = { author: '작성자', committer: '커미터', tagger: '태그 작성자' };

/** 커밋 · 태그 객체의 사람과 메시지에서 걸린 것. */
function headHits({ type, body }, words) {
  const lines = readLines(body);
  if (!lines) throw new Error('커밋이나 태그의 내용을 읽지 못했다.');
  const blank = lines.indexOf('');
  const people = lines.slice(0, blank).flatMap((l) => l.split('\n')).flatMap((line) => {
    const [, role, who] = /^(author|committer|tagger) (.*?)(?: \d+ [+-]\d+)?$/.exec(line) ?? [];
    if (!role) return [];
    const hits = scanLine(who, words);
    const mail = /<(.*)>/.exec(who)?.[1];
    // `이름@PC` 처럼 메일 꼴이 아닌 값도 신원이 드러나므로 허용 목록만 통과시킨다.
    if (mail && !OK_MAIL.test(mail)) hits.push({ kind: MAIL, value: mail });
    return hits.map((h) => ({ place: PEOPLE[role], ...h }));
  });
  return [...people, ...messageHits(type === 'tag' ? '태그 메시지' : '커밋 메시지', lines.slice(blank + 1), words)];
}

/** 커밋마다 더하거나 바꾼 파일 -> Map(커밋 -> [{ mode, sha, file }]). */
function changedFiles(commits) {
  // -c: 병합 커밋은 모든 부모와 다른 파일만 낸다. 부모와 같은 내용은 그 부모에서 봤거나 이미 공개됐다.
  const parts = git(['diff-tree', '--stdin', '--root', '-r', '-c', '--raw', '--no-renames', '--no-abbrev', '-z'], `${commits.join('\n')}\n`)
    .toString('utf8').split('\0');
  const changed = new Map(commits.map((c) => [c, []]));
  let commit;
  for (let i = 0; i < parts.length; i += 1) {
    if (!parts[i].startsWith(':')) {
      if (parts[i]) commit = parts[i];
      continue;
    }
    // `:옛모드 새모드 옛sha 새sha 상태`. 부모가 N 이면 콜론 · 옛모드 · 옛sha 가 N 개다.
    const parents = /^:+/.exec(parts[i])[0].length;
    const fields = parts[i].slice(parents).split(' ');
    const [mode, sha] = [fields[parents], fields[2 * parents + 1]];
    i += 1;
    if (!isZero(sha)) changed.get(commit).push({ mode, sha, file: parts[i] });
  }
  return changed;
}

/** 표준 입력의 `<local ref> <local sha> <remote ref> <remote sha>` 줄 -> 밀 { sha, ref }. 삭제는 뺀다. */
function pushedRefs() {
  // local ref 자리에는 공백이 든 식이 올 수 있어 뒤에서 센다.
  const refs = readFileSync(0, 'utf8').split('\n').filter(Boolean).map((l) => l.split(' ')).map((p) => ({ sha: p.at(-3), ref: p.at(-2) }));
  if (!refs.every(({ sha }) => /^[0-9a-f]{40,}$/.test(sha))) throw new Error('git 이 준 푸시 목록을 읽지 못했다.');
  return refs.filter(({ sha }) => !isZero(sha));
}

function checkPush(remote, words, report) {
  const found = new Map();
  // 같은 자리의 같은 값은 처음 나온 커밋에만 적고, 뒤 커밋은 수만 센다.
  const note = (sha, hits, file = '') => {
    for (const h of hits) {
      const key = [file || h.place.replace(/:\d+$/, ''), h.kind, h.value].join('\0');
      if (!found.has(key)) found.set(key, { first: sha, lines: new Set(), later: new Set() });
      const f = found.get(key);
      if (f.first === sha) f.lines.add(`${sha.slice(0, 7)} ${showHit(h)}`);
      else f.later.add(sha);
    }
  };

  const refs = pushedRefs();
  // 원격에 생기는 이름도 공개된다. 로컬 이름은 밀지 않으므로 보지 않는다.
  for (const { ref } of refs) {
    const hits = scanLine(ref.normalize('NFC'), words);
    for (const { kind } of hits) report.add(`${maskName(ref.normalize('NFC'), hits)} · ${kind}(브랜치 · 태그 이름)`);
  }

  const tips = [];
  for (let todo = refs.map(({ sha }) => sha); todo.length;) {
    const inner = []; // 태그가 가리키는 것. 태그의 태그도 있다.
    for (const o of readObjects(todo)) {
      if (o.type === 'commit') tips.push(o.sha);
      else if (o.type === 'tag') {
        note(o.sha, headHits(o, words));
        inner.push(/^object (\w+)/.exec(o.body.toString('latin1'))[1]);
      } else throw new Error('커밋이 아닌 것을 가리키는 ref 는 검사하지 못한다.');
    }
    todo = inner;
  }

  const commits = !tips.length ? [] : git(['rev-list', '--topo-order', '--reverse', '--stdin', '--not', `--remotes=${remote}`], `${tips.join('\n')}\n`)
    .toString('utf8').split('\n').filter(Boolean);
  if (commits.length) {
    const changed = changedFiles(commits);
    const blobs = scanBlobs([...changed.values()].flat(), words);
    for (const o of readObjects(commits)) {
      note(o.sha, headHits(o, words));
      for (const e of changed.get(o.sha)) note(o.sha, fileHits(e, blobs, words), e.file);
    }
  }

  const shown = new Map(); // 한 줄에 값이 둘이면 같은 글이 된다.
  for (const { lines, later } of found.values()) for (const l of lines) shown.set(l, Math.max(shown.get(l) ?? 0, later.size));
  for (const [l, n] of shown) report.add(n ? `${l} (뒤 커밋 ${n}개에도 있다)` : l);
  return `원격에 없는 커밋 ${commits.length}개`;
}

function main([mode, file, ...rest]) {
  const words = loadWords();
  const report = new Set();
  let target;
  if (mode === '--message' && file && !rest.length) target = checkMessage(file, words, report);
  else if (mode === '--push' && file && !rest.length) target = checkPush(file, words, report);
  else if ((!mode || mode === '--all') && !file) target = checkIndex(mode === '--all', words, report);
  else throw new Error('쓰는 법: leak-check.mjs [--all | --message <파일> | --push <원격>]');

  if (!report.size) {
    console.log(`[유출 검사] 통과 · ${target}`);
    return 0;
  }
  console.error(`[유출 검사] 막음 · ${report.size}건. 값은 보이지 않는다. 그 줄을 열어 지우거나 예시값(example.com · 192.0.2.1)으로 바꾼다.`);
  if (mode === '--push') console.error('  지우는 커밋을 더해도 이력에 남는다. 적힌 커밋 자체를 고쳐 쓴다.');
  for (const r of report) console.error(`  ${r}`);
  return 1;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`[유출 검사] 검사하지 못해 막는다. ${e.message}`);
  process.exitCode = 2;
}
