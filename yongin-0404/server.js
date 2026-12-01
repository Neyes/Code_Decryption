'use strict';

/*
 * 용인고 야자실 괴담: 04:04 단톡방 — 서버 (Express + Socket.io)
 *
 * - 방 만들기/참여, 공포도 설정, 테스트 모드
 * - 다섯 대의 폰(윤서하·담임·경비·방송부장·행정실)을 인원수에 맞춰 분배 (5명 미만이면 병합)
 * - 퍼즐 정답 판정, 힌트(1분 차감), 남은 시간(= 배터리)
 * - 공포 연출 감독: 도플갱어, 글리치, 발소리, 정전, 학교 방송, 갑툭튀, 전화
 * - 정답과 잠긴 내용은 서버에만 있고, 각자에게는 자기 폰에서 열린 내용만 보냅니다.
 */

const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const SC = require('./scenario');

const PORT = Number(process.env.PORT) || 3000;
const LIMIT_MS = (Number(process.env.GAME_MINUTES) || 60) * 60 * 1000;
const HINT_COST_MS = 60 * 1000;
const MIN_PLAYERS = 3;
const MAX_PLAYERS = 5;
const RING_MS = 25000;
const LOBBY_GRACE_MS = 15000;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const MAX_HISTORY = 300;
const FEAR = {
  1: { name: '약', interval: 50000, scares: 0, blackout: false, anon: false },
  2: { name: '중', interval: 35000, scares: 1, blackout: true, anon: true },
  3: { name: '강', interval: 25000, scares: 3, blackout: true, anon: true }
};
const EVENT_OVERRIDE = Number(process.env.EVENT_INTERVAL_MS) || 0; // 테스트용: 공포 이벤트 주기 강제

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));
const rooms = new Map();
app.get('/healthz', (req, res) => res.json({ ok: true, rooms: rooms.size }));
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 2e4 });

/* ------------------------------------------------------------------ */
/* 도우미                                                              */
/* ------------------------------------------------------------------ */
const uid = () => crypto.randomBytes(6).toString('hex');
const pick = (arr) => arr[crypto.randomInt(arr.length)];
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function weighted(list) { const total = list.reduce((a, x) => a + x[1], 0); let r = Math.random() * total; for (const [k, w] of list) { r -= w; if (r <= 0) return k; } return list[0][0]; }
const INVISIBLE_RANGES = [[0x00, 0x09], [0x0b, 0x1f], [0x7f, 0x7f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff]];
function stripInvisible(str) { let out = ''; for (const ch of str) { const c = ch.codePointAt(0); if (!INVISIBLE_RANGES.some(([a, b]) => c >= a && c <= b)) out += ch; } return out; }
function cleanNickname(raw) { if (typeof raw !== 'string') return ''; return [...stripInvisible(raw).replace(/\n/g, '').replace(/\s+/g, ' ').trim()].slice(0, 10).join(''); }
function cleanText(raw, max) { if (typeof raw !== 'string') return ''; return [...stripInvisible(raw).trim()].slice(0, max).join(''); }
function newCode() { for (let i = 0; i < 300; i++) { const c = String(crypto.randomInt(10000)).padStart(4, '0'); if (!rooms.has(c)) return c; } return null; }
const online = (room) => room.players.filter((p) => p.online);
const holders = (room, phone) => room.players.filter((p) => p.phones.includes(phone));
const emitTo = (players, ev, data) => players.forEach((p) => { if (p.socketId) io.to(p.socketId).emit(ev, data); });

/* ------------------------------------------------------------------ */
/* 상태                                                                */
/* ------------------------------------------------------------------ */
function newRoom(code, host) {
  return { code, hostId: host.id, players: [host], status: 'lobby', fear: 2, testMode: false,
    flags: {}, secret: {}, startedAt: 0, deadline: 0, endedAt: 0, result: null,
    hints: {}, attempts: {}, lockUntil: {}, wrongTotal: 0, hintTotal: 0,
    history: [], npc: {}, vm: {}, photoTurned: false, calls: new Map(), ghosts: 0, scaresUsed: 0, beats: {}, timers: {}, later: [] };
}
function ctxOf(room) {
  return { flags: room.flags, secret: room.secret, players: room.players.map((p) => p.nickname), npc: room.npc, photoTurned: room.photoTurned, vm: room.vm };
}
const isSolved = (room, id) => !!room.flags[id];
function isOpen(room, id) {
  const pz = SC.PUZZLES[id];
  if (!pz || isSolved(room, id)) return false;
  return (pz.needs || []).every((n) => room.flags[n]);
}
function actOf(room) { return room.flags.power ? 3 : SC.PHONES.every((r) => room.flags['lock_' + r]) ? 2 : 1; }

function publicState(room) {
  const progress = SC.PUZZLE_ORDER.map((id) => {
    const pz = SC.PUZZLES[id];
    const solved = isSolved(room, id);
    const open = isOpen(room, id);
    const lvl = room.hints[id] || 0;
    if (!solved && !open) return { id, act: pz.act, status: 'hidden' };
    return { id, act: pz.act, status: solved ? 'solved' : 'open', title: pz.title, phone: pz.phone ? SC.PHONE_META[pz.phone].label : '현관 보안 패널', phoneId: pz.phone || 'panel',
      hintLevel: lvl, hints: pz.hints.slice(0, lvl), think: open ? pz.think : null };
  });
  return {
    code: room.code, hostId: room.hostId, status: room.status, fear: room.fear, fearName: FEAR[room.fear].name, testMode: room.testMode,
    minPlayers: MIN_PLAYERS, maxPlayers: MAX_PLAYERS,
    players: room.players.map((p) => ({ id: p.id, nickname: p.nickname, online: p.online, phones: p.phones.map((r) => SC.PHONE_META[r].label) })),
    act: room.status === 'lobby' ? 0 : actOf(room), progress,
    panel: { on: !!room.flags.power, stage: ['s1', 's2', 's3', 's4'].filter((s) => room.flags[s]).length },
    deadline: room.deadline, serverNow: Date.now(), limit: LIMIT_MS, ghosts: room.ghosts
  };
}
function broadcastState(room) { io.to(room.code).emit('room:state', publicState(room)); }
function pushPhones(room, onlyPhone) {
  const ctx = ctxOf(room);
  room.players.forEach((p) => {
    if (!p.socketId || !p.phones.length) return;
    if (onlyPhone && !p.phones.includes(onlyPhone)) return;
    io.to(p.socketId).emit('phones', { phones: p.phones.map((r) => SC.buildPhone(r, ctx)) });
  });
}
function pushMessage(room, msg) {
  const m = Object.assign({ id: uid(), ts: Date.now() }, msg);
  room.history.push(m);
  if (room.history.length > MAX_HISTORY) room.history.splice(0, room.history.length - MAX_HISTORY);
  io.to(room.code).emit('chat:msg', m);
  return m;
}
const system = (room, text, tone) => pushMessage(room, { type: 'system', text, tone: tone || 'info' });
const fx = (room, kind, data, targets) => { const payload = Object.assign({ kind }, data || {}); if (targets) emitTo(targets, 'fx', payload); else io.to(room.code).emit('fx', payload); };
function later(room, ms, fn) { const t = setTimeout(() => { room.later = room.later.filter((x) => x !== t); if (room.status === 'playing') fn(); }, ms); room.later.push(t); }

/* ------------------------------------------------------------------ */
/* 진행                                                                */
/* ------------------------------------------------------------------ */
function assignPhones(room) {
  const order = shuffle(online(room).slice());
  const phones = shuffle(SC.PHONES.slice());
  room.players.forEach((p) => { p.phones = []; });
  phones.forEach((ph, i) => order[i % order.length].phones.push(ph));
}

function startGame(room, test) {
  stopTimers(room);
  room.status = 'playing';
  room.testMode = !!test;
  room.flags = {}; room.hints = {}; room.attempts = {}; room.lockUntil = {}; room.npc = {}; room.vm = {};
  room.secret = { cctv: String(crypto.randomInt(100000, 1000000)) };
  room.history = []; room.ghosts = 0; room.scaresUsed = 0; room.beats = {}; room.photoTurned = false;
  room.wrongTotal = 0; room.hintTotal = 0; room.result = null;
  room.startedAt = Date.now(); room.deadline = room.startedAt + LIMIT_MS; room.endedAt = 0;
  room.players = online(room);
  assignPhones(room);
  io.to(room.code).emit('chat:history', []);
  broadcastState(room);
  pushPhones(room);
  fx(room, 'intro');
  system(room, '04:04 · 용인고 단톡방에 ' + room.players.length + '명이 들어왔습니다.');
  system(room, '야자실에서 눈을 떴다. 시계는 04:04에서 멈춰 있고, 책상 서랍마다 내 것이 아닌 폰이 하나씩 들어 있다. 셔터는 05:04에 완전히 잠긴다.');
  room.players.forEach((p) => system(room, p.nickname + ' 서랍: ' + p.phones.map((r) => SC.PHONE_META[r].label).join(', '), 'muted'));
  system(room, '각자 폰의 잠금화면부터 살펴보세요. 내 폰의 비밀번호 힌트는 다른 사람 폰에 있어요. 알림을 눌러 단톡방에 공유할 수 있어요.', 'muted');
  if (room.testMode) system(room, '테스트 모드로 시작했어요. 인원 제한이 없어요.', 'muted');
  const interval = EVENT_OVERRIDE || FEAR[room.fear].interval;
  room.timers.event = setInterval(() => horrorTick(room), interval);
  room.timers.clock = setInterval(() => clockTick(room), 1000);
}

function stopTimers(room) {
  clearInterval(room.timers.event); clearInterval(room.timers.clock);
  room.timers.event = room.timers.clock = undefined;
  room.later.forEach((t) => clearTimeout(t)); room.later = [];
  for (const c of room.calls.values()) clearCall(c);
  room.calls.clear();
}

function endGame(room, result) {
  if (room.status !== 'playing') return;
  room.status = 'ended'; room.result = result; room.endedAt = Date.now();
  stopTimers(room);
  io.to(room.code).emit('game:end', { result, stats: statsOf(room) });
  broadcastState(room);
}
function statsOf(room) {
  return { seconds: Math.round(((room.endedAt || Date.now()) - room.startedAt) / 1000), left: Math.max(0, Math.round((room.deadline - (room.endedAt || Date.now())) / 1000)),
    hints: room.hintTotal, wrong: room.wrongTotal, ghosts: room.ghosts, solved: SC.PUZZLE_ORDER.filter((id) => room.flags[id]).length, total: SC.PUZZLE_ORDER.length,
    players: room.players.map((p) => p.nickname), fear: FEAR[room.fear].name };
}

function clockTick(room) {
  if (room.status !== 'playing') return;
  const left = room.deadline - Date.now();
  if (left <= 0) { endGame(room, 'dead'); return; }
  if (left < 10 * 60 * 1000 && !room.beats.late) { room.beats.late = true; fx(room, 'silence', { ms: 1800 }); later(room, 1900, () => { fx(room, 'pa', { text: SC.PA_LINES.late }); fx(room, 'heartbeat', { on: true }); }); }
}

function penalize(room, ms) { room.deadline -= ms; io.to(room.code).emit('game:time', { deadline: room.deadline, serverNow: Date.now(), penalty: ms }); }

/* 퍼즐이 풀렸을 때의 이야기 전개 */
function onSolved(room, id, player) {
  const pz = SC.PUZZLES[id];
  const who = player ? player.nickname : '누군가';
  if (pz.act === 1) system(room, '[해제] ' + pz.title + ' — ' + who, 'good');
  else if (!pz.panel) system(room, '[해결] ' + pz.title + ' — ' + who, 'good');
  else system(room, '현관 패널 ' + id.slice(1) + '단계 해제 — ' + who, 'good');

  if (id === 'lock_seoha') later(room, 12000, () => startCall(room, 'mom', holders(room, 'seoha').filter((p) => p.online).map((p) => ({ player: p, phone: 'seoha' }))));
  if (pz.act === 1 && actOf(room) === 2 && !room.beats.act2) {
    room.beats.act2 = true;
    later(room, 1500, () => { fx(room, 'silence', { ms: 2600 }); });
    later(room, 4200, () => { fx(room, 'pa', { text: SC.PA_LINES.act2 }); room.ghosts += 1; system(room, '…단톡방 인원이 한 명 늘었다.', 'bad'); });
  }
  if (id === 'radio') {
    later(room, 600, () => { if (FEAR[room.fear].blackout) fx(room, 'blackout', { ms: 7000 }); fx(room, 'whisper', { text: '…유진아… 방송실 와…' }); });
    if (FEAR[room.fear].anon) later(room, 22000, () => { const p = pick(online(room)); if (p) startCall(room, 'anon', [{ player: p, phone: p.phones[0] }]); });
  }
  if (id === 'album') later(room, 45000, () => { room.photoTurned = true; pushPhones(room, 'seoha'); fx(room, 'slam'); });
  if (id === 'cctv') later(room, 1500, () => fx(room, 'footsteps', { near: true }, holders(room, 'guard')));
  if (id === 'power') {
    fx(room, 'flicker');
    if (room.scaresUsed < FEAR[room.fear].scares) { room.scaresUsed += 1; later(room, 2200, () => fx(room, 'jumpscare')); }
    later(room, 4500, () => { fx(room, 'pa', { text: SC.PA_LINES.power }); });
    later(room, 22000, () => startCall(room, 'final', online(room).map((p) => ({ player: p, phone: p.phones[0] }))));
  }
  if (id === 's3') later(room, 800, () => { fx(room, 'slam'); system(room, '…여섯 번째 자리에서 의자를 끄는 소리가 났다.', 'bad'); });
  if (id === 's4') later(room, 1200, () => endGame(room, 'true'));
  broadcastState(room);
  pushPhones(room);
}

/* ------------------------------------------------------------------ */
/* 공포 연출 감독                                                       */
/* ------------------------------------------------------------------ */
function horrorTick(room) {
  if (room.status !== 'playing') return;
  const act = actOf(room);
  const f = FEAR[room.fear];
  const pool = [['ghost', 34], ['glitch', 18], ['footsteps', 16], ['typing', 10], ['slam', 8]];
  if (act >= 2) pool.push(['whisper', 10]);
  if (act >= 2 && f.blackout) pool.push(['blackout', 8]);
  if (act >= 2 && f.scares > room.scaresUsed && room.fear === 3) pool.push(['jumpscare', 4]);
  const kind = weighted(pool);
  const players = online(room);
  if (!players.length) return;
  if (kind === 'ghost') {
    const victim = pick(players);
    room.ghosts += 1;
    const glitchToo = Math.random() < 0.35;
    if (glitchToo) fx(room, 'glitch');
    later(room, glitchToo ? 1600 : 0, () => pushMessage(room, { type: 'chat', fromId: 'ghost-' + victim.id, nickname: victim.nickname, text: pick(SC.GHOST_LINES), ghost: true }));
  } else if (kind === 'typing') {
    fx(room, 'typing', { nickname: pick(players).nickname });
  } else if (kind === 'blackout') {
    fx(room, 'silence', { ms: 1500 });
    later(room, 1500, () => fx(room, 'blackout', { ms: 6000 }));
  } else if (kind === 'jumpscare') {
    room.scaresUsed += 1;
    fx(room, 'silence', { ms: 2200 });
    later(room, 2300, () => fx(room, 'jumpscare', null, [pick(online(room))].filter(Boolean)));
  } else if (kind === 'footsteps') {
    // 분리 연출: 한 사람에게만 발소리가 다가온다
    const target = pick(players);
    fx(room, 'footsteps', { near: Math.random() < 0.5 }, [target]);
  } else fx(room, kind);
}

/* ------------------------------------------------------------------ */
/* 전화                                                                */
/* ------------------------------------------------------------------ */
function startCall(room, key, targets) {
  if (room.status !== 'playing' || !targets.length) return;
  const def = SC.CALLS[key];
  const call = { id: uid(), key, def, targets, phase: 'ringing', transcript: [], choice: null, steps: def.script.slice(), timers: [] };
  room.calls.set(call.id, call);
  emitCall(room, call);
  call.timers.push(setTimeout(() => { if (call.phase === 'ringing') missCall(room, call, 'missed'); }, RING_MS));
}
function callView(call, target) {
  return { id: call.id, from: call.def.from, sub: call.def.sub, phone: target.phone, phoneLabel: SC.PHONE_META[target.phone].label, group: !!call.def.group,
    phase: call.phase, transcript: call.transcript, choice: call.choice, answeredBy: call.answeredBy || null };
}
function emitCall(room, call) { call.targets.forEach((t) => { if (t.player.socketId) io.to(t.player.socketId).emit('call:state', callView(call, t)); }); }
function clearCall(call) { call.timers.forEach((t) => clearTimeout(t)); call.timers = []; }
function missCall(room, call, how) {
  call.phase = how; clearCall(call); emitCall(room, call);
  const phones = [...new Set(call.targets.map((t) => t.phone))];
  phones.forEach((ph) => { (room.vm[ph] = room.vm[ph] || []).push({ id: call.key + '_' + Date.now(), from: call.def.from, text: call.def.voicemail }); });
  phones.forEach((ph) => pushPhones(room, ph));
  room.calls.delete(call.id);
  if (call.key === 'final') system(room, '…모두의 폰에 음성 메시지가 남았다.', 'bad');
}
function runCall(room, call) {
  if (call.phase !== 'active' || room.status !== 'playing') return;
  const step = call.steps.shift();
  if (!step) return endCall(room, call);
  if (step.say || step.sys) {
    call.timers.push(setTimeout(() => { call.transcript.push({ who: step.say ? 'c' : '', text: step.say || step.sys }); emitCall(room, call); runCall(room, call); }, (step.at || 1) * 1000));
  } else if (step.choose) {
    call.choice = step.choose; emitCall(room, call);
    call.waitTimer = setTimeout(() => chooseCall(room, call, step.choose[0][0], null), 25000);
    call.timers.push(call.waitTimer);
  } else if (step.branch) {
    call.steps = (step.branch[call.lastChoice] || []).concat(call.steps); runCall(room, call);
  } else if (step.end) {
    call.timers.push(setTimeout(() => endCall(room, call), (step.at || 1) * 1000));
  }
}
function chooseCall(room, call, key, player) {
  if (!call.choice) return;
  const opt = call.choice.find((o) => o[0] === key); if (!opt) return;
  clearTimeout(call.waitTimer);
  call.choice = null; call.lastChoice = key;
  call.transcript.push({ who: 'me', text: opt[1], by: player ? player.nickname : null });
  emitCall(room, call);
  runCall(room, call);
}
function endCall(room, call) {
  call.phase = 'ended'; clearCall(call); emitCall(room, call); room.calls.delete(call.id);
  if (call.key === 'final') system(room, '…전화가 끊겼다. "셔터 앞에서 내 이름 불러 줘."', 'bad');
  if (call.key === 'anon') fx(room, 'glitch', null, call.targets.map((t) => t.player));
}

/* ------------------------------------------------------------------ */
/* 정답 판정                                                            */
/* ------------------------------------------------------------------ */
function checkAnswer(room, pz, id, raw) {
  const answers = pz.answer || [];
  switch (pz.kind) {
    case 'pin': case 'panel': return answers.includes(String(raw || '').replace(/\D/g, ''));
    case 'pattern': return answers.includes((Array.isArray(raw) ? raw : []).map((n) => Number(n)).filter((n) => n >= 1 && n <= 9).join('-'));
    case 'radio': return answers.includes(Number(raw).toFixed(1));
    case 'direction': return answers.includes(String(raw || '').toUpperCase().replace(/[^UDLR]/g, ''));
    case 'word': return answers.includes((Array.isArray(raw) ? raw.join('') : String(raw || '')).replace(/\s/g, ''));
    case 'otp': return String(raw || '').replace(/\D/g, '') === room.secret.cctv;
    case 'text': case 'name': return answers.includes(cleanText(String(raw || ''), 20).replace(/\s/g, ''));
    case 'newpw': return cleanText(String(raw || ''), 30).length >= 4;
    case 'buttons': return answers.includes((Array.isArray(raw) ? raw.map(String) : []).slice().sort().join(','));
    default: return false;
  }
}

/* ------------------------------------------------------------------ */
/* 공유할 수 있는 단서 찾기                                              */
/* ------------------------------------------------------------------ */
function findShare(node, id, depth) {
  if (!node || typeof node !== 'object' || depth > 8) return null;
  if (Array.isArray(node)) { for (const x of node) { const r = findShare(x, id, depth + 1); if (r) return r; } return null; }
  if (node.id === id && typeof node.share === 'string') return node.share;
  for (const k of Object.keys(node)) { const v = node[k]; if (v && typeof v === 'object') { const r = findShare(v, id, depth + 1); if (r) return r; } }
  return null;
}

/* ------------------------------------------------------------------ */
/* 대기실                                                              */
/* ------------------------------------------------------------------ */
function ensureHost(room) { if (!room.players.find((p) => p.id === room.hostId && p.online)) { const n = room.players.find((p) => p.online); if (n) room.hostId = n.id; } }
function scheduleCleanup(room) {
  clearTimeout(room.timers.cleanup);
  if (room.players.some((p) => p.online)) return;
  room.timers.cleanup = setTimeout(() => { if (room.players.some((p) => p.online)) return; stopTimers(room); rooms.delete(room.code); }, EMPTY_ROOM_TTL_MS);
}
function resetToLobby(room) {
  stopTimers(room);
  room.status = 'lobby'; room.flags = {}; room.history = []; room.result = null;
  room.players = online(room); room.players.forEach((p) => { p.phones = []; });
  ensureHost(room);
  io.to(room.code).emit('chat:history', []);
  broadcastState(room);
}

/* ------------------------------------------------------------------ */
/* 소켓                                                                */
/* ------------------------------------------------------------------ */
io.on('connection', (socket) => {
  const me = { room: null, player: null, rate: [] };
  const ackFn = (ack) => (typeof ack === 'function' ? ack : () => {});
  const limited = () => { const now = Date.now(); me.rate = me.rate.filter((t) => now - t < 4000); if (me.rate.length >= 12) return true; me.rate.push(now); return false; };

  function attach(room, player) {
    me.room = room; me.player = player;
    player.socketId = socket.id; player.online = true;
    clearTimeout(room.timers.cleanup);
    socket.join(room.code);
  }
  function detach() {
    const { room, player } = me; if (!room || !player) return null;
    socket.leave(room.code); me.room = null; me.player = null;
    if (player.socketId === socket.id) { player.socketId = null; player.online = false; }
    return { room, player };
  }
  function leaveCurrent() {
    const out = detach(); if (!out) return;
    const { room, player } = out;
    if (room.status === 'lobby') room.players = room.players.filter((p) => p !== player);
    ensureHost(room); broadcastState(room); scheduleCleanup(room);
  }
  function catchUp(room, player) {
    socket.emit('chat:history', room.history);
    broadcastState(room);
    if (room.status !== 'lobby') {
      socket.emit('phones', { phones: player.phones.map((r) => SC.buildPhone(r, ctxOf(room))) });
      for (const c of room.calls.values()) { const t = c.targets.find((x) => x.player === player); if (t) socket.emit('call:state', callView(c, t)); }
    }
    if (room.status === 'ended') socket.emit('game:end', { result: room.result, stats: statsOf(room) });
  }

  socket.on('room:create', (payload, ack) => {
    ack = ackFn(ack);
    const nickname = cleanNickname(payload && payload.nickname);
    if (!nickname) return ack({ ok: false, error: '닉네임을 입력해 주세요.' });
    if (me.room) leaveCurrent();
    const code = newCode(); if (!code) return ack({ ok: false, error: '방을 만들 수 없어요. 잠시 뒤 다시 시도해 주세요.' });
    const player = { id: uid(), socketId: socket.id, nickname, online: true, phones: [] };
    const room = newRoom(code, player);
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
    const room = rooms.get(code); if (!room) return ack({ ok: false, error: '그런 방이 없어요. 코드를 다시 확인해 주세요.' });
    if (me.room && me.room !== room) leaveCurrent();
    const same = room.players.find((p) => p.nickname === nickname);
    if (same && same.online && same.socketId !== socket.id) return ack({ ok: false, error: '이 방에 같은 닉네임이 있어요. 다른 닉네임을 써 주세요.' });
    if (same) { attach(room, same); ensureHost(room); ack({ ok: true, code, you: same.id, rejoined: true }); catchUp(room, same); return; }
    if (room.status !== 'lobby') return ack({ ok: false, error: '이미 게임이 시작된 방이에요.' });
    if (room.players.length >= MAX_PLAYERS) return ack({ ok: false, error: '방이 꽉 찼어요. (최대 ' + MAX_PLAYERS + '명)' });
    const player = { id: uid(), socketId: socket.id, nickname, online: true, phones: [] };
    room.players.push(player); attach(room, player); ensureHost(room);
    ack({ ok: true, code, you: player.id });
    broadcastState(room);
  });

  socket.on('room:leave', (p, ack) => { leaveCurrent(); ackFn(ack)({ ok: true }); });

  socket.on('room:settings', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.hostId !== player.id || room.status !== 'lobby') return ack({ ok: false });
    const f = Number(payload && payload.fear); if (FEAR[f]) room.fear = f;
    broadcastState(room); ack({ ok: true });
  });

  socket.on('game:start', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player) return ack({ ok: false, error: '방에 먼저 들어가 주세요.' });
    if (room.hostId !== player.id) return ack({ ok: false, error: '방장만 시작할 수 있어요.' });
    if (room.status !== 'lobby') return ack({ ok: false, error: '이미 시작했어요.' });
    const test = !!(payload && payload.test);
    const n = online(room).length;
    if (!test && (n < MIN_PLAYERS || n > MAX_PLAYERS)) return ack({ ok: false, error: MIN_PLAYERS + '~' + MAX_PLAYERS + '명이 모여야 시작할 수 있어요. (지금 ' + n + '명)' });
    startGame(room, test); ack({ ok: true });
  });

  socket.on('game:reset', (p, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.hostId !== player.id) return ack({ ok: false, error: '방장만 할 수 있어요.' });
    if (room.status === 'playing') return ack({ ok: false, error: '게임이 끝난 뒤에 할 수 있어요.' });
    resetToLobby(room); ack({ ok: true });
  });

  socket.on('chat:send', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status === 'lobby') return ack({ ok: false });
    if (limited()) return ack({ ok: false, error: '너무 빨라요. 잠깐만 천천히.' });
    const text = cleanText(payload && payload.text, 200); if (!text) return ack({ ok: false });
    pushMessage(room, { type: 'chat', fromId: player.id, nickname: player.nickname, text });
    ack({ ok: true });
  });

  socket.on('share', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    if (limited()) return ack({ ok: false, error: '너무 빨라요.' });
    const phone = String((payload && payload.phone) || ''); const id = String((payload && payload.id) || '');
    if (!player.phones.includes(phone)) return ack({ ok: false, error: '내 폰에 있는 것만 공유할 수 있어요.' });
    const view = SC.buildPhone(phone, ctxOf(room));
    const text = id === 'medical' ? view.medical.share : findShare(view, id, 0);
    if (!text) return ack({ ok: false, error: '공유할 수 없는 항목이에요.' });
    pushMessage(room, { type: 'clue', fromId: player.id, nickname: player.nickname, text: '[단서 공유] ' + text });
    ack({ ok: true });
  });

  socket.on('puzzle:try', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false, error: '게임 중이 아니에요.' });
    const id = String((payload && payload.id) || ''); const pz = SC.PUZZLES[id];
    if (!pz) return ack({ ok: false, error: '알 수 없는 잠금이에요.' });
    if (isSolved(room, id)) return ack({ ok: true, already: true });
    if (!isOpen(room, id)) return ack({ ok: false, error: pz.panel ? '아직 패널이 이 단계로 넘어가지 않았어요.' : '아직 열 수 없어요.' });
    if (pz.phone && !player.phones.includes(pz.phone)) return ack({ ok: false, error: '이 폰은 다른 사람이 들고 있어요.' });
    if (limited()) return ack({ ok: false, error: '너무 빨라요. 잠깐만요.' });
    const until = room.lockUntil[id] || 0;
    if (Date.now() < until) return ack({ ok: false, lockedUntil: until, error: Math.ceil((until - Date.now()) / 1000) + '초 후에 다시 시도하세요.' });
    if (checkAnswer(room, pz, id, payload && payload.answer)) {
      room.flags[id] = Date.now();
      ack({ ok: true });
      onSolved(room, id, player);
      return;
    }
    room.attempts[id] = (room.attempts[id] || 0) + 1; room.wrongTotal += 1;
    const res = { ok: false, wrong: true, error: '맞지 않아요.' };
    if (pz.penalty) { penalize(room, pz.penalty * 60000); res.error = '틀렸어요. 남은 시간 -' + pz.penalty + '분'; system(room, '[경고] ' + player.nickname + ' · ' + pz.title + ' 오답 (-' + pz.penalty + '분)', 'bad'); fx(room, 'shake'); }
    else if (pz.kind === 'buttons') { penalize(room, 60000); res.error = '차단기 패널이 리셋됐어요. 남은 시간 -1분'; }
    if (pz.act === 1 && room.attempts[id] % 5 === 0) { room.lockUntil[id] = Date.now() + 30000; res.lockedUntil = room.lockUntil[id]; res.error = '암호를 5번 틀렸어요. 30초 후에 다시 시도하세요.'; }
    ack(res);
  });

  socket.on('puzzle:action', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    const id = String((payload && payload.id) || '');
    if (id === 'cctv_req') {
      if (!player.phones.includes('guard') || !room.flags.lock_guard) return ack({ ok: false });
      room.flags.cctv_req = room.flags.cctv_req || Date.now();
      pushPhones(room, 'admin'); pushPhones(room, 'guard');
      emitTo(holders(room, 'admin'), 'notify', { phone: 'admin', app: 'sms', title: '세이프캠', text: '[세이프캠] 관리자 인증번호 [' + room.secret.cctv + ']를 입력하세요. 타인에게 절대 알려주지 마세요.' });
      system(room, '경비 박만석의 폰: "인증번호를 보안 관리자 휴대폰으로 보냈습니다."', 'muted');
      return ack({ ok: true });
    }
    if (id === 'skipname') {
      if (!room.flags.s3 || room.flags.s4) return ack({ ok: false });
      ack({ ok: true }); system(room, player.nickname + '이(가) 이름을 부르지 않고 셔터를 열었다.', 'bad');
      setTimeout(() => endGame(room, 'normal'), 800); return;
    }
    ack({ ok: false });
  });

  socket.on('hint:open', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    const id = String((payload && payload.id) || ''); const pz = SC.PUZZLES[id];
    if (!pz || !isOpen(room, id)) return ack({ ok: false, error: '지금 열 수 있는 힌트가 아니에요.' });
    const lvl = room.hints[id] || 0; if (lvl >= pz.hints.length) return ack({ ok: false });
    room.hints[id] = lvl + 1; room.hintTotal += 1;
    penalize(room, HINT_COST_MS);
    system(room, '[힌트] ' + player.nickname + ' · ' + pz.title + ' ' + (lvl + 1) + '단계 (-1분)', 'muted');
    broadcastState(room); ack({ ok: true });
  });

  socket.on('npc:send', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || room.status !== 'playing') return ack({ ok: false });
    if (limited()) return ack({ ok: false, error: '너무 빨라요.' });
    const phone = String((payload && payload.phone) || ''); const thread = String((payload && payload.thread) || '');
    const key = phone + '/' + thread; const fn = SC.NPC[key];
    if (!fn || !player.phones.includes(phone) || !room.flags['lock_' + phone]) return ack({ ok: false });
    const text = cleanText(payload && payload.text, 120); if (!text) return ack({ ok: false });
    const list = (room.npc[key] = room.npc[key] || []);
    if (list.length > 40) list.splice(0, list.length - 40);
    list.push(['me', text]);
    pushPhones(room, phone);
    emitTo(holders(room, phone), 'npc:typing', { phone, thread });
    later(room, 1800 + Math.random() * 1400, () => { list.push(['them', fn(text)]); pushPhones(room, phone); emitTo(holders(room, phone), 'notify', { phone, app: phone === 'yujin' ? 'talk' : 'sms', title: '', text: '', quiet: true, thread }); });
    ack({ ok: true });
  });

  socket.on('loop:get', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me;
    if (!room || !player || !player.phones.includes('seoha') || !room.flags.lock_seoha) return ack({ ok: false });
    const msgs = room.history.filter((m) => (m.type === 'chat' || m.type === 'clue') && !m.ghost).slice(-8).map((m) => ({ who: m.nickname, text: m.text }));
    msgs.push({ who: '윤서하', text: msgs.length ? '너희도 결국 왔구나. 작년이랑 똑같이.' : '…아무도 안 왔어?' });
    ack({ ok: true, members: room.players.map((p) => p.nickname).concat(['윤서하']), msgs });
  });

  socket.on('call:answer', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me; if (!room || !player) return ack({ ok: false });
    const call = room.calls.get(String((payload && payload.id) || ''));
    if (!call || call.phase !== 'ringing' || !call.targets.some((t) => t.player === player)) return ack({ ok: false });
    call.phase = 'active'; call.answeredBy = player.nickname; clearCall(call);
    emitCall(room, call); runCall(room, call); ack({ ok: true });
  });
  socket.on('call:decline', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me; if (!room || !player) return ack({ ok: false });
    const call = room.calls.get(String((payload && payload.id) || ''));
    if (!call || call.phase !== 'ringing' || !call.targets.some((t) => t.player === player)) return ack({ ok: false });
    missCall(room, call, 'declined'); ack({ ok: true });
  });
  socket.on('call:choose', (payload, ack) => {
    ack = ackFn(ack);
    const { room, player } = me; if (!room || !player) return ack({ ok: false });
    const call = room.calls.get(String((payload && payload.id) || ''));
    if (!call || call.phase !== 'active' || !call.targets.some((t) => t.player === player)) return ack({ ok: false });
    chooseCall(room, call, String((payload && payload.choice) || ''), player); ack({ ok: true });
  });

  socket.on('disconnect', () => {
    const out = detach(); if (!out) return;
    const { room, player } = out;
    ensureHost(room); broadcastState(room);
    if (room.status === 'lobby') setTimeout(() => { if (!player.online && room.status === 'lobby' && rooms.get(room.code) === room) { room.players = room.players.filter((p) => p !== player); ensureHost(room); broadcastState(room); } }, LOBBY_GRACE_MS);
    scheduleCleanup(room);
  });
});

server.listen(PORT, () => {
  console.log('용인고 야자실 괴담: 04:04 단톡방');
  console.log('→ http://localhost:' + PORT);
});
