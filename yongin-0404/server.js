'use strict';

/*
 * 용인고 야자실 괴담: 04:04 단톡방
 * 3~5인 파운드 폰(Found Phone) 공포 방탈출 — Express + Socket.io 서버
 *
 * 서버가 모든 정답과 단서 원문을 갖고 있고, 각 플레이어에게는 배정된 앱의 단서만 보냅니다.
 * 그래서 친구들은 단톡방에서 서로 단서를 공유해야만 셔터를 열 수 있습니다.
 */

const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3000;
const EVENT_INTERVAL_MS = Number(process.env.EVENT_INTERVAL_MS) || 35000; // 공포 이벤트 주기
const DRAIN_INTERVAL_MS = Number(process.env.DRAIN_INTERVAL_MS) || 15000; // 배터리 1% 감소 주기
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 5;
const WRONG_PENALTY = 15;
const LOBBY_GRACE_MS = 15000; // 대기실에서 연결이 끊긴 사람을 지우기까지
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000; // 모두 나간 방을 지우기까지
const MAX_HISTORY = 200;

/* ------------------------------------------------------------------ */
/* 시나리오 데이터                                                      */
/* ------------------------------------------------------------------ */

const ROLES = ['gallery', 'memo', 'recording', 'map', 'sms'];

const ROLE_META = {
  gallery: { app: '갤러리', icon: 'gallery' },
  memo: { app: '메모장', icon: 'memo' },
  recording: { app: '통화녹음', icon: 'recording' },
  map: { app: '학교 지도', icon: 'map' },
  sms: { app: '문자', icon: 'sms' }
};

// 각 역할(앱)의 단서. share 는 [단서 공유] 버튼을 눌렀을 때 단톡방에 올라가는 문장입니다.
const CLUES = {
  gallery: [
    {
      id: 'g_stone',
      kind: 'photo',
      art: 'stone',
      title: '정문 머릿돌',
      meta: '10월 31일 오후 9:12 · 용인고 정문',
      data: { school: '용인고등학교', sub: 'YONGIN HIGH SCHOOL', date: '1984. 3. 5. 개교', motto: '교훈  성실 · 근면 · 창의' },
      share: '갤러리 · 정문 머릿돌 사진 — "용인고등학교 1984. 3. 5. 개교 / 교훈: 성실 · 근면 · 창의"'
    },
    {
      id: 'g_board',
      kind: 'photo',
      art: 'board',
      title: '과학실 칠판',
      meta: '10월 31일 오후 9:47 · 본관 3층 과학실',
      data: { code: '8 - ? - 2 - 6' },
      share: '갤러리 · 본관 3층 과학실 칠판 — 붉은 분필 낙서 "8 - ? - 2 - 6"'
    }
  ],
  memo: [
    {
      id: 'm_formula',
      kind: 'note',
      title: '감독쌤 몰래 적은 거',
      meta: '10월 31일 오후 8:20',
      body: '중앙 현관 보안 셔터 해제 공식\n= (개교연도 뒤 두 자리) + (우리 반 교실 번호)\n\n쌤이 행정실 통화하는 거 몰래 들음. 절대 까먹지 말 것.',
      share: '메모장 · "중앙 현관 보안 셔터 해제 공식 = (개교연도 뒤 두 자리) + (우리 반 교실 번호)"'
    },
    {
      id: 'm_warning',
      kind: 'note',
      title: '(제목 없음)',
      meta: '11월 1일 오전 4:04',
      body: '밤 9시 야자 종료 종이 울린 뒤에도\n교실에 남아있는 6번째 이름을\n믿지 마라.\n\n믿지 마라.\n믿지 마라.',
      share: '메모장 · "밤 9시 야자 종료 종이 울린 뒤에도 교실에 남아있는 6번째 이름을 믿지 마라."'
    }
  ],
  recording: [
    {
      id: 'r_last',
      kind: 'recording',
      title: '마지막 음성 녹음',
      meta: '11월 1일 오전 3:58 · 0:21',
      lines: [
        { t: 0, who: '', text: '(숨소리, 복도를 뛰는 발소리)' },
        { t: 3, who: '목소리', text: '야… 여기 본관 3층 과학실인데 문이 안 열려…' },
        { t: 8, who: '목소리', text: '칠판 두 번째 숫자는 4야.' },
        { t: 12, who: '목소리', text: '그리고 아까 방송실에서 나온 주파수 번호는 108이었어…' },
        { t: 17, who: '', text: '(멀리서 늘어진 종소리… 딩— 동—)' },
        { t: 20, who: '', text: '(녹음 끊김)' }
      ],
      share: '통화녹음 · "본관 3층 과학실인데 문이 안 열려… 칠판 두 번째 숫자는 4야. 그리고 아까 방송실에서 나온 주파수 번호는 108이었어…"'
    }
  ],
  map: [
    {
      id: 'p_route',
      kind: 'map',
      title: '마지막 GPS 이동 경로',
      meta: '11월 1일 오전 3:40 ~ 3:58',
      route: [
        { place: 'gate', label: '정문', time: '03:40' },
        { place: 'office', label: '본관 1층 교무실', time: '03:44' },
        { place: 'science', label: '본관 3층 과학실', time: '03:51' },
        { place: 'basement', label: '지하 기계실', time: '03:58' }
      ],
      share: '학교 지도 · 마지막 GPS 경로 — 정문 → 본관 1층 교무실 → 3층 과학실 → 지하 기계실'
    }
  ],
  sms: [
    {
      id: 's_admin',
      kind: 'sms',
      title: '용인고 행정실',
      meta: '11월 1일 오전 4:01',
      from: '용인고 행정실',
      body: '[용인고 보안시스템]\n야간 셔터 해제 절차:\n1단계(개교연도 4자리)\n-> 2단계(과학실 칠판 4자리)\n-> 3단계(메모장 공식 계산값, 우리 반 교실 번호는 방송실 주파수 108과 같음)',
      share: '문자 · [용인고 보안시스템] 야간 셔터 해제 절차: 1단계(개교연도 4자리) → 2단계(과학실 칠판 4자리) → 3단계(메모장 공식 계산값, 우리 반 교실 번호 = 방송실 주파수 108)'
    },
    {
      id: 's_spam',
      kind: 'sms',
      title: '알 수 없음',
      meta: '11월 1일 오전 4:04',
      from: '발신번호 없음',
      body: '아직 학교야?\n종 쳤는데 왜 안 가?',
      share: '문자 · 발신번호 없음 — "아직 학교야? 종 쳤는데 왜 안 가?"'
    }
  ]
};

const ANSWERS = ['1984', '8426', '192'];
const STAGES = [
  { label: '1단계 보안 코드', len: 4 },
  { label: '2단계 보안 코드', len: 4 },
  { label: '3단계 보안 코드', len: 3 }
];

// 6번째 학생(도플갱어)이 보내는 메시지. 일부는 일부러 틀린 비밀번호를 흘립니다.
const GHOST_LINES = [
  '야 셔터 비번 4444래 빨리 눌러',
  '지금 복도 창문 밖에서 누가 쳐다보고 있어',
  '너 야자 째고 여기 왜 왔어?',
  '3단계는 404래. 행정실 쌤이 그랬어',
  '나 지금 너희 바로 뒤에 있어',
  '과학실 칠판 두 번째 숫자 7 아니었어?',
  '야자 출석부에 우리 이름이 6개야',
  '지하 기계실로 내려와. 거기 문 열려 있어',
  '종 쳤는데 왜 아직 안 가?',
  '단톡방 인원 다시 세 봐',
  '개교연도 1948 아니야?',
  'ㅋㅋㅋㅋㅋㅋㅋㅋㅋ'
];

/* ------------------------------------------------------------------ */
/* 서버                                                                */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));

/** @type {Map<string, Room>} */
const rooms = new Map();

app.get('/healthz', (req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e4 });

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const pick = (arr) => arr[crypto.randomInt(arr.length)];
const uid = () => crypto.randomBytes(6).toString('hex');

function newCode() {
  for (let i = 0; i < 200; i++) {
    const code = String(crypto.randomInt(10000)).padStart(4, '0');
    if (!rooms.has(code)) return code;
  }
  return null;
}

// 제어문자와 보이지 않는 문자(제로폭 공백, 방향 표시 등)를 걸러 냅니다.
const INVISIBLE_RANGES = [[0x00, 0x09], [0x0b, 0x1f], [0x7f, 0x7f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff]];
function stripInvisible(str) {
  let out = '';
  for (const ch of str) { const c = ch.codePointAt(0); if (!INVISIBLE_RANGES.some(([a, b]) => c >= a && c <= b)) out += ch; }
  return out;
}
function cleanNickname(raw) {
  if (typeof raw !== 'string') return '';
  const s = stripInvisible(raw).replace(/\n/g, '').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, 10).join('');
}
function cleanText(raw, max) {
  if (typeof raw !== 'string') return '';
  const s = stripInvisible(raw).trim();
  return [...s].slice(0, max).join('');
}

/**
 * @typedef {{ id: string, socketId: string|null, nickname: string, online: boolean, roles: string[], offlineAt: number }} Player
 * @typedef {{ code: string, hostId: string, players: Player[], status: 'lobby'|'playing'|'ended', testMode: boolean,
 *   stage: number, battery: number, wrong: number, ghosts: number, startedAt: number, endedAt: number,
 *   history: object[], timers: { event?: NodeJS.Timeout, drain?: NodeJS.Timeout, cleanup?: NodeJS.Timeout }, result: string|null }} Room
 */

function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    testMode: room.testMode,
    stage: room.stage,
    stages: STAGES,
    battery: room.battery,
    wrong: room.wrong,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    players: room.players.map((p) => ({ id: p.id, nickname: p.nickname, online: p.online, apps: p.roles.map((r) => ROLE_META[r].app) }))
  };
}
function broadcastState(room) { io.to(room.code).emit('room:state', publicState(room)); }

function pushMessage(room, msg) {
  const m = Object.assign({ id: uid(), ts: Date.now() }, msg);
  room.history.push(m);
  if (room.history.length > MAX_HISTORY) room.history.splice(0, room.history.length - MAX_HISTORY);
  io.to(room.code).emit('chat:msg', m);
  return m;
}
const system = (room, text, tone) => pushMessage(room, { type: 'system', text, tone: tone || 'info' });

function sendRoles(room, player) {
  if (!player.socketId) return;
  const apps = player.roles.map((r) => ({ role: r, app: ROLE_META[r].app, icon: ROLE_META[r].icon, clues: CLUES[r].map(({ share, ...rest }) => rest) }));
  io.to(player.socketId).emit('game:roles', { apps });
}

function assignRoles(room) {
  const online = room.players.filter((p) => p.online);
  const order = shuffle(online.slice());
  const roles = shuffle(ROLES.slice());
  room.players.forEach((p) => { p.roles = []; });
  // 5개 앱을 돌아가며 나눠 줍니다. 5명 미만이면 앞사람들이 앱을 2개씩 받습니다.
  roles.forEach((role, i) => { order[i % order.length].roles.push(role); });
}

function stopTimers(room) {
  clearInterval(room.timers.event);
  clearInterval(room.timers.drain);
  room.timers.event = undefined;
  room.timers.drain = undefined;
}

function setBattery(room, value, reason) {
  room.battery = Math.max(0, Math.min(100, value));
  io.to(room.code).emit('game:battery', { battery: room.battery, reason: reason || 'drain' });
  if (room.battery <= 0 && room.status === 'playing') endGame(room, 'dead');
}

function endGame(room, result) {
  if (room.status !== 'playing') return;
  room.status = 'ended';
  room.result = result;
  room.endedAt = Date.now();
  stopTimers(room);
  const stats = {
    seconds: Math.round((room.endedAt - room.startedAt) / 1000),
    battery: room.battery,
    wrong: room.wrong,
    ghosts: room.ghosts,
    players: room.players.map((p) => p.nickname)
  };
  io.to(room.code).emit('game:end', { result, stats });
  broadcastState(room);
}

function horrorTick(room) {
  if (room.status !== 'playing') return;
  const online = room.players.filter((p) => p.online);
  const r = Math.random();
  const doGhost = online.length > 0 && r < 0.75; // 75%: 도플갱어(이 중 1/3은 글리치 동반)
  const doGlitch = !doGhost || r < 0.25;
  if (doGlitch) io.to(room.code).emit('horror:glitch', { kind: 'bell' });
  if (doGhost) {
    const victim = pick(online);
    room.ghosts += 1;
    const delay = doGlitch ? 1600 : 0;
    setTimeout(() => {
      if (room.status !== 'playing') return;
      // 진짜 플레이어와 완전히 같은 닉네임으로 보냅니다. (ghost 표시는 화면 연출용)
      pushMessage(room, { type: 'chat', fromId: 'ghost-' + victim.id, nickname: victim.nickname, text: pick(GHOST_LINES), ghost: true });
    }, delay);
  }
}

function startGame(room, testMode) {
  room.status = 'playing';
  room.testMode = !!testMode;
  room.stage = 0;
  room.battery = 100;
  room.wrong = 0;
  room.ghosts = 0;
  room.result = null;
  room.startedAt = Date.now();
  room.endedAt = 0;
  room.history = [];
  assignRoles(room);
  io.to(room.code).emit('chat:history', []);
  broadcastState(room);
  room.players.forEach((p) => sendRoles(room, p));
  system(room, '04:04 · 용인고 단톡방에 ' + room.players.filter((p) => p.online).length + '명이 들어왔습니다.');
  system(room, '야자가 끝난 지 7시간. 중앙 현관 셔터가 내려가 있다. 각자 폰에 남은 단서를 단톡방에 공유해서 셔터를 열어야 한다.');
  if (room.testMode) system(room, '테스트 모드: 인원 제한 없이 시작했어요.', 'muted');
  stopTimers(room);
  room.timers.event = setInterval(() => horrorTick(room), EVENT_INTERVAL_MS);
  room.timers.drain = setInterval(() => { if (room.status === 'playing') setBattery(room, room.battery - 1, 'drain'); }, DRAIN_INTERVAL_MS);
}

function resetToLobby(room) {
  stopTimers(room);
  room.status = 'lobby';
  room.stage = 0;
  room.battery = 100;
  room.wrong = 0;
  room.ghosts = 0;
  room.result = null;
  room.history = [];
  // 대기실로 돌아가면 끊긴 사람은 정리합니다.
  room.players = room.players.filter((p) => p.online);
  room.players.forEach((p) => { p.roles = []; });
  ensureHost(room);
  io.to(room.code).emit('chat:history', []);
  broadcastState(room);
}

function ensureHost(room) {
  const host = room.players.find((p) => p.id === room.hostId && p.online);
  if (!host) {
    const next = room.players.find((p) => p.online);
    if (next) room.hostId = next.id;
  }
}

function scheduleCleanup(room) {
  clearTimeout(room.timers.cleanup);
  if (room.players.some((p) => p.online)) return;
  room.timers.cleanup = setTimeout(() => {
    if (room.players.some((p) => p.online)) return;
    stopTimers(room);
    rooms.delete(room.code);
  }, EMPTY_ROOM_TTL_MS);
}

/* ------------------------------------------------------------------ */
/* 소켓 이벤트                                                          */
/* ------------------------------------------------------------------ */

io.on('connection', (socket) => {
  /** @type {{ room: Room|null, player: Player|null, chatTimes: number[] }} */
  const me = { room: null, player: null, chatTimes: [] };
  const ackFn = (ack) => (typeof ack === 'function' ? ack : () => {});

  function attach(room, player) {
    me.room = room;
    me.player = player;
    player.socketId = socket.id;
    player.online = true;
    player.offlineAt = 0;
    clearTimeout(room.timers.cleanup);
    socket.join(room.code);
  }

  function detach() {
    const { room, player } = me;
    if (!room || !player) return;
    socket.leave(room.code);
    me.room = null;
    me.player = null;
    if (player.socketId === socket.id) {
      player.socketId = null;
      player.online = false;
      player.offlineAt = Date.now();
    }
    return { room, player };
  }

  socket.on('room:create', (payload, ack) => {
    ack = ackFn(ack);
    const nickname = cleanNickname(payload && payload.nickname);
    if (!nickname) return ack({ ok: false, error: '닉네임을 입력해 주세요.' });
    if (me.room) leaveCurrent();
    const code = newCode();
    if (!code) return ack({ ok: false, error: '방을 만들 수 없어요. 잠시 뒤 다시 시도해 주세요.' });
    /** @type {Player} */
    const player = { id: uid(), socketId: socket.id, nickname, online: true, roles: [], offlineAt: 0 };
    /** @type {Room} */
    const room = { code, hostId: player.id, players: [player], status: 'lobby', testMode: false, stage: 0, battery: 100, wrong: 0, ghosts: 0, startedAt: 0, endedAt: 0, history: [], timers: {}, result: null };
    rooms.set(code, room);
    attach(room, player);
    ack({ ok: true, code, you: player.id });
    broadcastState(room);
  });

  socket.on('room:join', (payload, ack) => {
    ack = ackFn(ack);
    const nickname = cleanNickname(payload && payload.nickname);
    const code = String((payload && payload.code) || '').replace(/\D/g, '').slice(0, 4);
    if (!nickname) return ack({ ok: false, error: '닉네임을 입력해 주세요.' });
    if (code.length !== 4) return ack({ ok: false, error: '4자리 방 코드를 입력해 주세요.' });
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: '그런 방이 없어요. 코드를 다시 확인해 주세요.' });
    if (me.room && me.room !== room) leaveCurrent();

    const same = room.players.find((p) => p.nickname === nickname);
    if (same && same.online && same.socketId !== socket.id) return ack({ ok: false, error: '이 방에 같은 닉네임이 있어요. 다른 닉네임을 써 주세요.' });
    if (same) {
      // 새로고침·재접속: 같은 닉네임의 끊긴 자리로 돌아옵니다.
      attach(room, same);
      ensureHost(room);
      ack({ ok: true, code, you: same.id, rejoined: true });
      socket.emit('chat:history', room.history);
      broadcastState(room);
      if (room.status !== 'lobby') sendRoles(room, same);
      if (room.status === 'ended') socket.emit('game:end', { result: room.result, stats: { seconds: Math.round((room.endedAt - room.startedAt) / 1000), battery: room.battery, wrong: room.wrong, ghosts: room.ghosts, players: room.players.map((p) => p.nickname) } });
      return;
    }
    if (room.status !== 'lobby') return ack({ ok: false, error: '이미 게임이 시작된 방이에요.' });
    if (room.players.length >= MAX_PLAYERS) return ack({ ok: false, error: '방이 꽉 찼어요. (최대 ' + MAX_PLAYERS + '명)' });
    const player = { id: uid(), socketId: socket.id, nickname, online: true, roles: [], offlineAt: 0 };
    room.players.push(player);
    attach(room, player);
    ensureHost(room);
    ack({ ok: true, code, you: player.id });
    broadcastState(room);
  });

  function leaveCurrent() {
    const out = detach();
    if (!out) return;
    const { room, player } = out;
    if (room.status === 'lobby') room.players = room.players.filter((p) => p !== player);
    ensureHost(room);
    broadcastState(room);
    scheduleCleanup(room);
  }
  socket.on('room:leave', (payload, ack) => { leaveCurrent(); ackFn(ack)({ ok: true }); });

  socket.on('game:start', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player) return ack({ ok: false, error: '방에 먼저 들어가 주세요.' });
    if (room.hostId !== player.id) return ack({ ok: false, error: '방장만 시작할 수 있어요.' });
    if (room.status !== 'lobby') return ack({ ok: false, error: '이미 시작했어요.' });
    const test = !!(payload && payload.test);
    const n = room.players.filter((p) => p.online).length;
    if (!test && (n < MIN_PLAYERS || n > MAX_PLAYERS)) return ack({ ok: false, error: MIN_PLAYERS + '~' + MAX_PLAYERS + '명이 모여야 시작할 수 있어요. (지금 ' + n + '명)' });
    room.players = room.players.filter((p) => p.online);
    startGame(room, test);
    ack({ ok: true });
  });

  socket.on('game:reset', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player) return ack({ ok: false });
    if (room.hostId !== player.id) return ack({ ok: false, error: '방장만 다시 시작할 수 있어요.' });
    if (room.status === 'playing') return ack({ ok: false, error: '게임이 끝난 뒤에 다시 할 수 있어요.' });
    resetToLobby(room);
    ack({ ok: true });
  });

  socket.on('chat:send', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status === 'lobby') return ack({ ok: false });
    const now = Date.now();
    me.chatTimes = me.chatTimes.filter((t) => now - t < 4000);
    if (me.chatTimes.length >= 6) return ack({ ok: false, error: '너무 빨라요. 잠깐만 천천히.' });
    const text = cleanText(payload && payload.text, 200);
    if (!text) return ack({ ok: false });
    me.chatTimes.push(now);
    pushMessage(room, { type: 'chat', fromId: player.id, nickname: player.nickname, text });
    ack({ ok: true });
  });

  socket.on('clue:share', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    const clueId = String((payload && payload.clueId) || '');
    const clue = player.roles.flatMap((r) => CLUES[r]).find((c) => c.id === clueId);
    if (!clue) return ack({ ok: false, error: '내 앱에 있는 단서만 공유할 수 있어요.' });
    pushMessage(room, { type: 'clue', fromId: player.id, nickname: player.nickname, clueId, text: '[단서 공유] ' + clue.share });
    ack({ ok: true });
  });

  socket.on('shutter:submit', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    const code = String((payload && payload.code) || '').replace(/\D/g, '').slice(0, 8);
    const stage = room.stage;
    if (Number(payload && payload.stage) !== stage) return ack({ ok: false, error: '다른 사람이 먼저 단계를 바꿨어요.', stage });
    if (code.length !== STAGES[stage].len) return ack({ ok: false, error: STAGES[stage].len + '자리를 모두 입력해 주세요.' });
    if (code === ANSWERS[stage]) {
      room.stage += 1;
      system(room, '셔터 ' + (stage + 1) + '단계 해제 — ' + player.nickname, 'good');
      io.to(room.code).emit('shutter:update', { stage: room.stage, by: player.nickname, ok: true });
      broadcastState(room);
      ack({ ok: true, stage: room.stage });
      if (room.stage >= STAGES.length) setTimeout(() => endGame(room, 'escape'), 600);
    } else {
      room.wrong += 1;
      system(room, '경고: ' + player.nickname + '의 ' + (stage + 1) + '단계 코드 오류. 배터리 -' + WRONG_PENALTY + '%', 'bad');
      io.to(room.code).emit('shutter:update', { stage, by: player.nickname, ok: false });
      ack({ ok: false, wrong: true, stage });
      setBattery(room, room.battery - WRONG_PENALTY, 'penalty');
    }
  });

  socket.on('disconnect', () => {
    const out = detach();
    if (!out) return;
    const { room, player } = out;
    ensureHost(room);
    broadcastState(room);
    if (room.status === 'lobby') {
      setTimeout(() => {
        if (!player.online && room.status === 'lobby' && rooms.get(room.code) === room) {
          room.players = room.players.filter((p) => p !== player);
          ensureHost(room);
          broadcastState(room);
        }
      }, LOBBY_GRACE_MS);
    }
    scheduleCleanup(room);
  });
});

server.listen(PORT, () => {
  console.log('용인고 야자실 괴담: 04:04 단톡방');
  console.log('→ http://localhost:' + PORT);
});
