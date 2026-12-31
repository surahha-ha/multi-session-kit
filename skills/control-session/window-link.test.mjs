import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inputState, windowLink } from './window-link.mjs';

// herdr 0.9.5 의 `agent read --source visible --ansi` 가 준 Claude Code 2.1 화면에서 필요한 줄만 남긴 것이다
const E = '\x1b[';
const RULE = `${E}0m${E}38;2;138;138;138m${'─'.repeat(40)}${E}0m\r`;
const screenOf = (box, rule = RULE) => `● 끝났습니다.\r\n\r\n${rule}\n${box}\n${RULE}\n  shop-web\r\n  ⏵⏵ auto mode on (shift+tab to cycle)\r\n`;
const EMPTY = {
  '빈 칸': '❯ \r',
  '안내 글': `❯ ${E}0m${E}38;2;95;95;95mTry "create a util logging.py that…"${E}0m\r`,
  '안내 글(어두운 화면)': `❯ ${E}0m${E}2mTry "fix lint errors"${E}0m\r`,
  '일하는 중': `${E}0m${E}38;2;95;95;95m❯ ${E}0m\r`,
  '일하는 중 + 줄 선 글': `${E}0m${E}38;2;95;95;95m❯ Press up to edit queued messages${E}0m\r`,
};
const DRAFT = {
  '한 줄': '❯ 한 줄 쓴 글\r',
  '여러 줄': '❯ 첫 줄\r\n  둘째 줄\r',
  '둘째 줄에만 글': '❯ \r\n  둘째 줄\r',
  '붙여 넣은 긴 글': '❯ [Pasted text #2 +39 lines]\r',
  '명령': `❯ ${E}0m${E}38;2;25;76;248m/compact ${E}0m\r`,
  '명령(어두운 화면)': `❯ ${E}0m${E}38;2;177;185;249m/compact ${E}0m\r`,
  '보낸 뒤 바로 멈춰 돌아온 글': '❯ [작업 보드에서 보냄] 글\r',
  '일하는 중에 쓴 글': `${E}0m${E}38;2;95;95;95m❯ ${E}0m일하는 중에 쓴 글\r`,
};
const SHELL = {
  '셸 + 안내 글': `${E}0m${E}38;2;0;25;180m! ${E}0m${E}38;2;95;95;95mTry "create a util logging.py that…"${E}0m\r`,
  '셸 명령': `${E}0m${E}38;2;0;25;180m! ${E}0mls -la\r`,
};

/**
 * 가짜 herdr. windows: [{ id, pane, status, screen }]. 부른 명령은 calls 에, 창에 들어간 것은 typed 에 남는다.
 * claude: { <세션>: 상태 } 는 `claude agents` 의 상태다. 없으면 idle 이다. on(args, windows): 명령을 받은 때 할 일. 값을 돌려주면 그것이 답이다.
 */
function fake(windows, { claude = {}, on = () => {}, agents, ...more } = {}) {
  const calls = [];
  const herdr = async (args) => {
    calls.push(args);
    const said = await on(args, windows);
    if (said !== undefined) return said;
    if (args[1] === 'list') return JSON.stringify({ result: { agents: windows.map((w) => ({ pane_id: w.pane, agent_status: w.status, state_change_seq: w.seq, agent_session: w.id && { value: w.id } })) } });
    if (args[1] === 'read') return windows.find((w) => w.pane === args[2]).screen ?? screenOf('❯ ');
    return '{"result":{}}';
  };
  const list = agents ?? (async () => windows.map((w) => ({ sessionId: w.id, status: claude[w.id] ?? 'idle' })));
  return { link: windowLink({ herdr, agents: list, stopWaitMs: 5000, pollMs: 5, ...more }), calls, typed: () => calls.filter(([, verb]) => !['list', 'read'].includes(verb)) };
}

const herdrError = (code) => Object.assign(new Error('Command failed'), { code: 1, stderr: `{"error":{"code":"${code}","message":"no"}}\n` });

test('send: 세션 번호가 같은 창에 글을 인자 하나로 넣는다. 일하는 창이면 줄을 선다고 말한다', async () => {
  const text = '[작업 보드에서 보냄] 첫 줄\n"둘째" $HOME `ls` & del %PATH%';
  const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'idle' }, { id: 's-2', pane: 'w1:p2', status: 'working' }], { claude: { 's-2': 'busy' } });
  assert.deepEqual(await link.send('s-1', text), { ok: true, message: '보냈습니다.' });
  assert.deepEqual(await link.send('s-2', text), { ok: true, message: '보냈습니다. 지금 하는 일 다음에 읽습니다.' });
  assert.deepEqual(typed(), [['agent', 'prompt', 'w1:p1', text], ['agent', 'prompt', 'w1:p2', text]]);
});

test('막을 것 2: 창이 없거나, 같은 세션의 창이 둘이거나, 번호의 앞부분만 같으면 아무것도 보내지 않는다', async () => {
  const twins = [{ id: 's-1', pane: 'w1:p1', status: 'working' }, { id: 's-1', pane: 'w1:p2', status: 'working' }];
  const near = [{ id: 's-10', pane: 'w1:p1', status: 'working' }, { id: null, pane: 'w1:p2', status: 'working' }];
  for (const [windows, why] of [[twins, /둘 이상/], [near, /찾지 못해/], [[], /찾지 못해/]]) {
    const { link, typed } = fake(windows, { agents: async () => [{ sessionId: 's-1', status: 'busy' }] });
    for (const go of [() => link.send('s-1', '글'), () => link.stop('s-1'), () => link.focus('s-1')]) {
      const r = await go();
      assert.equal(r.ok, false);
      assert.match(r.message, why);
    }
    assert.deepEqual(typed(), []);
  }
});

test('승인 · 선택 창이 떠 있으면 글도 Esc 도 보내지 않는다. 그 창으로 옮기기는 된다', async () => {
  const cases = [
    { status: 'blocked', claude: 'waiting' },
    { status: 'blocked', claude: 'idle' }, // claude 쪽 상태가 늦다
    { status: 'idle', claude: 'waiting' }, // herdr 가 모르는 선택 창
    { status: 'working', claude: 'waiting' },
  ];
  for (const { status, claude } of cases) {
    const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status }], { claude: { 's-1': claude } });
    for (const r of [await link.send('s-1', '1'), await link.stop('s-1')]) {
      assert.equal(r.ok, false);
      assert.match(r.message, /승인이나 선택 창이 떠 있어 보내지 않았습니다/, `${status}/${claude}`);
    }
    assert.deepEqual(typed(), []);
    assert.equal((await link.focus('s-1')).ok, true);
    assert.deepEqual(typed(), [['agent', 'focus', 'w1:p1']]);
  }
});

test('창의 상태를 모르면 보내지 않는다: herdr 의 unknown, claude agents 실패, 목록에 없는 세션', async () => {
  const window = (status) => [{ id: 's-1', pane: 'w1:p1', status }];
  const cases = [
    [fake(window('unknown')), /상태를 알 수 없어/],
    [fake(window('working'), { agents: async () => { throw new Error('no claude'); } }), /읽지 못해/],
    [fake(window('working'), { agents: async () => [{ sessionId: 's-2', status: 'idle' }] }), /읽지 못해/],
    [fake(window('working'), { on: () => 'not json' }), /herdr 가 답하지 않아/],
  ];
  for (const [{ link, typed }, why] of cases) {
    for (const r of [await link.send('s-1', '글'), await link.stop('s-1')]) {
      assert.equal(r.ok, false);
      assert.match(r.message, why);
    }
    assert.deepEqual(typed(), []);
  }
});

test('want: 쉬는 창에는 멈춤 글도 Esc 도, 일하는 창에는 다시 시작 글을 보내지 않는다', async () => {
  const idle = fake([{ id: 's-1', pane: 'w1:p1', status: 'done' }]);
  for (const r of [await idle.link.send('s-1', '멈춘다', { want: 'busy' }), await idle.link.stop('s-1')]) assert.match(r.message, /일하는 중이 아니라 보내지 않았습니다/);
  assert.deepEqual(idle.typed(), []);
  const busy = fake([{ id: 's-1', pane: 'w1:p1', status: 'working' }], { claude: { 's-1': 'busy' } });
  assert.match((await busy.link.send('s-1', '이어서 한다', { want: 'idle' })).message, /이미 일하는 중/);
  assert.deepEqual(busy.typed(), []);
});

test('inputState: 흐린 안내 글은 빈 칸이고, 쓴 글은 색이 있어도 쓴 글이다', () => {
  for (const [state, boxes] of Object.entries({ empty: EMPTY, draft: DRAFT, shell: SHELL })) {
    for (const [name, box] of Object.entries(boxes)) assert.equal(inputState(screenOf(box)), state, name);
  }
  const named = `${E}0m${E}38;2;138;138;138m${'─'.repeat(30)} shop ─${E}0m\r`; // `/rename` 한 창은 윗줄에 이름이 있다
  assert.equal(inputState(screenOf('❯ \r', named)), 'empty');
  for (const sgr of ['48;2;232;232;232', '48;2;38;95;95', '1;38;2;0;0;0;48;2;95;95;95', '38;5;15', '4']) assert.equal(inputState(screenOf(`❯ ${E}${sgr}m글${E}0m\r`)), 'draft', sgr); // 바탕색의 숫자는 흐림이 아니다
  for (const sgr of ['90', '38;5;244', '0;2', '48;2;0;0;0;38;2;95;95;95']) assert.equal(inputState(screenOf(`❯ ${E}${sgr}m안내${E}0m\r`)), 'empty', sgr);
  assert.equal(inputState(`! ls\r\n  ⎿  a.txt\r\n${RULE}\n지난 글\r\n${screenOf('❯ \r')}`), 'empty'); // 위쪽의 지난 글은 보지 않는다
  for (const none of ['', '글만 있다\r\n', `${RULE}\n❯ \r\n`, screenOf('  Showing detailed transcript\r'), `${RULE}\n${RULE}\n`]) assert.equal(inputState(none), 'unknown', none);
});

test('막을 것 5: 입력 칸에 쓰다 만 글이 있거나, 셸 명령 상태거나, 칸을 찾지 못하면 어떤 글도 넣지 않는다', async () => {
  const cases = [
    ...Object.values(DRAFT).map((box) => [screenOf(box), /^그 창의 입력 칸에 쓰다 만 글이 있습니다\. 창에서 보내거나 지운 뒤 다시 눌러 주세요\.$/]),
    ...Object.values(SHELL).map((box) => [screenOf(box), /셸 명령 상태/]),
    ['', /입력 칸을 확인하지 못해/],
  ];
  for (const [screen, why] of cases) {
    for (const [status, want] of [['idle', undefined], ['idle', 'idle'], ['working', 'busy']]) { // send · resume · pause
      const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status, screen }]);
      const r = await link.send('s-1', '글', { want });
      assert.equal(r.ok, false);
      assert.match(r.message, why);
      assert.deepEqual(typed(), []);
    }
  }
  const unread = fake([{ id: 's-1', pane: 'w1:p1', status: 'idle' }], { on: ([, verb]) => { if (verb === 'read') throw herdrError('internal'); } });
  assert.match((await unread.link.send('s-1', '글')).message, /입력 칸을 확인하지 못해/);
  assert.deepEqual(unread.typed(), []);
});

test('입력 칸은 색 표시와 함께 읽는다. 안내 글만 있으면 보낸다. 쓰다 만 글이 있어도 stop 은 된다', async () => {
  for (const box of Object.values(EMPTY)) {
    const { link, calls, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'idle', screen: screenOf(box) }]);
    assert.equal((await link.send('s-1', '글')).ok, true, box);
    assert.deepEqual(calls.find(([, verb]) => verb === 'read'), ['agent', 'read', 'w1:p1', '--source', 'visible', '--ansi']);
    assert.equal(typed().length, 1);
  }
  const busy = fake([{ id: 's-1', pane: 'w1:p1', status: 'working', screen: screenOf(DRAFT['한 줄']) }], { on: ([, verb], [w]) => { if (verb === 'send-keys') w.status = 'idle'; } });
  assert.equal((await busy.link.stop('s-1')).ok, true);
});

test('막을 것 3: 시간을 넘기거나 모르는 오류면 보냈는지 알 수 없다고 말하고, 다시 보내지 않는다', async () => {
  const cases = [
    [Object.assign(new Error('timeout'), { killed: true, code: null, stderr: '' }), /^보냈는지 알 수 없습니다\. 창을 확인해 주세요\.$/],
    [herdrError('internal'), /^보냈는지 알 수 없습니다/],
    [herdrError('agent_blocked'), /승인이나 선택 창이 떠 있어 보내지 않았습니다/], // 확인한 뒤에 승인 창이 떴다
    [herdrError('agent_not_found'), /찾지 못해 보내지 않았습니다/],
  ];
  for (const [err, why] of cases) {
    const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'working' }], { on: ([, verb]) => { if (verb === 'prompt' || verb === 'send-keys') throw err; } });
    for (const r of [await link.send('s-1', '글'), await link.stop('s-1')]) {
      assert.equal(r.ok, false);
      assert.match(r.message, why);
      assert.equal(r.unsure, r.message.startsWith('보냈는지') ? true : undefined); // 보내지 않은 것이 분명하면 표시가 없다
    }
    assert.deepEqual(typed().map(([, verb]) => verb), ['prompt', 'send-keys']);
  }
});

test('stop: Esc 바로 앞에서 화면을 읽는다. 입력 칸을 찾지 못하면 보내지 않는다. 셸 명령 상태여도 된다', async () => {
  const stopIn = (screen, on) => {
    const it = fake([{ id: 's-1', pane: 'w1:p1', status: 'working', screen }], { on: on ?? (([, verb], [w]) => { if (verb === 'send-keys') w.status = 'idle'; }) });
    return it.link.stop('s-1').then((r) => ({ ...it, r }));
  };
  const asking = await stopIn('Do you want to proceed?\r\n ❯ 1. Yes\r\n   2. No\r\n'); // 상태를 읽은 뒤에 승인 창이 떴다
  assert.deepEqual([asking.r.ok, asking.r.message], [false, '그 창의 입력 칸을 확인하지 못해 보내지 않았습니다. 창을 확인해 주세요.']);
  assert.deepEqual(asking.typed(), []);
  const failed = await stopIn(undefined, ([, verb]) => { if (verb === 'read') throw herdrError('internal'); });
  assert.deepEqual([failed.r.ok, failed.typed()], [false, []]);
  const shell = await stopIn(screenOf(SHELL['셸 명령']));
  assert.equal(shell.r.ok, true);
  const verbs = shell.calls.map(([, verb]) => verb);
  assert.equal(verbs[verbs.indexOf('send-keys') - 1], 'read');
});

test('stop: Esc 를 한 번 보내고 멈춘 것을 본 뒤에 성공이라 한다. 그때의 번호를 함께 준다', async () => {
  let reads = 0;
  const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'working', seq: 6 }], {
    on: ([, verb], [w]) => { if (verb === 'list' && (reads += 1) === 4) Object.assign(w, { status: 'idle', seq: 7 }); },
  });
  assert.deepEqual(await link.stop('s-1'), { ok: true, message: '멈췄습니다. 뒤에서 돌던 명령이 끝나면 다시 움직일 수 있습니다.', seq: 7 });
  assert.equal(reads, 4);
  assert.deepEqual(typed(), [['agent', 'send-keys', 'w1:p1', 'esc']]);
});

test('stop: 멈춘 것을 보지 못하면 실패라 하고, Esc 를 더 보내지 않는다', async () => {
  const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'working' }], { stopWaitMs: 60 });
  const r = await link.stop('s-1');
  assert.equal(r.ok, false);
  assert.equal(r.message, '멈춘 것을 보지 못했습니다. 기다리던 글이 이어서 실행됐을 수 있습니다. 창을 확인해 주세요.');
  assert.equal(typed().length, 1);
});

test('막을 것 4: 멈춤 둘이 함께 와도 Esc 는 한 번이다', async () => {
  const { link, typed } = fake([{ id: 's-1', pane: 'w1:p1', status: 'working' }], { on: ([, verb], [w]) => { if (verb === 'send-keys') w.status = 'idle'; } });
  const [first, second] = await Promise.all([link.stop('s-1'), link.stop('s-1')]);
  assert.equal(first.ok, true);
  assert.match(second.message, /일하는 중이 아니라/);
  assert.equal(typed().length, 1);
});

test('states: 뒤에서 명령이 도는 쉬는 창은 idle, herdr 가 모르는 선택 창은 dialog 다. 겹친 세션과 상태를 못 읽은 창은 unknown 이다', async () => {
  const windows = [['s-1', 'idle'], ['s-2', 'idle'], ['s-3', 'blocked'], ['s-4', 'working'], ['s-5', 'done'], ['s-6', 'unknown'], ['s-7', 'idle'], ['s-7', 'working'], [null, 'idle']]
    .map(([id, status], i) => ({ id, pane: `w1:p${i}`, status }));
  const { link, typed } = fake(windows, { claude: { 's-1': 'busy', 's-2': 'waiting' } });
  assert.deepEqual((await link.states()).map((w) => `${w.sessionId} ${w.can}`), ['s-1 idle', 's-2 dialog', 's-3 dialog', 's-4 busy', 's-5 idle', 's-6 unknown', 's-7 unknown']);
  assert.deepEqual(typed(), []);
  const one = [{ id: 's-1', pane: 'w1:p1', status: 'idle', seq: 12 }];
  assert.deepEqual(await fake(one).link.states(), [{ sessionId: 's-1', can: 'idle', seq: 12 }]);
  assert.deepEqual(await fake(one, { agents: async () => { throw new Error('no claude'); } }).link.states(), [{ sessionId: 's-1', can: 'unknown' }]);
  assert.deepEqual(await fake(one, { on: () => { throw herdrError('internal'); } }).link.states(), []);
});

test('states · problem: herdr 나 claude 가 매달려 있으면 기다리지 않고, 모른다고 한다', async () => {
  const windows = [{ id: 's-1', pane: 'w1:p1', status: 'idle' }];
  const never = () => new Promise(() => {});
  const stuck = fake(windows, { on: never, lookMs: 30 }).link;
  assert.deepEqual(await stuck.states(), []);
  assert.match(await stuck.problem(), /herdr 가 없거나 답하지 않아 버튼을 숨겼습니다/);
  assert.deepEqual(await fake(windows, { agents: never, lookMs: 30 }).link.states(), [{ sessionId: 's-1', can: 'unknown' }]);
});

test('problem:herdr 가 답하면 null, 없거나 꼴이 다르면 까닭', async () => {
  assert.equal(await fake([]).link.problem(), null);
  for (const on of [() => { throw Object.assign(new Error('spawn herdr'), { code: 'ENOENT' }); }, () => '{"result":{}}']) {
    assert.match(await fake([], { on }).link.problem(), /herdr 가 없거나 답하지 않아 버튼을 숨겼습니다/);
  }
});
