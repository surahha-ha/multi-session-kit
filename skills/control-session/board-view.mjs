// 작업 보드의 화면: board-data.mjs 가 모은 자료 -> HTML 한 장(문자열).
// 순수 함수만 둔다. 파일 · git · 시계를 읽지 않는다. 「오늘」은 자료를 만든 때(generatedAt)의 날이고, 시간대는 이 PC 의 것이다.
// 글꼴 · 스크립트를 밖에서 부르지 않는다. 자료의 글은 모두 esc 를 거친다.
// 브라우저에서 도는 스크립트는 이 파일의 함수를 글자 그대로 옮긴 것이다(IN_BROWSER). 그 함수들은 서로만 부를 수 있다.
// 버튼은 board-server.mjs 의 주소로 연 화면(live)에만 있다. 눌러서 여는 칸(pad)은 여는 버튼과 data-open · data-pad 로 짝을 짓는다.
import { localDay } from './track-state.mjs';

const STAGES = ['대기', '작업', '내 차례', '검토', '병합'];
const SOLO_DONE = '끝'; // 워크트리가 없는 트랙의 마지막 단계
const WINDOW_STATE = { busy: '작업 중', idle: '쉬는 중', waiting: '답을 기다리는 중' };
const MR_STATE = { opened: '열림', merged: '병합됨', closed: '닫힘' };
const NO_MERGE = ['협의', '시험', '단발']; // 병합할 커밋을 남기지 않는 종류
const BY_MAIN = ['협의', '단발']; // 워크트리가 없어 메인 창이 직접 맡는 종류 (SKILL.md)

const WINDOW_ASKS = '창이 답을 기다림'; // 「내 차례」의 줄 가운데, 그 창에서만 답할 수 있는 것 (board-data.mjs)
const APPROVAL = '승인 필요'; // 「내 차례」의 줄 가운데, 할 일을 시작해도 되는지 묻는 것 (board-data.mjs)
const APPROVAL_FILLS = ['승인합니다. 진행해 주세요', '아직 하지 마세요'];

const TURN_KEEP = 8;
const NOW_KEEP = 3;
const GROUP_KEEP = 3;
const CARD_KEEP = 16;
const FLOW_KEEP = 4;
const GOAL_MAX = 120; // 이보다 긴 목표는 세 줄만 보이고, 누르면 다 보인다

// ---- 글과 시각 ----

const ENTITY = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/**
 * 글 -> HTML 의 본문과 따옴표 안에 넣어도 되는 글. null 은 빈 글이다.
 * 보이지 않는 글자(방향을 뒤집는 글자도 든다)는 뺀다. 화면에는 안 보이고 창에는 들어가는 글을 승인하지 않게 한다. 줄바꿈과 탭은 빈칸으로 보이므로 둔다.
 */
export const esc = (v) => String(v ?? '').replace(/\p{Cf}|\p{Default_Ignorable_Code_Point}|[^\P{Cc}\n\t]/gu, '').replace(/[&<>"'`]/g, (c) => ENTITY[c]);

/** http(s) 주소만 그대로 돌려준다. 아니면 null. */
export function safeUrl(url) {
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol) ? String(url) : null;
  } catch {
    return null;
  }
}

/** 날 -> now 와 같은 날이면 빈 글, 아니면 `12월 29일`. 해가 다르면 해도 적는다. */
export function dayText(date, now) {
  if (date.toDateString() === now.toDateString()) return '';
  const day = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}년 ${day}`;
}

/** 시각 -> `13:40`. now 와 다른 날이면 `12월 29일 13:40`. */
export function clockText(date, now) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${dayText(date, now)} ${pad(date.getHours())}:${pad(date.getMinutes())}`.trim();
}

/** 기다리기 시작한 때(`YYYY-MM-DD HH:mm` 또는 날짜) -> `14:03부터` · `12월 29일부터`. 모르면 빈 글. */
export function sinceText(since, now) {
  const found = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(since ?? '');
  if (!found) return '';
  const [, y, m, d, hour, minute] = found;
  const date = new Date(y, m - 1, d, hour ?? 0, minute ?? 0);
  return `${hour ? clockText(date, now) : dayText(date, now) || '오늘'}부터`;
}

/** 답을 보낸 때 -> 「내 차례」 줄의 말. 보낸 일이 없으면 빈 글. unsure: 창에 들어갔는지 모른다. */
export function sentText(sentAt, now, unsure = false) {
  const at = new Date(sentAt ?? NaN);
  if (Number.isNaN(at.getTime())) return '';
  return unsure ? `${clockText(at, now)} 에 보냈는지 알 수 없습니다. 창을 확인해 주세요` : `답 보냄 ${clockText(at, now)} · 창이 기록하면 사라집니다`;
}

/** 글 칸의 글과 고른 선택지 -> 글 칸에 넣을 글. 앞에 있던 선택지(fills)만 바꾸고, 사용자가 쓴 글은 지우지 않는다. */
export function pickText(text, fills, fill) {
  const old = fills.find((f) => text.startsWith(f));
  if (old !== undefined) return fill + text.slice(old.length);
  return text.trim() ? `${fill}\n${text.trim()}` : fill;
}

// ---- 자동 갱신의 판정 (브라우저에서도 돈다) ----

/** 보드가 멈췄다고 보는 시간(밀리초): 갱신 간격의 3배, 최소 3분. 이때부터 다른 보드가 이어받을 수도 있다(board.mjs). */
export function staleAfter(intervalSec) {
  return Math.max(intervalSec * 3, 180) * 1000;
}

/**
 * 머리의 한 줄 -> { text, stale }. now 는 밀리초다. selecting 은 글자를 골라, writing 은 글을 쓰느라 새로 읽기를 쉬는 중이다. down 은 보드의 주소가 답하지 않는 것이다.
 * staleAfter 보다 오래된 자료는 낡은 것이다. 쉬는 중이면 보드가 멈췄다고 하지 않는다.
 */
export function headState({ generatedAt, intervalSec, now, selecting = false, writing = false, down = false }) {
  const made = new Date(generatedAt ?? NaN);
  if (Number.isNaN(made.getTime())) return { text: '언제 만든 화면인지 알 수 없습니다. 메인 세션에서 보드를 다시 띄워 주세요.', stale: true };
  const at = clockText(made, new Date(now));
  if (!intervalSec) return { text: `${at} 에 만들었습니다. 한 번 만든 화면이라 스스로 바뀌지 않습니다.`, stale: false };
  if (down) return { text: `보드가 멈췄습니다. 마지막 갱신 ${at}. 메인 세션에서 보드를 다시 띄워 주세요.`, stale: true };
  if (writing) return { text: `쓰는 동안 갱신을 멈췄습니다. 마지막 갱신 ${at}. 보내거나 칸을 닫으면 다시 갱신합니다.`, stale: false };
  if (now - made.getTime() <= staleAfter(intervalSec)) {
    const every = intervalSec % 60 ? `${intervalSec}초` : `${intervalSec / 60}분`;
    return { text: `${at} 에 갱신했습니다. ${every}마다 바뀝니다.`, stale: false };
  }
  if (selecting) return { text: `글자를 고른 동안에는 새로 읽지 않습니다. 마지막 갱신 ${at}. 고른 것을 풀면 다시 읽습니다.`, stale: true };
  return { text: `갱신이 멈췄습니다. 마지막 갱신 ${at}. 메인 세션에서 보드를 다시 띄워 주세요.`, stale: true };
}

/** 지금 화면을 새로 읽을 때인가. 탭이 숨었거나 글자를 고르거나 글을 쓰는 중이면 쉰다. 시각은 밀리초다. */
export function isDue({ loadedAt, now, intervalSec, hidden, selecting, writing = false }) {
  return Boolean(intervalSec) && !hidden && !selecting && !writing && now - loadedAt >= intervalSec * 1000;
}

/** 화면의 동작: 거르기, 펼친 것과 쓰던 글 기억하기, 새로 읽기, 버튼의 요청 보내기. 브라우저에서만 돈다. */
function runBoard() {
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const { generatedAt, interval, token } = document.body.dataset;
  const intervalSec = Number(interval) || null;
  const memory = `board:${location.pathname}`;
  const chips = all('.chip');
  const wrap = document.querySelector('.wrap');
  const head = document.getElementById('head');
  const pads = all('[data-pad]');
  const openerOf = (pad) => all('[data-open]').find((b) => b.dataset.open === pad.dataset.pad);
  const textOf = (pad) => pad.querySelector('textarea')?.value ?? '';
  const chosenOf = (pad) => pad.querySelector('input:checked')?.value ?? null;
  let filter = '';
  const lost = document.getElementById('lost');
  let drafts = {}; // 이 화면에 없는 칸에 쓰던 글

  const applyFilter = (track) => {
    filter = track;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.f === track)));
    all('[data-track]').forEach((e) => { e.hidden = Boolean(track) && e.dataset.track !== track; });
    all('[data-all-only]').forEach((e) => { e.hidden = Boolean(track); });
    all('[data-group]').forEach((e) => { e.hidden = Boolean(track) && !all('[data-track]', e).some((row) => !row.hidden); });
    all('[data-list]').forEach((list) => {
      const shown = (from) => all('[data-item]', from).filter((e) => !e.hidden).length;
      const count = shown(list);
      list.querySelector('.n').textContent = count;
      all('.empty', list).forEach((e) => { e.hidden = count > 0; });
      all('.more', list).filter((more) => more.querySelector('[data-item]')).forEach((more) => {
        const n = shown(more);
        more.hidden = n === 0;
        more.open = Boolean(track) && n > 0;
        more.querySelector('b').textContent = n;
      });
      all('.others', list).forEach((e) => {
        const n = all('[data-item]', list).length - count;
        e.hidden = n === 0;
        e.querySelector('b').textContent = n;
      });
    });
  };
  chips.forEach((c) => c.addEventListener('click', () => applyFilter(c.dataset.f)));

  const save = () => {
    try {
      const active = document.activeElement;
      const focused = active && active.closest('[data-key]');
      sessionStorage.setItem(memory, JSON.stringify({
        filter,
        open: Object.fromEntries(all('details[data-key]').map((e) => [e.dataset.key, e.open])),
        pads: { ...drafts, ...Object.fromEntries(pads.map((p) => [p.dataset.pad, { open: !p.hidden, text: textOf(p), to: chosenOf(p) }])) },
        focus: focused ? { key: focused.dataset.key, ring: active.matches(':focus-visible') } : null,
        top: scrollY,
        left: wrap ? wrap.scrollLeft : 0,
      }));
    } catch { /* 저장할 수 없는 브라우저에서는 기억하지 않는다 */ }
  };
  const setOpen = (pad, open) => {
    pad.hidden = !open;
    openerOf(pad).setAttribute('aria-expanded', String(open));
  };
  const setText = (pad, text) => {
    const area = pad.querySelector('textarea');
    if (area) area.value = text;
    all('[data-fill]', pad).forEach((b) => b.setAttribute('aria-pressed', String(text.startsWith(b.dataset.fill))));
  };
  /** 「내 차례」에서 사라진 줄의 칸(drafts 의 이름)들. 줄은 있고 칸만 없으면(창에 선택 창이 떴다) 넣지 않는다. */
  const lostKeys = () => Object.keys(drafts).filter((key) => key.startsWith('turn:') && !all('[data-turn]').some((e) => `turn:${e.dataset.turn}` === key));
  const showLost = () => {
    if (!lost) return;
    const texts = lostKeys().map((key) => drafts[key].text);
    lost.hidden = texts.length === 0;
    lost.querySelector('textarea').value = texts.join('\n\n');
  };
  const restore = () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(memory));
      if (!saved) return;
      if (chips.some((c) => c.dataset.f === saved.filter)) applyFilter(saved.filter);
      all('details[data-key]').forEach((e) => { e.open = saved.open[e.dataset.key] ?? e.open; });
      pads.forEach((pad) => {
        const { open = false, text = '', to = null } = saved.pads?.[pad.dataset.pad] ?? {};
        setText(pad, text);
        all('input', pad).forEach((radio) => { radio.checked = radio.value === to && !radio.disabled; });
        setOpen(pad, open);
      });
      drafts = Object.fromEntries(Object.entries(saved.pads ?? {}).filter(([key, { text }]) => text && !pads.some((p) => p.dataset.pad === key)));
      showLost();
      document.documentElement.classList.remove('restoring');
      const target = saved.focus && all('[data-key]').find((e) => e.dataset.key === saved.focus.key);
      if (target) (target.querySelector(':scope > summary') ?? target).focus({ preventScroll: true, focusVisible: saved.focus.ring });
      history.scrollRestoration = 'manual';
      if (wrap) wrap.scrollLeft = saved.left;
      scrollTo(0, saved.top);
    } catch { /* 기억을 읽지 못하면 처음 모습으로 보인다 */ }
  };
  restore();
  document.documentElement.classList.remove('restoring');
  addEventListener('pagehide', save);

  let loadedAt = Date.now();
  let sending = 0;
  let down = false;
  let probing = false;
  let retryAt = 0;
  let leavingUntil = 0; // 다시 읽기를 시작했다. 새 화면이 올 때까지 몇 초 걸린다. 취소되기도 하므로 30초까지만 믿는다
  addEventListener('beforeunload', () => { leavingUntil = Date.now() + 30000; });
  const isLeaving = () => Date.now() < leavingUntil;
  const isSelecting = () => getSelection().type === 'Range';
  // 거르기로 가려진 칸은 세지 않는다. 보이지 않는 칸 때문에 갱신이 멈추면 까닭을 알 수 없다. 그 글도 다시 읽은 뒤에 남는다
  const isWriting = () => sending > 0 || Boolean(lost?.contains(document.activeElement)) || pads.some((p) => p.offsetParent !== null && (textOf(p).trim() !== '' || p.contains(document.activeElement)));

  /** 보드의 주소가 답하는지 본다 -> 'ok' | 'down' | 'wait'(답이 늦거나 아직 화면이 없다). */
  const probe = async () => {
    try {
      const res = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
      down = false;
      return res.ok ? 'ok' : 'wait';
    } catch (err) {
      down = err.name !== 'TimeoutError';
      return down ? 'down' : 'wait';
    }
  };
  /** 화면을 새로 읽는다. 주소로 연 화면은 주소가 답할 때만 읽는다. 꺼졌을 때 읽으면 브라우저의 오류 화면으로 바뀐다. */
  const refresh = async () => {
    if (location.protocol === 'file:') {
      location.reload();
      return;
    }
    if (probing || isLeaving() || Date.now() < retryAt) return;
    probing = true;
    const found = await probe();
    probing = false;
    if (found !== 'ok') retryAt = Date.now() + 10000;
    if (found === 'ok' && !isLeaving() && !isWriting() && !isSelecting()) location.reload(); // 사용자가 누른 새로 고침을 끊지 않는다
  };
  const check = () => {
    const now = Date.now();
    const selecting = isSelecting();
    const writing = isWriting();
    const held = writing && isDue({ loadedAt, now, intervalSec, hidden: false, selecting: false });
    const { text, stale } = headState({ generatedAt, intervalSec, now, selecting, writing: held, down });
    if (head.textContent !== text) head.textContent = text;
    head.classList.toggle('stale', stale);
    all('.held').forEach((e) => { e.hidden = !held; });
    if (isDue({ loadedAt, now, intervalSec, hidden: document.hidden, selecting, writing })) refresh();
  };
  check();
  setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && intervalSec && !isSelecting() && !isWriting()) refresh();
  });

  /** 요청 하나를 한 번만 보낸다 -> { ok, message, at, unsure }. unsure: 창에 들어갔는지 모른다. 먼저 주소를 보므로, 꺼져 있으면 아무것도 보내지 않은 것이 분명하다. */
  const request = async (body) => {
    if (await probe() === 'down') return { ok: false, message: '보드가 꺼져 있습니다. 보내지 않았습니다. 메인 세션에서 보드를 다시 띄워 주세요.' };
    try {
      const res = await fetch('/act', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Board-Token': token }, body: JSON.stringify({ id: crypto.randomUUID(), ...body }), signal: AbortSignal.timeout(60000),
      });
      const { ok, message, at, unsure } = await res.json();
      if (typeof message === 'string') return { ok: ok === true, message, at, unsure: unsure === true };
    } catch { /* 답을 받지 못했다. 보냈을 수도 있다 */ }
    return { ok: false, message: '보냈는지 알 수 없습니다. 창을 확인해 주세요.', unsure: true };
  };
  const say = (place, text) => { place.querySelector('.said').textContent = text; };
  /** 칸의 말을 지운다. 보냈는지 모르는 칸이면 그 말을 남긴다. 「보내기」가 잠긴 까닭이다. */
  const hush = (pad) => say(pad, pad.matches('[data-unsure]') ? '보냈는지 알 수 없습니다. 창을 확인한 뒤 새로 고쳐 주세요.' : '');

  /** 버튼이 시킨 일을 한다. place: 답을 보일 자리. 칸(pad) 안의 버튼이면 그 칸이고, 아니면 버튼이 놓인 자리다. */
  const act = async (button) => {
    const pad = button.closest('[data-pad]');
    const place = pad ?? button.closest('[data-zone]');
    const { act: action } = button.dataset;
    const body = { action, sessionId: place.dataset.session, trackId: place.dataset.of || null, turn: null, text: null };
    if (action === 'send') {
      const area = pad.querySelector('textarea');
      const radio = pad.querySelector('input:not(:disabled)');
      if (radio && chosenOf(pad) === null) {
        say(pad, '받는 창을 골라 주세요.');
        radio.focus();
        return;
      }
      if (area.value.trim() === '') {
        say(pad, '보낼 글을 써 주세요.');
        area.focus();
        return;
      }
      Object.assign(body, { sessionId: chosenOf(pad) ?? body.sessionId, turn: pad.dataset.turn || null, text: area.value });
      if (body.turn) body.seenSentAt = pad.dataset.seen || null; // 이 화면이 모르는 답이 이미 나갔으면 서버가 거절한다
    }
    if (isLeaving()) { // 화면이 바뀌면 답을 보일 자리가 없어진다. 다시 읽기를 그만둔다
      stop();
      leavingUntil = 0;
    }
    const locked = all('button,textarea,input', place);
    const lock = (on) => {
      place.toggleAttribute('data-busy', on);
      locked.forEach((e) => { if (e.matches('textarea')) e.readOnly = on; else e.setAttribute('aria-disabled', String(on)); });
    };
    sending += 1;
    lock(true);
    say(place, '보내는 중입니다.');
    const { ok, message, at, unsure } = await request(body);
    lock(false);
    sending -= 1;
    loadedAt = Date.now(); // 답을 읽을 시간을 준다
    if (unsure && action === 'send') { // 다시 누르면 같은 글이 두 번 들어갈 수 있다. 새로 고칠 때까지 잠근다
      pad.toggleAttribute('data-unsure', true);
      button.setAttribute('aria-disabled', 'true');
      hush(pad);
      return;
    }
    if (!ok || !pad) {
      say(place, message);
      return;
    }
    const opener = openerOf(pad);
    const zone = opener.closest('[data-zone]');
    const focused = pad.contains(document.activeElement);
    say(pad, '');
    setText(pad, '');
    setOpen(pad, false);
    if (focused) opener.focus();
    say(zone, message);
    const sent = zone.querySelector('.sent');
    if (sent) sent.textContent = sentText(at, new Date());
    if (pad.dataset.turn) pad.dataset.seen = at ?? '';
    save();
  };

  document.addEventListener('click', (e) => {
    const button = e.target.closest('button,input');
    if (!button) return;
    if (button.closest('[data-busy]') || button.matches('[data-unsure] [data-act="send"]')) {
      e.preventDefault();
      return;
    }
    const { open, fill, act: action } = button.dataset;
    const pad = open === undefined ? button.closest('[data-pad]') : pads.find((p) => p.dataset.pad === open);
    if (action) act(button);
    else if (fill !== undefined) {
      setText(pad, pickText(textOf(pad), all('[data-fill]', pad).map((b) => b.dataset.fill), fill));
      hush(pad);
      save();
    } else if (open !== undefined && !pad.matches('[data-busy]')) {
      setOpen(pad, pad.hidden);
      if (!pad.hidden) (pad.querySelector('[data-first]') ?? pad).focus();
      hush(pad);
      say(button.closest('[data-zone]'), ''); // 앞서 보낸 것의 답이 새로 쓰는 글의 답으로 읽히지 않게 한다
    } else if (button.matches('[data-close]')) {
      setOpen(pad, false);
      openerOf(pad).focus();
    } else if (button.matches('[data-drop]')) {
      const gone = lostKeys();
      drafts = Object.fromEntries(Object.entries(drafts).filter(([key]) => !gone.includes(key)));
      showLost();
      document.getElementById('mine').focus();
      save();
    }
  });
  document.addEventListener('input', (e) => {
    const pad = e.target.closest('[data-pad]');
    if (!pad) return;
    setText(pad, textOf(pad));
    say(pad, '');
    save();
  });
}

const IN_BROWSER = [dayText, clockText, sentText, pickText, staleAfter, headState, isDue, runBoard];

// 다시 읽을 때 처음 모습이 잠깐 보이지 않게, 기억한 모습으로 바꿀 때까지 본문을 가린다. 스크립트가 멈춰도 1초 뒤에는 보인다.
const HIDE_UNTIL_RESTORED = `try{if(sessionStorage.getItem('board:'+location.pathname)){const c=document.documentElement.classList;c.add('restoring');setTimeout(()=>c.remove('restoring'),1000)}}catch{}`;

// ---- 자료에서 뽑기 ----

/** 오늘(now 의 날) 끝낸 할 일 -> [{ track, task, at }]. 늦게 끝난 것이 위다. 끝난 때를 모르는 것은 넣지 않는다. */
export function doneToday(tracks, now) {
  return tracks
    .flatMap((track) => track.tasks.map((task) => ({ track, task, at: new Date(task.doneAt ?? NaN) })))
    .filter(({ task, at }) => task.status === 'done' && !Number.isNaN(at.getTime()) && localDay(at) === localDay(now))
    .sort((a, b) => b.at - a.at);
}

/**
 * 한 트랙의 할 일 -> { steps, unknown }. 기다리는 것이 하나도 없으면 null.
 * steps[0] 은 앞의 일을 기다리지 않는 할 일, steps[n] 은 앞의 일이 n 단계 남은 할 일이다. 줄 하나 = { task, waits: 끝나지 않은 앞의 일, missing: 표에 없는 번호 }.
 * unknown 은 순서를 정할 수 없는 할 일이다: 서로 기다리거나, 표에 없는 번호를 기다리거나, 그런 일을 기다린다.
 */
export function waitSteps(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  let rest = tasks.filter((t) => t.status !== 'done').map((task) => {
    const deps = [...new Set(task.deps)];
    return {
      task,
      waits: deps.filter((id) => byId.has(id) && byId.get(id).status !== 'done').map((id) => byId.get(id)),
      missing: deps.filter((id) => !byId.has(id)),
    };
  });
  if (!rest.some(({ waits, missing }) => waits.length + missing.length > 0)) return null;
  const steps = [];
  const placed = new Set();
  for (;;) {
    const step = rest.filter(({ waits, missing }) => missing.length === 0 && waits.every((t) => placed.has(t)));
    if (step.length === 0) return { steps, unknown: rest };
    steps.push(step);
    step.forEach(({ task }) => placed.add(task));
    rest = rest.filter((item) => !step.includes(item));
  }
}

/** 끝낸 수 -> 퍼센트. 하나라도 남았으면 100 이 되지 않는다. */
export const percent = ({ done, total }) => (done < total ? Math.min(99, Math.round((done / total) * 100)) : 100);

/** 할 일을 모두 끝낸 트랙에 붙이는 말. 100% 를 「다 끝남」으로 읽지 않게 한다. 병합했거나 할 일이 남았으면 null. */
export function afterAllDone({ counts, stage, kind }) {
  if (!counts || counts.total === 0 || counts.done < counts.total || stage === '병합') return null;
  if (stage === SOLO_DONE || NO_MERGE.includes(kind)) return '할 일은 모두 끝났습니다. 아직 닫지 않은 작업입니다';
  return stage === '?' ? '할 일은 모두 끝났습니다. 병합했는지는 알 수 없습니다' : '할 일은 모두 끝났고, 병합은 아직입니다';
}

/** 병합했는데 할 일이 남은 트랙에 붙이는 말. 「병합」을 「다 끝남」으로 읽지 않게 한다. 아니면 null. */
export function afterMerge({ counts, stage }) {
  const left = counts ? counts.total - counts.done : 0;
  return stage === '병합' && left > 0 ? `병합했습니다. 할 일 ${left}건이 남았습니다` : null;
}

const NO_MAIN = '메인 창이 없습니다. 메인 창에서 /session-kit:board 를 부르면 이어집니다.';

/** 메인 창 -> 창 목록의 그 창 { sessionId, name, state, can, … }. 메인 창을 모르거나 목록에 없으면 undefined. */
const seenMain = ({ tracks, looseWindows, main }) => (main?.sessionId ? [...tracks.flatMap((t) => t.windows ?? []), ...looseWindows].find((w) => w.sessionId === main.sessionId) : undefined);

/** 메인 창이 맡은 트랙인가. 자기 창이 열려 있으면 그 창이 맡은 것이다. */
const isByMain = ({ kind, windows }) => BY_MAIN.includes(kind) && !(windows?.length > 0);

/**
 * 「내 차례」 줄의 답을 받을 창 -> { list: [{ sessionId, name, can, … }], toMain, why }. 받을 창을 모르면 list 가 비고 why 가 까닭이다.
 * 작업의 창이 먼저다. 열린 창이 없으면 메인 창이다. 창을 읽지 못했으면(windows 가 null) 메인 창으로 돌리지 않는다. 작업의 창이 있는지 모른다.
 */
export function receiversOf({ trackId }, board) {
  const { tracks, main } = board;
  const track = tracks.find((t) => t.id === trackId);
  if (track?.windows === null) return { list: [], toMain: false, why: '열린 창을 읽지 못해 누구에게 보낼지 모릅니다. 맨 위의 알림을 봐 주세요.' };
  if (track?.windows?.length > 0) return { list: track.windows, toMain: false, why: null };
  if (!main?.sessionId) return { list: [], toMain: false, why: `${NO_MAIN} 워크트리가 있는 작업이면 그 폴더에서 창을 열어도 됩니다.` };
  const seen = seenMain(board);
  return { list: [{ ...main, can: seen ? seen.can : 'idle' }], toMain: true, why: null };
}

/** 창이 글을 받을 수 없는 까닭. 받을 수 있으면 null. can 은 window-link.mjs 의 states() 가 준 것이다. */
function whyNot({ sessionId, can }) {
  if (can === 'dialog') return '승인이나 선택 창이 떠 있어 글을 보낼 수 없습니다';
  return sessionId && ['busy', 'idle'].includes(can) ? null : '창의 상태를 알 수 없어 버튼이 없습니다';
}

// ---- 조각 ----

const labelOf = (track) => track.label || track.id;
const tag = (text, tone = '') => `<span class="tag ${tone}">${esc(text)}</span>`;
const small = (text) => (text ? `<small>${esc(text)}</small>` : '');

/** 빈 칸의 말. 읽지 못한 것이 있으면 「없다」고 하지 않는다. */
const emptyText = (text, unread) => (unread ? '지금 보이는 것은 없습니다. 다만 못 읽은 것이 있습니다. 맨 위의 알림을 봐 주세요.' : text);

/** 조각들 가운데 keep 개만 보이고 나머지는 접는다. */
function fold(parts, keep, key, wrap = (inner) => inner) {
  const rest = parts.slice(keep);
  const more = rest.length > 0
    ? `<details class="more" data-key="${esc(`more:${key}`)}"><summary>나머지 <b>${rest.length}</b>건 </summary>${wrap(rest.join(''))}</details>`
    : '';
  return `${wrap(parts.slice(0, keep).join(''))}${more}`;
}

/** 카드 한 장. note 는 접지 않고 보이는 말, detail 은 눌러야 보이는 말이다. */
function card({ key, trackId, label, title, note, detail, meta, tone }) {
  const head = `<span class="t">${esc(title)}</span>${note ? `<span class="why">${esc(note)}</span>` : ''}<span class="m">${tag(label)}${meta ? `<span>${esc(meta)}</span>` : ''}</span>`;
  const attrs = `class="card ${tone}" data-item data-track="${esc(trackId)}"`;
  return detail && ![title, note].includes(detail)
    ? `<details ${attrs} data-key="${esc(key)}"><summary>${head}</summary><p>${esc(detail)}</p></details>`
    : `<div ${attrs}>${head}</div>`;
}

/** 칸 하나. grouped 이면 트랙별로 묶어 GROUP_KEEP 장씩 보인다. 한 트랙의 카드가 칸을 다 차지하지 않게 한다. */
function column({ id, name, hint, cards, empty = '없습니다', keep = CARD_KEEP, grouped = false }) {
  const body = grouped
    ? `<div class="grps">${[...Map.groupBy(cards, (c) => c.trackId)].map(([trackId, group]) => `<div class="grp" data-track="${esc(trackId)}"><h4>${esc(group[0].label)} <span class="sum">${group.length}</span></h4>${fold(group.map(card), GROUP_KEEP, `${id}/${trackId}`)}</div>`).join('')}</div>`
    : fold(cards.map(card), keep, id);
  return `<section class="col" data-list aria-labelledby="${id}"><h3 id="${id}">${esc(name)} <span class="n">${cards.length}</span></h3><p class="hint">${esc(hint)}</p>${body}<p class="empty"${cards.length > 0 ? ' hidden' : ''}>${esc(empty)}</p></section>`;
}

// ---- 버튼 ----

const LATER = '지금 하는 일 다음에 읽습니다';
const TOO_LONG = '내용이 길어 보드에서 답할 수 없습니다';

/** 버튼 하나. act 는 누르면 바로 보내는 일, open 은 여는 칸의 { key, id } 다. about 은 같은 글의 버튼을 구별하는 말이다. */
function button(label, { act, open, tone = '', about, key }) {
  const does = act ? `data-act="${esc(act)}"` : `data-open="${esc(open.key)}" aria-controls="${open.id}" aria-expanded="false"`;
  return `<button type="button" class="btn ${tone}" ${does} data-key="${esc(`${act ?? 'open'}:${key}`)}" aria-label="${esc(`${label}: ${about}`)}">${esc(label)}</button>`;
}

/** 버튼이 놓이는 자리. 답은 .said 에 나온다. */
const zone = (inner, { sessionId, trackId, turn }) => `<div class="acts" data-zone${turn ? ` data-turn="${esc(turn)}"` : ''} data-session="${esc(sessionId)}" data-of="${esc(trackId)}">${inner}<p class="said" role="status"></p></div>`;

/** 눌러서 여는 칸. turn 은 「내 차례」 줄의 key, seen 은 화면을 그릴 때 그 줄에 답을 보낸 때다. 그 줄에 답하는 칸에만 있다. */
function pad({ key, id }, { title, sessionId, trackId, turn, seen, body }) {
  return `<div class="pad" id="${id}" data-pad="${esc(key)}" data-session="${esc(sessionId)}" data-of="${esc(trackId)}" data-turn="${esc(turn)}" data-seen="${esc(seen)}" role="group" aria-labelledby="${id}-t" tabindex="-1" hidden><h4 id="${id}-t">${esc(title)}</h4>
${body}<p class="said" role="status"></p><p class="hint held" hidden>쓰는 동안 갱신을 멈췄습니다.</p></div>`;
}

/** 글을 써서 보내는 칸의 속. autocomplete 를 끄는 까닭: 브라우저가 다시 읽은 화면의 다른 칸에 쓰던 글을 넣기도 한다. */
function writeBody({ key, id }, { to, note, choices = [], direct }) {
  const picks = choices.map(({ name, text, fill, recommended }) => `<button type="button" class="btn pick" data-fill="${esc(fill)}" data-key="${esc(`pick:${key}/${fill}`)}" aria-pressed="false">${name ? `<b>${esc(name)}</b> ` : ''}${esc(text)}${recommended ? ` ${tag('권고')}` : ''}</button>`).join('');
  return `${to}${picks ? `<div class="picks" role="group" aria-label="선택지. 고르면 글 칸에 채워집니다">${picks}</div>` : ''}<label for="${id}-x">보낼 글${picks ? ' <span class="dim">고른 것이 여기에 채워집니다. 고쳐 써도 됩니다</span>' : ''}</label>
<textarea id="${id}-x" rows="3" autocomplete="off" data-key="${esc(`text:${key}`)}"${direct ? ' data-first' : ''}></textarea>${note ? `<p class="hint">${esc(note)}</p>` : ''}
<div class="row">${sendButton(key)}${closeButton(key)}</div>`;
}
const sendButton = (key) => `<button type="button" class="btn main" data-act="send" data-key="${esc(`send:${key}`)}">보내기</button>`;
const closeButton = (key) => `<button type="button" class="btn" data-close data-key="${esc(`close:${key}`)}">닫기</button>`;

/** 글을 받는 창의 줄. 둘 이상이면 고르게 하고, 먼저 고르지 않는다. */
function receiverPart(list, { id }) {
  if (list.length === 1) return `<p class="to">받는 창: <b>${esc(list[0].name)}</b>${list[0].can === 'busy' ? ` <span class="dim">${LATER}</span>` : ''}</p>`;
  return `<fieldset><legend>받는 창을 고르세요</legend>${list.map((w) => {
    const why = whyNot(w);
    const note = why ?? (w.can === 'busy' ? LATER : null);
    return `<label><input type="radio" name="${id}-to" value="${esc(w.sessionId)}" autocomplete="off"${why ? ' disabled' : ''}> ${esc(w.name)}${note ? ` <span class="dim">${esc(note)}</span>` : ''}</label>`;
  }).join('')}</fieldset>`;
}

/** 한 줄의 선택지 -> [{ name, text, fill: 글 칸에 채울 글, recommended }]. 권고는 표시로 보이므로 글의 「(권고)」는 뺀다. */
function choicesOfTurn({ what, choices }) {
  if (what === APPROVAL) return APPROVAL_FILLS.map((text) => ({ text, fill: text }));
  return (choices ?? []).map(({ key, recommended, ...choice }) => {
    const text = choice.text.replace(/\s*[(（](?:권고|권장)[)）]/, '').trim();
    return { name: key, text, fill: `${key}: ${text}`, recommended };
  });
}

/** 「내 차례」 한 줄의 버튼과 칸. */
function turnActs(turn, { board, now, live, nextId, nameOf }) {
  const { trackId, what, sessionId } = turn;
  const sent = `<span class="sent">${esc(sentText(turn.sentAt, now, turn.sentUnsure))}</span>`;
  if (!live) return turn.sentAt ? `<div class="acts">${sent}</div>` : '';
  const key = `turn:${turn.key}`;
  const at = { trackId, turn: turn.key };
  const move = (id, name) => button('그 창으로 이동', { act: 'focus', tone: 'main', about: name, key: `${key}/${id}` });
  if (sessionId || what === WINDOW_ASKS) return zone(`${small('여기서는 답을 보낼 수 없습니다. 그 창이 묻는 내용이 여기에 다 보이지 않습니다.')}${sessionId ? move(sessionId, turn.where ?? '창') : ''}`, { ...at, sessionId });
  if (!turn.key) return zone(small('어느 줄인지 알 수 없어 여기서는 답을 보낼 수 없습니다.') + sent, at); // 제목 없는 답이 창에 가지 않게 한다
  const { list, toMain, why } = receiversOf(turn, board);
  if (list.length === 0) return zone(small(turn.tooLong ? TOO_LONG : why) + sent, at);
  if (turn.tooLong) { // 자리마다 창이 하나다. 누른 버튼은 놓인 자리의 창으로 간다
    const places = list.map((w) => zone(small(w.name) + (whyNot(w) && w.can !== 'dialog' ? small(whyNot(w)) : move(w.sessionId, w.name)), { trackId, sessionId: w.sessionId }));
    return `<div class="acts">${small(TOO_LONG)}${sent}</div>${places.join('')}`;
  }
  if (list.every(whyNot)) return zone(list.map((w) => small(`${w.name}: ${whyNot(w)}`)).join('') + (list.length === 1 && list[0].can === 'dialog' ? move(list[0].sessionId, list[0].name) : '') + sent, { ...at, sessionId: list[0].sessionId });
  const open = { key, id: nextId() };
  const choices = choicesOfTurn(turn);
  const to = `${toMain ? '<p class="hint">이 작업에 열린 창이 없어 메인 창으로 보냅니다.</p>' : ''}${receiverPart(list, open)}`;
  const body = writeBody(open, { to, choices, direct: choices.length === 0 && list.length === 1, note: '무엇에 대한 답인지는 보드가 붙여 보냅니다.' });
  return zone(`${button('답하기', { open, about: `${trackId === null ? '' : nameOf(trackId)} ${what}`, key })}${sent}`, at)
    + pad(open, { ...at, title: '답하기', sessionId: list.length === 1 ? list[0].sessionId : null, seen: turn.sentAt, body });
}

/** 창 하나의 버튼과 그 아래에 열리는 칸 -> { acts, pads }. 보이는 버튼은 하나이고 나머지는 접는다. */
function windowActs(w, trackId, { live, nextId }) {
  if (!live) return { acts: '', pads: '' };
  const { sessionId, name, can, paused } = w;
  const at = { sessionId, trackId };
  const why = whyNot(w);
  const move = (tone) => button('그 창으로 이동', { act: 'focus', tone, about: name, key: `win:${sessionId}` });
  if (why) return { acts: zone(small(why) + (can === 'dialog' ? move() : ''), at), pads: '' };
  const write = { key: `write:${sessionId}`, id: nextId() };
  const writePad = pad(write, { ...at, title: `${name}에 글 보내기`, body: writeBody(write, { to: receiverPart([w], write), direct: true }) });
  const writeButton = (tone) => button('글 보내기', { open: write, tone, about: name, key: write.key });
  const rest = (inner) => `<details class="etc" data-key="${esc(`etc:${sessionId}`)}"><summary></summary>${inner}</details>`;
  if (can === 'idle' && !paused) return { acts: zone(writeButton() + rest(move()), at), pads: writePad };
  if (can === 'idle') return { acts: zone(button('다시 시작', { act: 'resume', about: name, key: `win:${sessionId}` }) + rest(writeButton() + move()), at), pads: writePad };
  const halt = { key: `stop:${sessionId}`, id: nextId() };
  const haltButton = (label, act, tone) => `<button type="button" class="btn ${tone}" data-act="${act}" data-key="${esc(`${act}:${sessionId}`)}">${label}</button>`;
  const haltPad = pad(halt, { ...at, title: `${name} 멈추기`, body: `<div class="ways"><div>${haltButton('하던 단계까지 마치고 멈추기', 'pause', 'main')} ${tag('권함')}<p class="hint">하던 단계를 끝내고, 어디까지 했는지 적은 뒤 멈춥니다. 몇 분 걸릴 수 있습니다.</p></div>
<div>${haltButton('바로 멈추기', 'stop', 'harsh')}<p class="hint">돌던 명령이 끊길 수 있습니다.</p></div></div><div class="row">${closeButton(halt.key)}</div>` });
  return { acts: zone(button('멈춤', { open: halt, about: name, key: halt.key }) + rest(writeButton() + move()), at), pads: haltPad + writePad };
}

// ---- 절 ----

/** 답을 쓰는 사이에 사라진 줄의 글을 보이는 자리. 글은 스크립트가 채운다. */
const LOST = `<div class="pad" id="lost" hidden><label for="lost-x">줄이 바뀌어 쓰던 글을 옮기지 않았습니다. 필요하면 복사해 쓰세요.</label><textarea id="lost-x" rows="3" readonly autocomplete="off"></textarea>
<div class="row"><button type="button" class="btn" data-drop>이 글 지우기</button></div></div>`;

function turnSection(turns, context) {
  const { nameOf, now, unread } = context;
  const items = turns.map((turn) => ({ ...turn, acts: turnActs(turn, context) })).map(({ trackId, what, text, since, where, acts }) => (
    `<li data-item data-track="${esc(trackId)}"><span><b>${esc(trackId === null ? '작업에 속하지 않는 창' : nameOf(trackId))}</b>${text ? small(what) : ''}</span><span class="ask">${esc(text || what)}</span><span class="where">${[sinceText(since, now), where].filter(Boolean).map((v) => `<span>${esc(v)}</span>`).join('')}</span>${acts}</li>`));
  return `<section class="mine" data-list aria-labelledby="mine"><h2 id="mine" tabindex="-1">내 차례 <span class="n">${turns.length}</span></h2>
${turns.length > 0 ? fold(items, TURN_KEEP, 'turns', (inner) => `<ul>${inner}</ul>`) : ''}<p class="empty"${turns.length > 0 ? ' hidden' : ''}>${emptyText('지금 답하실 일이 없습니다.', unread.windows || unread.records)}</p><p class="others hint" hidden>다른 작업에 <b>0</b>건이 더 있습니다. 「전체」를 누르면 보입니다.</p></section>`;
}

/** 창 하나의 상태. 보드에서 멈춘 창이면 멈춘 때를 보인다. 뒤에서 명령이 돌면 state 는 busy 로 남기 때문이다. */
function windowState({ state, paused }, now) {
  if (!paused) return `<span class="dot ${esc(state)}" aria-hidden="true"></span>${esc(WINDOW_STATE[state] ?? '알 수 없음')}`;
  const at = new Date(paused.at ?? NaN);
  const time = Number.isNaN(at.getTime()) ? '' : esc(clockText(at, now));
  return `<span class="dot${paused.settled ? '' : ' busy'}" aria-hidden="true"></span>${paused.settled ? '멈춤' : '멈추는 중'} ${time}`;
}

const pausedNote = ({ paused }) => (paused?.settled ? small('뒤에서 돌던 명령이 끝나면 다시 움직일 수 있습니다') : '');

/** acts: 창마다의 버튼. windows 가 null 이면 창을 읽지 못한 것이다. */
function windowCell(windows, acts, now) {
  if (!windows) return '<span class="dim">알 수 없음</span>';
  if (windows.length === 0) return '<span class="dot none" aria-hidden="true"></span>창 없음';
  return windows.map((w, i) => `<div class="one">${windowState(w, now)}${small(w.name)}${pausedNote(w)}${acts[i]}</div>`).join('');
}

function nowCell({ counts, tasks }) {
  if (!counts && tasks.length === 0) return '<span class="dim">알 수 없음</span>';
  const doing = tasks.filter((t) => t.status === 'doing');
  const blocked = tasks.filter((t) => t.status === 'blocked').length;
  const lines = doing.slice(0, NOW_KEEP).map((t) => `<div>${esc(t.title)}</div>`);
  if (doing.length > NOW_KEEP) lines.push(`<div class="dim">외 ${doing.length - NOW_KEEP}건</div>`);
  if (doing.length === 0) lines.push(`<div class="dim">진행 중인 할 일이 없습니다</div>`);
  if (blocked > 0) lines.push(`<div>${tag(`막힘 ${blocked}건`, 'crit')}</div>`);
  return lines.join('');
}

function countCell(track) {
  const { counts } = track;
  if (!counts) return '<span class="dim">할 일 표를 읽지 못했습니다</span>';
  if (counts.total === 0) return '<span class="dim">적어 둔 할 일이 없습니다</span>';
  const pct = percent(counts);
  return `<div class="track" role="img" aria-label="${counts.total}개 중 ${counts.done}개 끝냄, ${pct}퍼센트"><i style="width:${pct}%"></i></div><span><b>${counts.done}</b> / ${counts.total} <small>${pct}%</small></span>${small(afterAllDone(track))}`;
}

function stageCell(track) {
  const { id, stage, stalled, mr } = track;
  const parts = [`<b class="stage${stage === '내 차례' ? ' mineb' : ''}">${esc([...STAGES, SOLO_DONE].includes(stage) ? stage : '알 수 없음')}</b>${small(afterMerge(track))}`];
  if (stalled) parts.push(`<div>${tag('멈춘 것 같음', 'warn')}</div>`);
  if (mr) {
    const url = safeUrl(mr.url);
    const text = esc(`병합 요청 ${mr.id}`);
    parts.push(`<small>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-key="${esc(`mr:${id}`)}">${text}</a>` : text}${mr.state ? ` ${esc(MR_STATE[mr.state] ?? mr.state)}` : ''}</small>`);
  }
  return parts.join('');
}

function goalText({ id, goal }) {
  if (!goal || goal.length <= GOAL_MAX) return small(goal);
  return `<details class="goal" data-key="${esc(`goal:${id}`)}"><summary>${small(goal)}</summary></details>`;
}

function trackRow(track, context) {
  const { now, board } = context;
  const acts = (track.windows ?? []).map((w) => windowActs(w, track.id, context));
  const pads = acts.map((a) => a.pads).join('');
  const last = new Date(track.lastAt ?? NaN);
  const tags = [track.kind, track.stream].filter(Boolean).map((v) => tag(v)).join(' ');
  return `<tr data-track="${esc(track.id)}">
<th scope="row"><b>${esc(labelOf(track))}</b> ${tags}${goalText(track)}</th>
<td class="win">${track.windows && board.main?.sessionId && isByMain(track) ? '메인 창' : windowCell(track.windows, acts.map((a) => a.acts), now)}</td>
<td class="now">${nowCell(track)}</td>
<td class="bar">${countCell(track)}</td>
<td class="step">${stageCell(track)}</td>
<td class="when">${Number.isNaN(last.getTime()) ? '알 수 없음' : esc(clockText(last, now))}${small(track.lastFrom)}</td></tr>${pads ? `<tr class="pads" data-track="${esc(track.id)}"><td colspan="6">${pads}</td></tr>` : ''}`;
}

/** 표의 묶음 하나: 머리 줄과 그 아래의 트랙들. inner 는 머리 줄에서 이름 뒤에 오는 것, pads 는 그 버튼이 여는 칸이다. */
function trackGroup({ id, title, inner = '', pads = '', empty }, tracks, context) {
  const none = tracks.length === 0 ? `<span class="dim">${emptyText(empty, context.unread.records)}</span>` : '';
  return `<tbody data-group="${id}"><tr class="gh"><th scope="rowgroup" colspan="6"><div><b>${title}</b>${inner}${none}</div></th></tr>${pads ? `<tr class="pads"><td colspan="6">${pads}</td></tr>` : ''}${tracks.map((t) => trackRow(t, context)).join('')}</tbody>`;
}

/** 메인 창의 머리 줄 -> { inner, pads }. 메인 창이 작업의 폴더에 있으면 버튼은 그 작업의 줄에만 둔다. 같은 칸이 둘이면 여는 버튼과 짝이 어긋난다. */
function mainHead(context) {
  const { now, unread, board, live } = context;
  if (unread.windows) return { inner: '<span class="dim">창 상태를 알 수 없음</span>' };
  if (!board.main?.sessionId) return { inner: `<span>${NO_MAIN}</span>` };
  const w = seenMain(board) ?? board.main;
  const home = board.tracks.find((t) => t.windows?.includes(w));
  const { acts, pads } = home ? { acts: live ? small(`버튼은 「${labelOf(home)}」 줄에 있습니다`) : '', pads: '' } : windowActs(w, null, context);
  return { inner: `<span>${windowState(w, now)} · ${esc(w.name)}</span>${pausedNote(w)}${acts}`, pads };
}

function trackSection(tracks, looseWindows, context) {
  const { now, board } = context;
  const groups = trackGroup({ id: 'main', title: '메인 창이 맡은 일', ...mainHead(context), empty: '맡은 일이 없습니다' }, tracks.filter(isByMain), context)
    + trackGroup({ id: 'work', title: '작업 창이 맡은 일', empty: tracks.length > 0 ? '맡은 일이 없습니다' : '열린 작업이 없습니다. 작업을 시작하면 여기에 나옵니다.' }, tracks.filter((t) => !isByMain(t)), context);
  const table = `<div class="wrap" tabindex="0" role="region" aria-label="작업별 진행 표" data-key="table"><table><thead><tr><th scope="col">작업</th><th scope="col">창 상태</th><th scope="col">지금 하는 일</th><th scope="col">끝낸 할 일</th><th scope="col">단계</th><th scope="col">마지막 활동</th></tr></thead>${groups}</table></div>`;
  const loose = looseWindows.filter((w) => w !== seenMain(board)).map((w) => {
    const { acts, pads } = windowActs(w, null, context);
    return `<li><b>${esc(w.name)}</b> ${windowState(w, now)} <span class="dim">${esc(w.folder)}</span>${pausedNote(w)}${acts}${pads}</li>`;
  }).join('');
  return `<h2>지금 누가 무엇을 하고 있나</h2><p class="hint">단계는 ${STAGES.join(' → ')} 순서입니다. 병합할 것이 없는 작업은 다 하면 「${SOLO_DONE}」입니다. 막대는 끝낸 할 일의 수이고, 남은 시간과는 다릅니다.</p>
${table}${loose ? `<div data-all-only><p class="hint loose-hint">어느 작업에도 속하지 않는 창</p><ul class="loose">${loose}</ul></div>` : ''}`;
}

function taskSection(tracks, { now, unread }) {
  const empty = emptyText('없습니다', unread.records);
  const toCard = (tone, more = () => ({})) => ({ track, task, at }) => ({
    key: `task:${track.id}/${task.id}`, trackId: track.id, label: labelOf(track), title: task.title, detail: task.detail, meta: task.id, tone, ...more(task, at),
  });
  const pick = (status, more) => tracks.flatMap((track) => track.tasks.filter((t) => t.status === status).map((task) => toCard(status, more)({ track, task })));
  const finished = doneToday(tracks, now).map(toCard('done', (task, at) => ({ meta: `${task.id} · ${clockText(at, now)}` })));
  return `<h2>할 일</h2><p class="hint">「자세히」가 있는 카드를 누르면 내용이 나옵니다.</p>
<div class="board">
${column({ id: 'doing', name: '진행 중', hint: '지금 하는 일', cards: pick('doing'), empty, grouped: true })}
${column({ id: 'blocked', name: '막힘', hint: '답이나 조건을 기다리는 일', cards: pick('blocked', (task) => ({ note: task.reason })), empty, keep: Infinity })}
${column({ id: 'done', name: '오늘 끝낸 일', hint: `${now.getMonth() + 1}월 ${now.getDate()}일에 끝난 일. 끝난 때를 모르면 넣지 않습니다`, cards: finished, empty: emptyText('오늘 끝낸 일이 아직 없습니다', unread.records) })}
</div>
${column({ id: 'todo', name: '앞으로 할 일', hint: '아직 시작하지 않은 일', cards: pick('waiting'), empty, grouped: true })}`;
}

function issueSection(issues, { nameOf, now, unread }) {
  const empty = emptyText('없습니다', unread.records);
  const pick = (status, tone, when = sinceText) => issues
    .filter((x) => x.status === status)
    .sort((a, b) => (a.since ?? '9999').localeCompare(b.since ?? '9999'))
    .map((x) => ({
      key: `issue:${x.trackId}/${x.id}`, trackId: x.trackId, label: nameOf(x.trackId), title: x.title, detail: x.detail, tone,
      note: x.to ? `${x.to}의 답을 기다립니다` : x.note, meta: [x.id, when(x.since, now)].filter(Boolean).join(' · '),
    }));
  const resolved = pick('resolved', 'done', (since) => clockText(new Date(since), now)).reverse();
  return `<h2>이슈</h2><p class="hint">오래된 것이 위에 있습니다. 「자세히」가 있는 카드를 누르면 내용이 나옵니다.</p>
<div class="board">
${column({ id: 'review', name: '검토 중', hint: '조사하거나 고치는 중인 이슈', cards: pick('review', 'doing'), empty })}
${column({ id: 'approval', name: '승인 대기', hint: '내 답을 기다리는 질문', cards: pick('approval', 'approval'), empty, keep: Infinity })}
${column({ id: 'other', name: '다른 팀 답 대기', hint: '상대의 답을 기다리는 질문', cards: pick('waiting_other', 'other'), empty, grouped: true })}
${column({ id: 'resolved', name: '해결', hint: '최근 7일에 해결한 이슈. 늦게 해결한 것이 위입니다', cards: resolved, empty })}
</div>
${column({ id: 'open', name: '미해결', hint: '아직 손대지 않은 결함 · 위험 · 정하지 않은 일', cards: pick('open', 'open'), empty, grouped: true })}`;
}

const stepName = (i) => ['지금 할 수 있음', '그다음'][i] ?? `${i + 1}번째`;
const isBlocked = ({ task }) => task.status === 'blocked';

function flowCard({ task, waits, missing }) {
  const notes = [];
  if (task.status === 'doing') notes.push('진행 중입니다');
  if (task.status === 'blocked') notes.push(task.reason ? `막힘: ${task.reason}` : '막혀 있습니다');
  if (waits.length > 0) notes.push(`기다리는 일: ${waits.map((t) => `「${t.title}」`).join(', ')}`);
  if (missing.length > 0) notes.push(`할 일 표에 없는 번호를 기다립니다: ${missing.join(', ')}`);
  return `<div class="fc ${esc(task.status)}"><b>${esc(task.title)}</b>${notes.map(small).join('')}</div>`;
}

function flowSection(tracks, { unread }) {
  const flows = tracks.map((track) => ({ track, found: waitSteps(track.tasks) })).filter(({ found }) => found);
  const items = flows.map(({ track, found: { steps, unknown } }) => {
    const part = (name, list, key) => (list.length > 0 ? `<h4>${esc(name)} <span class="sum">${list.length}</span></h4>${fold(list.map(flowCard), FLOW_KEEP, `flow/${track.id}/${key}`)}` : '');
    // 앞의 일을 기다리지 않아도 막힌 일은 지금 할 수 없다. 첫 칸에서 따로 묶는다
    const first = (list) => part(stepName(0), list.filter((x) => !isBlocked(x)), 0) + part('막힘', list.filter(isBlocked), 'blocked');
    const columns = steps.map((list, i) => `<li>${i === 0 ? first(list) : part(stepName(i), list, i)}</li>`);
    if (unknown.length > 0) columns.push(`<li class="odd">${part('순서를 정할 수 없음', unknown, 'unknown')}</li>`);
    return `<li data-item data-track="${esc(track.id)}"><h3>${esc(labelOf(track))}</h3><ol class="chain" tabindex="0" aria-label="${esc(labelOf(track))}의 순서" data-key="${esc(`flow:${track.id}`)}">${columns.join('')}</ol></li>`;
  });
  return `<section data-list><h2>무엇이 무엇을 기다리나 <span class="n">${items.length}</span></h2><p class="hint">왼쪽의 일이 끝나야 오른쪽의 일을 시작합니다. 끝난 일은 빼고 보입니다.</p>
${items.length > 0 ? `<ul class="flow">${items.join('')}</ul>` : ''}<p class="empty"${items.length > 0 ? ' hidden' : ''}>${emptyText('앞의 일을 기다리는 할 일이 없습니다.', unread.records)}</p></section>`;
}

const STYLE = `
:root{color-scheme:light dark;--bg:#f9f9f9;--sf:#fff;--ink:#191919;--ink2:#666;--line:#e7e7e7;--base:#c2c2c2;--blue:#257de0;--blue-t:#cce3fd;--good:#0aac23;--warn:#fbb315;--crit:#dc3c3d;--ser:#f18a59;--tag:#f0f0f0}
@media (prefers-color-scheme:dark){:root{--bg:#0b0b0b;--sf:#191919;--ink:#efefef;--ink2:#a6a6a6;--line:#303030;--base:#474747;--blue:#338ced;--blue-t:#0e3d7e;--tag:#2a2a2a}}
*{box-sizing:border-box}
html{background:var(--bg)}.restoring main{visibility:hidden}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 Pretendard,"Malgun Gothic",system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:1480px;margin:0 auto;padding:24px 24px 64px}
h1{font-size:24px;margin:0}h2{font-size:18px;margin:40px 0 4px}h3{font-size:15px;margin:0}
.lead,.hint,.empty,.dim,small{color:var(--ink2)}
.lead{margin:4px 0 0}.hint{font-size:13px;margin:2px 0 12px}.empty{margin:8px 0;font-size:14px}
.lead.stale{margin:12px 0 0;padding:12px 20px;background:var(--sf);border:1px solid var(--crit);border-left-width:6px;border-radius:8px;color:var(--ink);font-weight:600}
small{font-size:13px;font-weight:400}a{color:inherit}
.notice{margin:12px 0 0;padding:12px 20px;list-style:none;background:var(--sf);border:1px solid var(--warn);border-radius:8px}.notice li::before{content:"알림";margin-right:8px;font-weight:600}
.mine{margin-top:24px;background:var(--sf);border:1px solid var(--line);border-left:6px solid var(--warn);border-radius:8px;padding:16px 20px}
.mine h2{margin:0 0 8px;font-size:20px}.mine .n{font-size:15px}
.mine ul{margin:0;padding:0;list-style:none}
.mine li{display:grid;grid-template-columns:240px minmax(0,1fr) 180px;gap:4px 16px;padding:8px 0;border-top:1px solid var(--line)}
.mine>ul>li:first-child{border-top:0}.mine li small{display:block}.where{color:var(--ink2);font-size:13px}.where span{display:block}.mine .others{margin:8px 0 0}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:24px 0 0}
.chip{font:inherit;font-size:14px;padding:4px 12px;min-height:32px;border:1px solid var(--base);border-radius:16px;background:var(--sf);color:var(--ink);cursor:pointer}
.chip[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.wrap{overflow-x:auto;background:var(--sf);border:1px solid var(--line);border-radius:8px}
table{border-collapse:collapse;width:100%;min-width:1040px}
th,td{padding:12px 16px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
thead th{border-top:0;font-size:13px;color:var(--ink2);font-weight:600;white-space:nowrap}
tbody th{width:27%;font-weight:400}tbody small{display:block}.now{width:26%}.now div+div,.win div+div,.step div{margin-top:4px}
.win{width:190px}.win small{padding-left:18px}.bar{width:180px}.track{height:8px;border-radius:4px;background:var(--blue-t);overflow:hidden;margin:8px 0 4px}.track i{display:block;height:100%;background:var(--blue);border-radius:4px}.bar span small{display:inline}
.goal:not([open]) small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.goal summary::after{content:"더 보기";font-size:12px;color:var(--ink2);text-decoration:underline}.goal[open] summary::after{content:"접기"}
.step{width:140px}.step .stage,.step .tag{white-space:nowrap}.stage.mineb{border-bottom:3px solid var(--warn)}
.gh th{width:auto;background:var(--bg)}.gh div{position:sticky;left:16px;display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;width:fit-content;max-width:calc(100vw - 80px)}.gh .acts{margin-top:0}
.when{white-space:nowrap;font-size:13px;color:var(--ink2)}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:var(--base)}.dot.busy{background:var(--blue)}.dot.waiting{background:var(--warn)}.dot.none{background:none;border:2px solid var(--base)}
.loose-hint{margin:16px 0 0}.loose{margin:12px 0 0;padding:0;list-style:none;font-size:14px;display:flex;flex-wrap:wrap;gap:4px 24px}
.board{display:grid;gap:16px;margin:12px 0 16px;align-items:start;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))}
.col{background:var(--sf);border:1px solid var(--line);border-radius:8px;padding:12px}
.n,.sum{display:inline-block;min-width:24px;padding:0 8px;border-radius:12px;background:var(--tag);font-size:13px;text-align:center}
.card{display:block;border:1px solid var(--line);border-left:4px solid var(--base);border-radius:6px;padding:8px 12px;margin-top:8px;background:var(--sf)}
.card.doing{border-left-color:var(--blue)}.card.blocked{border-left-color:var(--crit)}.card.approval{border-left-color:var(--warn)}.card.other{border-left-color:var(--ser)}.card.done{border-left-color:var(--good)}
.card .t{display:block;font-weight:600;font-size:14px;line-height:1.45}.card .why{display:block;margin-top:4px;font-size:13px}.card .m{display:flex;flex-wrap:wrap;gap:4px 8px;margin-top:4px;font-size:12px;color:var(--ink2);align-items:center}
.card p{margin:8px 0 0;padding-top:8px;border-top:1px solid var(--line);font-size:13px}
.tag{display:inline-block;background:var(--tag);color:var(--ink);border-radius:4px;padding:0 6px;font-size:12px}.tag.warn{background:none;border:1px solid var(--warn)}.tag.crit{background:none;border:1px solid var(--crit)}
summary{cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}
.card>summary .m::after{content:"자세히";margin-left:auto;text-decoration:underline}.card[open]>summary .m::after{content:"접기"}
.grps{columns:260px;column-gap:16px}.grp{margin-bottom:16px}.card,.grp:not(:has(.more[open])){break-inside:avoid}.grp h4{font-size:13px;margin:0;color:var(--ink2);break-after:avoid}.grp .card .tag{display:none}
.more{margin-top:8px}.more>summary::after{content:"더 보기"}.more[open]>summary::after{content:"접기"}.more>summary{padding:6px 12px;border:1px dashed var(--base);border-radius:6px;font-size:14px;text-align:center}
.flow{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:12px}.flow>li{background:var(--sf);border:1px solid var(--line);border-radius:8px;padding:16px;min-width:0}
.chain{list-style:none;margin:8px 0 0;padding:0 0 4px;display:flex;gap:32px;overflow-x:auto}
.chain>li{position:relative;flex:1 0 190px;max-width:420px}.chain h4{font-size:13px;margin:0;color:var(--ink2)}.chain *+h4{margin-top:16px}
.chain>li+li::before{content:"→";position:absolute;left:-24px;top:0;color:var(--ink2);font-size:16px;line-height:1.2}.chain>li.odd::before{content:""}
.fc{border:1px solid var(--line);border-top:4px solid var(--base);border-radius:6px;padding:8px 12px;margin-top:8px;font-size:14px}.fc b{font-weight:600}.fc small{display:block;margin-top:4px}.fc.doing{border-top-color:var(--blue)}.fc.blocked{border-top-color:var(--crit)}
.go{margin:12px 0 0}
.btn{font:inherit;font-size:14px;padding:4px 12px;min-height:32px;border:1px solid var(--ink2);border-radius:6px;background:var(--sf);color:var(--ink);cursor:pointer;text-align:left}
.btn.main{background:var(--ink);color:var(--bg);border-color:var(--ink)}.btn.harsh{border:2px solid var(--crit)}
.btn.pick[aria-pressed=true]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink);background:var(--tag)}.btn[aria-disabled=true]{opacity:.55;cursor:progress}[data-unsure] .btn[aria-disabled=true]{cursor:not-allowed}
.acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}.mine li>.acts,.mine li>.pad{grid-column:2/-1;margin-top:4px}.mine li:has(>.acts)>:first-child{grid-row:1/3}.win .acts small{padding-left:0}.win .btn{white-space:nowrap}.win .one:has(.acts)+.one{margin-top:16px}
.sent{font-size:13px;font-weight:600}.said{margin:0;font-size:13px;font-weight:600;flex-basis:100%}.said:empty,.sent:empty{display:none}
.etc>summary{font-size:13px;color:var(--ink2);text-decoration:underline;padding:6px 0}.etc>summary::after{content:"더 보기"}.etc[open]>summary::after{content:"접기"}.etc[open]{flex-basis:100%}.etc .btn{margin:4px 8px 0 0}
.pad{max-width:720px;padding:16px;border:1px solid var(--base);border-radius:8px;background:var(--bg)}.pad+.pad{margin-top:8px}.pad h4{font-size:14px;margin:0 0 8px}.pad .said{margin-top:8px}.pad .hint{margin:4px 0 0}.pad .to{margin:0 0 8px;font-size:14px}
.pad label{display:block;font-size:14px;margin-top:8px}.pad fieldset{border:0;margin:0;padding:0}.pad legend{padding:0;font-size:14px;font-weight:600}.pad fieldset label{margin-top:4px}
.pad textarea{display:block;width:100%;margin-top:4px;padding:8px 12px;font:inherit;color:var(--ink);background:var(--sf);border:1px solid var(--ink2);border-radius:6px;resize:vertical}
#lost{margin-top:12px;border-color:var(--warn)}.picks{display:grid;gap:8px;margin-top:8px}.row{display:flex;gap:8px;margin-top:12px}.ways{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.pads:not(:has(.pad:not([hidden]))){display:none}.pads td{border-top:0;padding-top:0}.pads .pad{position:sticky;left:16px;max-width:min(720px,calc(100vw - 80px))}
.loose li{min-width:0}.loose li:has(.pad:not([hidden])){flex-basis:100%}.loose .pad{margin-top:8px}.loose li .dot{margin-left:4px;margin-right:4px}
[hidden]{display:none!important}
@media (max-width:1100px){table{min-width:740px}th,td{padding:12px 8px}.gh div{left:8px}.win,.bar{width:130px}.step{width:100px}.when{white-space:normal}.mine li{grid-template-columns:minmax(0,1fr)}.mine li>.acts,.mine li>.pad{grid-column:1}.mine li:has(>.acts)>:first-child{grid-row:auto}.where span{display:inline;margin-right:12px}}
@media (max-width:640px){.ways{grid-template-columns:1fr}main{padding:16px}}
`;

/**
 * 보드 자료 -> HTML 한 장. 트랙은 받은 순서대로 보인다. unread: { windows, records } 가운데 읽지 못한 것이 있으면 true.
 * live: 버튼을 넣는 화면이면 { token }. token 은 그 화면에만 들어간다. 파일로 쓰는 화면은 null 이다. liveUrl: 버튼이 되는 주소. 버튼이 없는 화면에 링크로 보인다.
 */
export function renderBoard(data, { live = null, liveUrl = null } = {}) {
  const { workspace, generatedAt, intervalSec, notices, turns, tracks, looseWindows, issues, unread } = data;
  const now = new Date(generatedAt);
  const names = new Map(tracks.map((t) => [t.id, labelOf(t)]));
  let count = 0;
  const context = { now, unread, nameOf: (id) => names.get(id) ?? id, board: data, live: Boolean(live), nextId: () => `pad${count += 1}` };
  const url = live ? null : safeUrl(liveUrl);
  const head = headState({ generatedAt, intervalSec, now: now.getTime() });
  const chip = (id, label) => `<button type="button" class="chip" data-f="${esc(id)}" data-key="${esc(`chip:${id}`)}" aria-pressed="${id === ''}">${esc(label)}</button>`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>작업 보드 · ${esc(workspace)}</title>
<style>${STYLE}</style><script>${HIDE_UNTIL_RESTORED}</script></head><body data-generated-at="${esc(generatedAt)}" data-interval="${esc(intervalSec)}"${live ? ` data-token="${esc(live.token)}"` : ''}><main>
<h1>작업 보드 <small>${esc(workspace)}</small></h1>
<p class="lead${head.stale ? ' stale' : ''}" id="head" role="status">${esc(head.text)}</p>${url ? `<p class="go">버튼을 쓰려면 이 주소로 여세요: <a href="${esc(url)}" data-key="live">${esc(url)}</a></p>` : ''}
${notices.length > 0 ? `<ul class="notice">${notices.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${live ? LOST : ''}${turnSection(turns, context)}
<div class="chips" role="group" aria-label="작업 골라 보기">${chip('', '전체')}${tracks.map((t) => chip(t.id, labelOf(t))).join('')}</div>
${trackSection(tracks, looseWindows, context)}
${taskSection(tracks, context)}
${issueSection(issues, context)}
${flowSection(tracks, context)}
</main><script>
${IN_BROWSER.map(String).join('\n')}
runBoard();
</script></body></html>
`;
}
