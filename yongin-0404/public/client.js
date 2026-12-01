/* 용인고 야자실 괴담: 04:04 단톡방 — 클라이언트
 * 서버가 보내 주는 상태를 그리기만 합니다. 정답 판정과 단서 배분은 모두 서버가 합니다. */
(() => {
  'use strict';

  /* ================= 도우미 ================= */
  const $ = (s, r) => (r || document).querySelector(s);
  // 다른 플레이어가 보낸 글은 항상 textContent 로만 넣습니다. html 은 이 파일에 직접 쓴 SVG 에만 씁니다.
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) for (const k of Object.keys(props)) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; n.append(c instanceof Node ? c : document.createTextNode(String(c))); }
    return n;
  }
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    sget(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    sdel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  };
  const vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  let uidN = 0;
  const uid = () => 'u' + (++uidN);
  const fmtSec = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  /* ================= 상태 ================= */
  const SESSION = 'yongin-0404-session';
  const S = {
    me: null, nickname: '', code: '', room: null,
    apps: [], view: 'home', sub: null, tab: 0,
    messages: [], unread: 0, ghostAt: 0,
    shutIn: '', shutMsg: '', shutBad: false, shutFlash: '',
    shared: new Set(), ended: null, rec: null,
    sound: store.get('yongin-0404-sound') !== 'off'
  };

  /* ================= 소리 (Web Audio 합성) ================= */
  const A = {
    ctx: null, master: null, echo: null,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp).connect(this.ctx.destination);
        // 복도에 울리는 듯한 메아리
        const d = this.ctx.createDelay(1); d.delayTime.value = 0.31;
        const fb = this.ctx.createGain(); fb.gain.value = 0.42;
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
        d.connect(lp).connect(fb).connect(d); lp.connect(this.master);
        this.echo = d;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    on() { return S.sound && this.ctx && this.ctx.state === 'running'; },
    tone(freq, at, dur, o) {
      o = o || {};
      const c = this.ctx, t = c.currentTime + (at || 0);
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
      if (o.detune) osc.detune.value = o.detune;
      const peak = o.gain == null ? 0.2 : o.gain;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + (o.attack || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master);
      if (o.wet) g.connect(this.echo);
      osc.start(t); osc.stop(t + dur + 0.05);
    },
    noiseBuf(sec, brown) {
      const c = this.ctx, b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
      return b;
    },
    noise(at, dur, o) {
      o = o || {};
      const c = this.ctx, t = c.currentTime + (at || 0);
      const src = c.createBufferSource(); src.buffer = this.noiseBuf(dur + 0.1, o.brown);
      const f = c.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.freq || 400; f.Q.value = o.q || 0.7;
      const g = c.createGain(); const peak = o.gain || 0.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + (o.attack || 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(this.master);
      if (o.trem) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.trem; lg.gain.value = peak * 0.8; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + dur); }
      src.start(t); src.stop(t + dur + 0.05);
    },
    // 딩-동-댕-동이 점점 늘어지고 음이 처지는 학교 종 + 저주파 노이즈
    bell() {
      if (!this.on()) return;
      const notes = [659.25, 523.25, 587.33, 392.0];
      let at = 0.02;
      notes.forEach((f, i) => {
        const dur = 0.7 + i * 0.35;
        const sag = 0.93 - i * 0.04;
        this.tone(f, at, dur + 0.6, { to: f * sag, gain: 0.22, wet: true });
        this.tone(f * 2.01, at, dur, { to: f * 2 * sag * 0.97, gain: 0.05, type: 'triangle', wet: true });
        this.tone(f * 0.5, at, dur + 0.4, { to: f * 0.5 * sag, gain: 0.08, detune: -35 });
        at += dur * 0.85;
      });
      this.noise(0, at + 1.2, { brown: true, freq: 110, gain: 0.5, attack: 0.3, trem: 3.3 });
      this.tone(38, 0, at + 1.2, { gain: 0.25, attack: 0.4 });
    },
    ghost() { if (!this.on()) return; this.tone(880, 0, 0.5, { to: 610, gain: 0.08, detune: 18, wet: true }); this.tone(884, 0.02, 0.5, { to: 600, gain: 0.06, detune: -22 }); },
    notify() { if (!this.on()) return; this.tone(1320, 0, 0.12, { gain: 0.06 }); this.tone(990, 0.09, 0.14, { gain: 0.05 }); },
    key() { if (!this.on()) return; this.tone(1600, 0, 0.04, { gain: 0.05, type: 'square' }); },
    good() { if (!this.on()) return; [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, i * 0.09, 0.35, { gain: 0.12, wet: true })); },
    bad() { if (!this.on()) return; this.tone(110, 0, 0.55, { gain: 0.18, type: 'square' }); this.tone(104, 0, 0.55, { gain: 0.12, type: 'sawtooth' }); },
    shutter() { if (!this.on()) return; this.noise(0, 2.2, { freq: 220, gain: 0.35, trem: 18, attack: 0.2 }); },
    escape() { if (!this.on()) return; this.shutter(); [392, 493.88, 587.33, 783.99].forEach((f, i) => this.tone(f, 2.2 + i * 0.25, 1.6, { gain: 0.1, wet: true })); },
    powerOff() { if (!this.on()) return; this.tone(880, 0, 0.9, { to: 40, gain: 0.2, type: 'sawtooth' }); this.noise(0, 0.8, { filter: 'highpass', freq: 2000, gain: 0.12 }); this.bell(); },
    hiss(dur) { if (!this.on()) return; this.noise(0, dur, { filter: 'bandpass', freq: 3000, q: 0.4, gain: 0.04, attack: 0.2 }); },
    mumble(dur) { if (!this.on()) return; this.noise(0, dur, { filter: 'bandpass', freq: 750, q: 2.5, gain: 0.18, trem: 6.5, attack: 0.05 }); }
  };
  document.addEventListener('pointerdown', () => A.unlock(), { capture: true });
  document.addEventListener('keydown', () => A.unlock(), { capture: true });

  /* ================= 소켓 ================= */
  const socket = io({ transports: ['websocket', 'polling'] });

  function join(code, nickname, silent) {
    socket.emit('room:join', { code, nickname }, (res) => {
      if (!res || !res.ok) {
        if (silent) { store.sdel(SESSION); S.room = null; render(); showErr('lobby', '이전에 있던 방이 사라졌어요. 새로 만들거나 참여해 주세요.'); }
        else showErr('lobby', (res && res.error) || '참여하지 못했어요.');
        return;
      }
      S.me = res.you; S.code = res.code; S.nickname = nickname;
      store.sset(SESSION, { code: res.code, nickname });
      showErr('lobby', '');
    });
  }

  socket.on('connect', () => {
    hideBanner('net');
    const ses = store.sget(SESSION);
    if (ses && ses.code && ses.nickname) join(ses.code, ses.nickname, true);
  });
  socket.on('disconnect', () => { if (S.room) banner('연결이 끊겼어요', '다시 연결하는 중…', null, 'net', true); });

  socket.on('room:state', (st) => {
    const prev = S.room;
    S.room = st;
    if (prev && prev.status !== 'lobby' && st.status === 'lobby') { S.apps = []; S.ended = null; S.view = 'home'; S.sub = null; S.messages = []; S.unread = 0; }
    if (prev && prev.stage !== st.stage) { S.shutIn = ''; }
    render(prev ? prev.status !== st.status : true);
  });
  socket.on('game:roles', (d) => {
    S.apps = Array.isArray(d && d.apps) ? d.apps : [];
    S.tab = 0; S.sub = null; S.shared = new Set(); S.ended = null; S.shutIn = ''; S.shutMsg = '';
    if (S.view !== 'chat') S.view = 'home';
    render(true);
  });
  socket.on('chat:history', (list) => { S.messages = Array.isArray(list) ? list.slice() : []; S.unread = 0; if (S.view === 'chat') renderView(); else updateBadge(); });
  socket.on('chat:msg', (m) => {
    S.messages.push(m);
    if (S.messages.length > 300) S.messages.splice(0, S.messages.length - 300);
    const mine = m.fromId === S.me;
    if (m.ghost) { S.ghostAt = Date.now(); A.ghost(); vibrate([60, 40, 60]); }
    else if (!mine && m.type !== 'system') A.notify();
    if (S.view === 'chat') appendMsg(m);
    else if (!mine) {
      S.unread += 1; updateBadge();
      if (m.type === 'system') banner('용인고 보안시스템', m.text);
      else banner('용인고 단톡방 · ' + m.nickname, m.text, () => go('chat'));
    }
    updateMembers();
  });
  socket.on('game:battery', (d) => {
    if (!S.room) return;
    S.room.battery = d.battery;
    if (d.reason === 'penalty') { shake(); vibrate(200); }
    renderStatus(); renderSide();
  });
  socket.on('shutter:update', (d) => {
    if (!S.room) return;
    if (d.ok) { S.room.stage = d.stage; S.shutIn = ''; S.shutFlash = 'ok'; S.shutMsg = d.by === S.nickname ? (d.stage >= 3 ? '셔터가 올라갑니다…' : d.stage + '단계 해제!') : d.by + '님이 ' + d.stage + '단계를 풀었어요.'; S.shutBad = false; A.good(); }
    else if (d.by !== S.nickname) { S.shutMsg = d.by + '님이 틀린 코드를 눌렀어요. 배터리 -15%'; S.shutBad = true; A.bad(); }
    if (S.view === 'shutter') renderView();
    renderSide();
    setTimeout(() => { S.shutFlash = ''; }, 700);
  });
  socket.on('horror:glitch', () => glitch());
  socket.on('game:end', (d) => {
    S.ended = d;
    if (d.result === 'escape') A.escape(); else A.powerOff();
    renderOverlay();
    renderSide();
  });

  /* ================= 로비 ================= */
  const nickIn = $('#nick'), codeIn = $('#code');
  nickIn.value = store.get('yongin-0404-nick') || '';
  function showErr(where, msg) { const n = $(where === 'room' ? '#room-err' : '#lobby-err'); if (n) n.textContent = msg; }
  function nick() { const v = nickIn.value.trim(); if (v) store.set('yongin-0404-nick', v); return v; }
  $('#btn-create').addEventListener('click', () => {
    const n = nick(); if (!n) { showErr('lobby', '닉네임을 입력해 주세요.'); nickIn.focus(); return; }
    socket.emit('room:create', { nickname: n }, (res) => {
      if (!res || !res.ok) { showErr('lobby', (res && res.error) || '방을 만들지 못했어요.'); return; }
      S.me = res.you; S.code = res.code; S.nickname = n; store.sset(SESSION, { code: res.code, nickname: n }); showErr('lobby', '');
    });
  });
  function tryJoin() {
    const n = nick(); const c = codeIn.value.replace(/\D/g, '');
    if (!n) { showErr('lobby', '닉네임을 입력해 주세요.'); nickIn.focus(); return; }
    if (c.length !== 4) { showErr('lobby', '4자리 방 코드를 입력해 주세요.'); codeIn.focus(); return; }
    join(c, n, false);
  }
  $('#btn-join').addEventListener('click', tryJoin);
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 4); });
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryJoin(); });
  nickIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') (codeIn.value.length === 4 ? tryJoin() : $('#btn-create').click()); });
  $('#btn-leave').addEventListener('click', leave);
  $('#btn-start').addEventListener('click', () => start(false));
  $('#btn-test').addEventListener('click', () => start(true));
  $('#btn-copy').addEventListener('click', () => {
    const code = S.room ? S.room.code : '';
    const done = () => { $('#btn-copy').textContent = '복사했어요'; setTimeout(() => { $('#btn-copy').textContent = '코드 복사'; }, 1500); };
    try { navigator.clipboard.writeText(code).then(done, () => selectCode()); } catch (e) { selectCode(); }
  });
  function selectCode() { const r = document.createRange(); r.selectNodeContents($('#room-code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  function start(test) { socket.emit('game:start', { test }, (res) => { if (!res || !res.ok) showErr('room', (res && res.error) || '시작하지 못했어요.'); else showErr('room', ''); }); }
  function leave() {
    socket.emit('room:leave', {}, () => {});
    store.sdel(SESSION);
    S.room = null; S.apps = []; S.messages = []; S.ended = null; S.view = 'home'; S.sub = null; S.unread = 0;
    render(true);
  }

  /* ================= 화면 전환 ================= */
  let lastScreen = '';
  function render(full) {
    const st = S.room;
    const screen = !st ? 'join' : st.status === 'lobby' ? 'room' : 'game';
    $('#screen-lobby').hidden = screen === 'game';
    $('#screen-game').hidden = screen !== 'game';
    $('#join-card').hidden = screen !== 'join';
    $('#room-card').hidden = screen !== 'room';
    if (screen === 'room') renderRoom();
    if (screen === 'game') {
      renderStatus(); renderSide();
      if (full || lastScreen !== 'game') renderView();
      else if (S.view === 'shutter' || S.view === 'home') renderView();
      renderOverlay();
    }
    lastScreen = screen;
  }
  function renderRoom() {
    const st = S.room;
    $('#room-code').textContent = st.code;
    const online = st.players.filter((p) => p.online).length;
    $('#room-count').textContent = online + ' / ' + st.maxPlayers + '명 · ' + st.minPlayers + '명부터 시작할 수 있어요';
    const list = $('#player-list'); list.replaceChildren();
    for (let i = 0; i < st.maxPlayers; i++) {
      const p = st.players[i];
      if (!p) { list.append(el('li', { class: 'empty' }, '빈자리')); continue; }
      list.append(el('li', { class: p.online ? '' : 'off' }, el('span', { class: 'seat' }, String(i + 1)), el('span', { class: 'nm' }, p.nickname),
        p.id === st.hostId ? el('span', { class: 'tag host' }, '방장') : null, p.id === S.me ? el('span', { class: 'tag me' }, '나') : null, p.online ? null : el('span', { class: 'tag' }, '연결 끊김')));
    }
    const host = st.hostId === S.me;
    $('#host-ctl').hidden = !host;
    $('#wait-msg').hidden = host;
    $('#btn-start').disabled = !(online >= st.minPlayers && online <= st.maxPlayers);
    $('#btn-test').disabled = online < 1;
  }

  /* ================= 폰: 상태바·사이드 ================= */
  function renderStatus() {
    const b = S.room ? S.room.battery : 100;
    const f = $('#batt-fill');
    f.style.transform = 'scaleX(' + Math.max(0.02, b / 100) + ')';
    f.className = b <= 20 ? 'low' : b <= 45 ? 'mid' : '';
    $('#batt-pct').textContent = b + '%';
    $('#batt').setAttribute('aria-label', '배터리 ' + b + '%');
  }
  function renderSide() {
    const st = S.room; if (!st) return;
    $('#side-code').textContent = st.code;
    const lamps = $('#side-lamps'); lamps.replaceChildren();
    for (let i = 0; i < 3; i++) lamps.append(el('span', { class: i < st.stage ? 'on' : i === st.stage && st.status === 'playing' ? 'cur' : '' }, el('i'), (i + 1) + '단계'));
    const sb = $('#side-batt'); sb.style.width = st.battery + '%'; sb.className = st.battery <= 20 ? 'low' : st.battery <= 45 ? 'mid' : '';
    $('#side-batt-txt').textContent = st.battery + '% · 오답 1번에 -15% · 시간이 지나도 줄어요';
    const team = $('#side-team'); team.replaceChildren();
    st.players.forEach((p) => team.append(el('li', { class: p.online ? '' : 'off' }, el('span', null, p.nickname + (p.id === S.me ? ' (나)' : '')), el('span', { class: 'team-apps' }, p.apps.length ? p.apps.join(' · ') : '—'))));
    const sbtn = $('#btn-sound'); sbtn.textContent = S.sound ? '소리 끄기' : '소리 켜기'; sbtn.setAttribute('aria-pressed', S.sound ? 'true' : 'false');
  }
  $('#btn-sound').addEventListener('click', () => { S.sound = !S.sound; store.set('yongin-0404-sound', S.sound ? 'on' : 'off'); if (S.sound) { A.unlock(); A.notify(); } renderSide(); });
  $('#home-btn').addEventListener('click', () => { A.key(); go('home'); });

  function go(view, sub) { S.view = view; S.sub = sub || null; stopRec(); if (view === 'chat') S.unread = 0; renderView(); }

  /* ================= 폰: 앱 화면 ================= */
  const ICONS = {
    chat: '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v10H10l-5 4v-4H4z"/><path d="M8 10h.01M12 10h.01M16 10h.01" stroke-width="2.6"/></svg>',
    clue: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.5"/><path d="M14.6 14.6L20 20"/></svg>',
    shutter: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 8.5h16M4 12h16M4 15.5h16"/><circle cx="12" cy="18" r=".8" fill="#fff"/></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="6" r="2.4"/><circle cx="17.5" cy="18" r="2.4"/><path d="M8.2 10.9l7.1-3.7M8.2 13.1l7.1 3.7"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M3 20l18-8L3 4l2.5 8z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/></svg>'
  };
  const WHISPERS = ['', '', '복도 끝 교실 불이 켜져 있다', '누가 단톡방에 들어왔다', '종이 또 울릴 것 같다', '창문에 손자국이 늘었다'];
  let whisper = '';

  function appbar(title, sub, back) {
    return el('div', { class: 'appbar' }, el('button', { class: 'back', type: 'button', onclick: back || (() => go('home')) }, '‹ ' + (back ? '목록' : '홈')), el('h3', null, title), sub || null);
  }
  function renderView() {
    const v = $('#view');
    v.replaceChildren();
    if (!S.room || S.room.status === 'lobby') return;
    let node;
    switch (S.view) {
      case 'chat': node = viewChat(); break;
      case 'clue': node = viewClue(); break;
      case 'shutter': node = viewShutter(); break;
      case 'share': node = viewShare(); break;
      default: node = viewHome();
    }
    v.append(node);
    if (S.view === 'chat') { const b = $('#chat-body'); if (b) b.scrollTop = b.scrollHeight; }
  }

  function wallSvg() {
    let win = '';
    for (let f = 0; f < 4; f++) for (let w = 0; w < 7; w++) {
      const lit = f === 1 && w === 5;
      win += '<rect x="' + (66 + w * 34) + '" y="' + (420 + f * 44) + '" width="20" height="24" fill="' + (lit ? '#ff3b2f' : '#0d141c') + '"' + (lit ? ' opacity=".85"' : '') + '/>';
    }
    return '<svg viewBox="0 0 360 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03050a"/><stop offset=".6" stop-color="#0c1422"/><stop offset="1" stop-color="#050709"/></linearGradient><radialGradient id="glow" cx=".83" cy=".6" r=".3"><stop offset="0" stop-color="#ff3b2f" stop-opacity=".25"/><stop offset="1" stop-color="#ff3b2f" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="360" height="760" fill="url(#sky)"/><circle cx="290" cy="110" r="26" fill="#cfd6dc" opacity=".14"/><circle cx="298" cy="104" r="24" fill="#05080d"/>' +
      '<rect x="40" y="380" width="290" height="230" fill="#070b10"/><rect x="40" y="372" width="290" height="10" fill="#0b1118"/>' + win +
      '<text x="185" y="402" text-anchor="middle" font-size="10" fill="#1c2733" font-family="sans-serif" letter-spacing="3">YONGIN HIGH SCHOOL</text>' +
      '<rect width="360" height="760" fill="url(#glow)"/><path d="M0 610h360v150H0z" fill="#040608"/>' +
      '<g stroke="#11171e" stroke-width="3"><path d="M0 640h360"/><path d="M20 610v60M60 610v60M100 610v60M140 610v60M220 610v60M260 610v60M300 610v60M340 610v60"/></g></svg>';
  }
  function viewHome() {
    const apps = [
      { id: 'chat', name: '용인고 단톡방', cls: 'chat' },
      { id: 'clue', name: '단서 앱', cls: 'clue' },
      { id: 'shutter', name: '셔터 잠금해제', cls: 'shutter' },
      { id: 'share', name: '단서 공유하기', cls: 'share' }
    ];
    return el('div', { class: 'home scr' },
      el('div', { class: 'wall', html: wallSvg() }),
      el('div', { class: 'home-top' }, el('div', { class: 'big' }, '04:04'), el('div', { class: 'date' }, '11월 1일 · 용인고등학교'), el('div', { class: 'whisper', id: 'whisper' }, whisper)),
      el('div', { class: 'apps' }, apps.map((a) => el('button', { class: 'app', type: 'button', onclick: () => { A.key(); go(a.id); } },
        el('span', { class: 'ico ' + a.cls, html: ICONS[a.cls] }, a.id === 'chat' && S.unread ? el('span', { class: 'badge', id: 'chat-badge' }, S.unread > 99 ? '99+' : String(S.unread)) : null),
        a.name))));
  }
  function updateBadge() {
    if (S.view !== 'home') return;
    const ico = document.querySelector('.ico.chat'); if (!ico) return;
    let b = $('#chat-badge');
    if (!S.unread) { if (b) b.remove(); return; }
    if (!b) { b = el('span', { class: 'badge', id: 'chat-badge' }); ico.append(b); }
    b.textContent = S.unread > 99 ? '99+' : String(S.unread);
  }

  /* --- 단톡방 --- */
  function memberCount() {
    const n = S.room ? S.room.players.filter((p) => p.online).length : 0;
    return Date.now() - S.ghostAt < 5000 ? n + 1 : n;
  }
  function updateMembers() {
    const m = $('#members'); if (!m) return;
    const wrong = Date.now() - S.ghostAt < 5000;
    m.textContent = memberCount() + '명';
    m.classList.toggle('wrong', wrong);
    if (wrong) setTimeout(updateMembers, 5100);
  }
  function msgNode(m) {
    if (m.type === 'system') return el('div', { class: 'sys ' + (m.tone || '') }, m.text);
    const mine = m.fromId === S.me;
    return el('div', { class: 'msg' + (mine ? ' me' : '') + (m.type === 'clue' ? ' clue' : '') },
      el('span', { class: 'who' }, m.nickname), el('div', { class: 'bub' }, m.text), el('span', { class: 't' }, '04:04'));
  }
  function appendMsg(m) {
    const b = $('#chat-body'); if (!b) return;
    const near = b.scrollHeight - b.scrollTop - b.clientHeight < 120;
    b.append(msgNode(m));
    if (near || m.fromId === S.me) b.scrollTop = b.scrollHeight;
  }
  function viewChat() {
    S.unread = 0;
    const input = el('input', { id: 'chat-in', maxlength: '200', autocomplete: 'off', placeholder: '메시지 보내기', 'aria-label': '메시지' });
    const send = () => {
      const t = input.value.trim(); if (!t) return;
      socket.emit('chat:send', { text: t }, (res) => { if (res && res.error) banner('전송 실패', res.error); });
      input.value = ''; input.focus();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
    const node = el('div', { class: 'scr' },
      appbar('용인고 단톡방', el('span', { class: 'members', id: 'members' }, memberCount() + '명')),
      el('div', { class: 'body chat-body', id: 'chat-body', 'aria-live': 'polite' }, S.messages.map(msgNode)),
      el('div', { class: 'inputbar' }, input, el('button', { type: 'button', 'aria-label': '보내기', onclick: send, html: ICONS.send })));
    setTimeout(() => { updateMembers(); if (window.matchMedia('(pointer: fine)').matches) input.focus(); }, 0);
    return node;
  }

  /* --- 단서 앱 --- */
  function stoneSvg(d) {
    const id = uid();
    let specks = '';
    for (let i = 0; i < 70; i++) specks += '<circle cx="' + (46 + Math.random() * 210) + '" cy="' + (120 + Math.random() * 205) + '" r="' + (Math.random() * 1.3 + .3).toFixed(2) + '" fill="' + (Math.random() > .5 ? '#a9a8a0' : '#3d3c37') + '" opacity=".6"/>';
    const t = (y, size, txt, extra) => '<text x="150" y="' + (y + 1) + '" text-anchor="middle" font-size="' + size + '" fill="#bdbcb3" opacity=".5" ' + (extra || '') + '>' + txt + '</text><text x="150" y="' + y + '" text-anchor="middle" font-size="' + size + '" fill="#262521" ' + (extra || '') + '>' + txt + '</text>';
    return '<svg viewBox="0 0 300 400" role="img" aria-label="정문 머릿돌 사진"><defs><radialGradient id="f' + id + '" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#3d3c37"/><stop offset="1" stop-color="#030303"/></radialGradient><linearGradient id="g' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f8e86"/><stop offset=".55" stop-color="#6d6c66"/><stop offset="1" stop-color="#47463f"/></linearGradient></defs>' +
      '<rect width="300" height="400" fill="url(#f' + id + ')"/><path d="M0 335h300v65H0z" fill="#0c130a"/><path d="M0 335c40-6 80 4 120-2s90 6 180-2" stroke="#16210f" stroke-width="6" fill="none"/>' +
      '<path d="M40 118L262 108 270 332 30 338z" fill="url(#g' + id + ')" stroke="#22211e" stroke-width="2"/>' + specks +
      t(172, 29, d.school, 'font-weight="700" font-family="serif"') + t(196, 10, d.sub, 'letter-spacing="3" font-family="monospace"') +
      '<path d="M78 214h144" stroke="#2c2b27" stroke-width="1.2"/>' + t(248, 19, d.date, 'font-family="serif"') + t(292, 14, d.motto, 'font-family="serif"') +
      '<rect width="300" height="400" fill="none" stroke="#000" stroke-width="10" opacity=".4"/></svg>';
  }
  function boardSvg(d) {
    const id = uid();
    return '<svg viewBox="0 0 300 400" role="img" aria-label="과학실 칠판 사진"><defs><radialGradient id="b' + id + '" cx=".45" cy=".45" r=".8"><stop offset="0" stop-color="#2f5747"/><stop offset="1" stop-color="#0b1712"/></radialGradient></defs>' +
      '<rect width="300" height="400" fill="#050505"/><rect x="14" y="60" width="272" height="250" fill="#5a3a22"/><rect x="24" y="70" width="252" height="230" fill="url(#b' + id + ')"/>' +
      '<g fill="#cfe0d6" opacity=".22" font-family="serif" font-size="13"><text x="38" y="98">E = mc²</text><text x="170" y="112">H₂O → H⁺ + OH⁻</text><text x="40" y="282">F = ma</text><text x="190" y="270">v = λf</text></g>' +
      '<path d="M40 120c40 10 90-8 140 4" stroke="#cfe0d6" stroke-width="8" opacity=".06" fill="none"/>' +
      '<text x="150" y="205" text-anchor="middle" font-size="40" font-weight="700" fill="#e2463a" font-family="monospace" transform="rotate(-4 150 200)" opacity=".92">' + d.code.replace(/</g, '&lt;') + '</text>' +
      '<text x="153" y="207" text-anchor="middle" font-size="40" font-weight="700" fill="none" stroke="#ff7b6e" stroke-width=".6" font-family="monospace" transform="rotate(-4 150 200)" opacity=".5">' + d.code.replace(/</g, '&lt;') + '</text>' +
      '<rect x="20" y="300" width="260" height="10" fill="#3d2816"/><rect x="200" y="294" width="26" height="8" rx="2" fill="#e2463a"/><rect x="60" y="295" width="20" height="7" rx="2" fill="#d8d8d0"/>' +
      '<text x="150" y="352" text-anchor="middle" font-size="12" fill="#5b6168" font-family="sans-serif">본관 3F 과학실</text></svg>';
  }
  const PLACE = { gate: [150, 318], office: [96, 132], science: [196, 104], basement: [152, 178] };
  function mapSvg(route) {
    const pts = route.map((r) => PLACE[r.place] || [150, 150]);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
    let marks = '';
    pts.forEach((p, i) => { marks += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="9" fill="#d2322d" stroke="#fff" stroke-width="1.5"/><text x="' + p[0] + '" y="' + (p[1] + 4) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="sans-serif">' + (i + 1) + '</text>'; });
    return '<svg viewBox="0 0 300 340" role="img" aria-label="용인고 교내 배치도와 GPS 경로"><rect width="300" height="340" fill="#0c1218"/>' +
      '<g font-family="sans-serif" font-size="10.5" fill="#9fb0bf">' +
      '<rect x="20" y="190" width="150" height="100" rx="40" fill="#14241a" stroke="#244531" stroke-width="2"/><rect x="40" y="208" width="110" height="64" rx="30" fill="none" stroke="#2f5a3f" stroke-dasharray="4 4"/><text x="95" y="244" text-anchor="middle">운동장</text>' +
      '<rect x="60" y="80" width="180" height="70" fill="#1a222c" stroke="#3a4757" stroke-width="2"/><text x="150" y="72" text-anchor="middle" fill="#cfd8e1">본관 (1~4층)</text>' +
      '<text x="96" y="160" text-anchor="middle" font-size="9">1F 교무실</text><text x="196" y="132" text-anchor="middle" font-size="9">3F 과학실</text>' +
      '<rect x="252" y="80" width="36" height="110" fill="#1a222c" stroke="#3a4757" stroke-width="2"/><text x="270" y="200" text-anchor="middle">별관</text>' +
      '<rect x="190" y="220" width="90" height="56" fill="#1d1f2a" stroke="#3d4058" stroke-width="2"/><text x="235" y="252" text-anchor="middle">급식실</text>' +
      '<rect x="116" y="168" width="72" height="22" rx="4" fill="none" stroke="#7a2b26" stroke-dasharray="3 3"/><text x="152" y="200" text-anchor="middle" font-size="9" fill="#e58a80">B1 지하 기계실</text>' +
      '<rect x="120" y="306" width="60" height="18" fill="#1a222c" stroke="#3a4757"/><text x="150" y="336" text-anchor="middle" fill="#cfd8e1">정문</text>' +
      '</g><path d="' + path + '" fill="none" stroke="#ff4a3d" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"><animate attributeName="stroke-dashoffset" from="22" to="0" dur="1s" repeatCount="indefinite"/></path>' + marks + '</svg>';
  }

  function viewClue() {
    if (!S.apps.length) return el('div', { class: 'scr' }, appbar('단서 앱'), el('div', { class: 'body' }, el('p', { class: 'share-help' }, '배정된 앱을 불러오는 중…')));
    const app = S.apps[Math.min(S.tab, S.apps.length - 1)];
    const tabs = S.apps.length > 1 ? el('div', { class: 'tabs', role: 'tablist' }, S.apps.map((a, i) => el('button', { type: 'button', role: 'tab', 'aria-selected': i === S.tab ? 'true' : 'false', onclick: () => { S.tab = i; S.sub = null; stopRec(); renderView(); } }, a.app))) : null;
    const clue = S.sub ? app.clues.find((c) => c.id === S.sub) : null;
    const back = clue ? () => { S.sub = null; stopRec(); renderView(); } : null;
    let body;
    if (app.role === 'gallery') body = clue ? el('div', { class: 'viewer' }, el('div', { class: 'frame', html: clue.art === 'stone' ? stoneSvg(clue.data) : boardSvg(clue.data) }), el('b', null, clue.title), el('div', { class: 'meta' }, clue.meta))
      : el('div', { class: 'cards' }, app.clues.map((c) => el('button', { class: 'photo', type: 'button', onclick: () => { S.sub = c.id; renderView(); } }, el('span', { class: 'frame', html: c.art === 'stone' ? stoneSvg(c.data) : boardSvg(c.data) }), el('b', null, c.title), el('small', null, c.meta))));
    else if (app.role === 'memo') body = clue ? el('div', { class: 'note' + (clue.id === 'm_warning' ? ' creepy' : '') }, el('div', { class: 'meta' }, clue.meta), el('pre', null, clue.body))
      : listOf(app.clues, (c) => c.body.split('\n')[0]);
    else if (app.role === 'recording') body = clue ? recView(clue) : listOf(app.clues, (c) => c.meta);
    else if (app.role === 'map') { const c = app.clues[0]; body = el('div', { class: 'mapwrap' }, el('b', null, c.title), el('div', { html: mapSvg(c.route) }), el('ol', { class: 'route' }, c.route.map((r, i) => el('li', { 'data-n': String(i + 1) }, el('span', { class: 'tm' }, r.time), r.label))), el('p', { class: 'small' }, c.meta)); }
    else if (app.role === 'sms') body = clue ? el('div', null, el('div', { class: 'sms-from' }, clue.from + ' · ' + clue.meta), el('div', { class: 'sms-bub' }, clue.body)) : listOf(app.clues, (c) => c.body.replace(/\n/g, ' '));
    return el('div', { class: 'scr' }, appbar('단서 앱 · ' + app.app, null, back), tabs, el('div', { class: 'body' }, body));
  }
  function listOf(clues, preview) {
    return el('div', { class: 'list' }, clues.map((c) => el('button', { class: 'item', type: 'button', onclick: () => { S.sub = c.id; renderView(); } }, el('b', null, c.title), el('span', null, preview(c)))));
  }

  /* 통화녹음 재생: 서버가 준 대사를 시간에 맞춰 띄우고, 잡음·웅얼거림을 합성합니다. */
  function recView(c) {
    const total = Math.max(...c.lines.map((l) => l.t)) + 1;
    const wave = el('div', { class: 'wave', id: 'wave', 'aria-hidden': 'true' });
    for (let i = 0; i < 40; i++) wave.append(el('i'));
    const lines = el('div', { class: 'lines', id: 'rec-lines', 'aria-live': 'polite' });
    if (S.rec && S.rec.id === c.id && S.rec.done) c.lines.forEach((l) => lines.append(lineNode(l)));
    const btn = el('button', { class: 'play', type: 'button', id: 'rec-play', 'aria-label': '재생', html: ICONS.play, onclick: () => (S.rec && S.rec.timer ? stopRec() : playRec(c, total)) });
    return el('div', { class: 'rec' }, el('b', null, c.title), el('span', { class: 'small' }, c.meta), wave, el('div', { class: 'playrow' }, btn, el('span', { class: 'timecode', id: 'rec-time' }, '0:00 / ' + fmtSec(total))), lines);
  }
  function lineNode(l) { return l.who ? el('p', null, el('b', null, l.who), l.text) : el('p', { class: 'snd' }, l.text); }
  function playRec(c, total) {
    stopRec();
    const t0 = performance.now();
    const shown = new Set();
    const box = $('#rec-lines'); if (box) box.replaceChildren();
    A.hiss(total);
    S.rec = { id: c.id, done: false, timer: setInterval(() => {
      const e = (performance.now() - t0) / 1000;
      const tc = $('#rec-time'); if (tc) tc.textContent = fmtSec(Math.min(total, Math.floor(e))) + ' / ' + fmtSec(total);
      document.querySelectorAll('#wave i').forEach((n) => { n.style.height = (15 + Math.random() * 80) + '%'; });
      c.lines.forEach((l, i) => {
        if (l.t <= e && !shown.has(i)) {
          shown.add(i);
          const b = $('#rec-lines'); if (b) b.append(lineNode(l));
          if (l.who) A.mumble(2.2); else if (/종소리/.test(l.text)) A.bell();
        }
      });
      if (e >= total) { S.rec.done = true; stopRec(true); }
    }, 120) };
    const w = $('#wave'); if (w) w.classList.add('on');
    const b = $('#rec-play'); if (b) { b.innerHTML = ICONS.stop; b.setAttribute('aria-label', '정지'); }
  }
  function stopRec(keep) {
    if (S.rec && S.rec.timer) clearInterval(S.rec.timer);
    if (S.rec) { S.rec.timer = null; if (!keep) S.rec.done = S.rec.done || false; }
    const w = $('#wave'); if (w) { w.classList.remove('on'); w.querySelectorAll('i').forEach((n) => { n.style.height = '20%'; }); }
    const b = $('#rec-play'); if (b) { b.innerHTML = ICONS.play; b.setAttribute('aria-label', '재생'); }
  }

  /* --- 셔터 잠금해제 --- */
  function viewShutter() {
    const st = S.room;
    const stage = Math.min(st.stage, st.stages.length - 1);
    const info = st.stages[stage];
    const done = st.stage >= st.stages.length;
    const lamps = el('div', { class: 'shut-stage' }, st.stages.map((s, i) => el('span', { class: i < st.stage ? 'on' : i === st.stage ? 'cur' : '' }, el('i'), (i + 1) + '단계')));
    const digits = el('div', { class: 'digits' + (S.shutFlash === 'ok' ? ' ok' : S.shutFlash === 'err' ? ' err' : ''), 'aria-label': '입력한 코드 ' + S.shutIn.length + '자리' });
    for (let i = 0; i < info.len; i++) digits.append(el('span', null, S.shutIn[i] || ''));
    const press = (k) => {
      if (done || st.status !== 'playing') return;
      A.key();
      if (k === 'del') S.shutIn = S.shutIn.slice(0, -1);
      else if (k === 'ok') return submit(info.len);
      else if (S.shutIn.length < info.len) S.shutIn += k;
      S.shutMsg = ''; S.shutBad = false;
      renderView();
    };
    const pad = el('div', { class: 'pad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => el('button', { type: 'button', onclick: () => press(k) }, k)),
      el('button', { type: 'button', class: 'del', onclick: () => press('del') }, '지우기'), el('button', { type: 'button', onclick: () => press('0') }, '0'),
      el('button', { type: 'button', class: 'ok', onclick: () => press('ok'), disabled: S.shutIn.length !== info.len || done }, '확인'));
    const raise = Math.round((st.stage / st.stages.length) * 82);
    return el('div', { class: 'scr' }, appbar('셔터 잠금해제', el('span', { class: 'sub' }, 'SECURITY v4.04')),
      el('div', { class: 'shutter-app' },
        el('div', { class: 'door' }, el('div', { class: 'night' }, '정문 밖'), el('div', { class: 'slats', style: 'transform:translateY(-' + raise + '%)' })),
        lamps,
        el('p', { class: 'shut-label' }, done ? '모든 단계 해제' : info.label + ' · ' + info.len + '자리'),
        digits,
        el('p', { class: 'shut-msg' + (S.shutBad ? ' bad' : ''), role: 'status' }, S.shutMsg || (done ? '' : '틀리면 배터리가 15% 줄어요.')),
        pad));
  }
  function submit(len) {
    const st = S.room;
    if (S.shutIn.length !== len) return;
    const code = S.shutIn;
    socket.emit('shutter:submit', { stage: st.stage, code }, (res) => {
      if (res && res.ok) { S.shutIn = ''; return; }
      if (res && res.wrong) { S.shutIn = ''; S.shutFlash = 'err'; S.shutMsg = '코드가 틀렸어요. 배터리 -15%'; S.shutBad = true; A.bad(); shake(); setTimeout(() => { S.shutFlash = ''; }, 500); }
      else if (res && res.error) { S.shutMsg = res.error; S.shutBad = true; S.shutIn = ''; }
      if (S.view === 'shutter') renderView();
    });
  }

  /* --- 단서 공유하기 --- */
  function viewShare() {
    const items = [];
    S.apps.forEach((a) => a.clues.forEach((c) => items.push({ app: a.app, clue: c })));
    return el('div', { class: 'scr' }, appbar('단서 공유하기'),
      el('div', { class: 'body' }, el('p', { class: 'share-help' }, '누르면 단톡방에 “[단서 공유] …” 메시지로 올라가요. 내 폰에만 있는 단서는 공유하지 않으면 아무도 몰라요.'),
        el('div', { class: 'share-list' }, items.map(({ app, clue }) => {
          const done = S.shared.has(clue.id);
          return el('div', { class: 'share-item' + (done ? ' done' : '') }, el('span', { class: 'app-name' }, app), el('b', null, clue.title),
            el('button', { class: 'btn sm', type: 'button', onclick: () => shareClue(clue.id) }, done ? '공유함 · 다시 보내기' : '단톡방에 공유'));
        }))));
  }
  function shareClue(id) {
    socket.emit('clue:share', { clueId: id }, (res) => {
      if (res && res.ok) { S.shared.add(id); A.notify(); banner('단서 공유', '단톡방에 올렸어요.', () => go('chat')); if (S.view === 'share') renderView(); }
      else banner('공유 실패', (res && res.error) || '다시 시도해 주세요.');
    });
  }

  /* ================= 연출 ================= */
  let bannerTimer = null, bannerKey = '';
  function banner(title, text, onClick, key, sticky) {
    const b = $('#banner');
    b.replaceChildren(el('b', null, title), el('span', null, text));
    b.onclick = onClick ? () => { b.hidden = true; onClick(); } : null;
    b.style.cursor = onClick ? 'pointer' : 'default';
    b.hidden = false; bannerKey = key || '';
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(bannerTimer);
    if (!sticky) bannerTimer = setTimeout(() => { b.hidden = true; }, 3200);
  }
  function hideBanner(key) { if (bannerKey === key) { $('#banner').hidden = true; bannerKey = ''; } }
  function shake() { const p = $('#phone'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); }
  function glitch() {
    const g = $('#glass');
    g.classList.remove('glitching'); void g.offsetWidth; g.classList.add('glitching');
    setTimeout(() => g.classList.remove('glitching'), 1500);
    A.bell(); vibrate([120, 60, 120, 60, 300]);
    whisper = WHISPERS[Math.floor(Math.random() * WHISPERS.length)];
    const w = $('#whisper'); if (w) w.textContent = whisper;
  }

  /* ================= 엔딩 ================= */
  function renderOverlay() {
    const ov = $('#overlay');
    if (!S.ended || !S.room || S.room.status !== 'ended') { ov.hidden = true; ov.replaceChildren(); return; }
    if (!ov.hidden && ov.dataset.result === S.ended.result) { renderEndActs(); return; }
    const { result, stats } = S.ended;
    ov.dataset.result = result;
    ov.className = 'overlay ' + (result === 'escape' ? 'escape' : 'dead');
    const statBox = el('div', { class: 'stats' },
      el('div', null, el('b', null, fmtSec(stats.seconds)), '걸린 시간'), el('div', null, el('b', null, stats.battery + '%'), '남은 배터리'),
      el('div', null, el('b', null, String(stats.wrong)), '오답'), el('div', null, el('b', null, String(stats.ghosts)), '6번째 메시지'));
    if (result === 'escape') {
      ov.replaceChildren(el('div', { class: 'gate', 'aria-hidden': 'true' }), el('h2', null, '중앙 현관 셔터가 열렸다'),
        el('p', null, '용인고 정문을 빠져나왔다. 새벽 공기가 차갑다.'), statBox,
        stats.ghosts ? el('p', { class: 'twist' }, '…그런데 단톡방 인원은 아직 ' + (stats.players.length + 1) + '명이다.') : null,
        el('div', { class: 'acts', id: 'end-acts' }));
    } else {
      ov.replaceChildren(el('h2', null, '영원히 용인고 야자실에 갇혔습니다'),
        el('p', null, '배터리가 다 됐다. 화면이 꺼지기 직전, 단톡방에 내 이름으로 메시지가 하나 더 올라왔다.'), statBox,
        el('div', { class: 'acts', id: 'end-acts' }));
    }
    ov.hidden = false;
    renderEndActs();
  }
  function renderEndActs() {
    const box = $('#end-acts'); if (!box) return;
    const host = S.room && S.room.hostId === S.me;
    box.replaceChildren(
      host ? el('button', { class: 'btn primary', type: 'button', onclick: () => socket.emit('game:reset', {}, () => {}) }, '대기실로 돌아가기') : el('p', { class: 'small' }, '방장이 대기실로 돌아가면 같이 이동해요.'),
      el('button', { class: 'btn ghost', type: 'button', onclick: leave }, '방 나가기'));
  }

  render(true);
})();
