/* 용인고 야자실 괴담: 04:04 단톡방 — 클라이언트
 * 서버가 보내 주는 상태(방·폰·전화·연출)를 그리기만 합니다. 정답 판정은 모두 서버가 합니다. */
(() => {
  'use strict';
  const Sfx = window.Sfx, Art = window.Art;

  /* ================= 도우미 ================= */
  const $ = (s, r) => (r || document).querySelector(s);
  // 다른 사람이 보낸 글은 항상 textContent 로 넣습니다. html 은 Art 가 만든 SVG 에만 씁니다.
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) for (const k of Object.keys(props)) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k === 'value') n.value = v;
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
  const pad2 = (x) => String(x).padStart(2, '0');
  const fmtLeft = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); };
  const fmtSec = (s) => Math.floor(s / 60) + ':' + pad2(Math.floor(s % 60));
  const slice = (s) => s.replace('<svg viewBox', '<svg preserveAspectRatio="xMidYMid slice" viewBox');
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>', STOP = '<svg viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/></svg>';
  const HANDSET = '<svg viewBox="0 0 24 24"><path d="M7.2 3.6c.6-.2 1.2 0 1.5.6l1.6 3.3c.3.6.1 1.2-.4 1.6l-1.4 1c.9 2 2.4 3.6 4.4 4.6l1.1-1.3c.4-.5 1.1-.6 1.6-.3l3.3 1.7c.5.3.8.9.6 1.5l-.6 2.1c-.3 1-1.2 1.6-2.2 1.5C9.3 19.6 4.4 14.7 3.6 7.3c-.1-1 .5-1.9 1.5-2.2z"/></svg>';
  const SIGNAL = '<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8" opacity=".35"/></svg>';

  /* ================= 상태 ================= */
  const SESSION = 'yongin-0404-session';
  const S = {
    me: null, nickname: '', room: null, offset: 0,
    phones: [], active: 0, ui: {}, ov: null, msgs: [], unread: 0, ghostAt: 0, tab: 'chat',
    flash: false, bright: 1, sound: store.get('yongin-0404-sound') !== 'off',
    calls: {}, ended: null, typing: {}, loop: null, panelIn: '', panelMsg: '', panelBad: false,
    seenIntro: store.sget('yongin-0404-intro') === true, notiAll: {}, opened: {}, ringPhones: {}, lastProg: '', progAt: Date.now(), lastThink: 0,
    camShots: 0, walkieExtra: []
  };
  Sfx.on = S.sound;
  const uiOf = (role) => (S.ui[role] = S.ui[role] || { lock: null, app: 'home', view: null, sub: null, pin: '', msg: '', err: false, scroll: {} });
  const activePhone = () => S.phones[S.active] || null;
  const now = () => Date.now() + S.offset;
  const remaining = () => (S.room && S.room.deadline ? S.room.deadline - now() : 60 * 60000);

  /* ================= 소켓 ================= */
  const socket = io({ transports: ['websocket', 'polling'] });
  function join(code, nickname, silent) {
    socket.emit('room:join', { code, nickname }, (res) => {
      if (!res || !res.ok) {
        if (silent) { store.sdel(SESSION); S.room = null; render(); showErr('lobby', '이전에 있던 방이 사라졌어요. 새로 만들거나 참여해 주세요.'); }
        else showErr('lobby', (res && res.error) || '참여하지 못했어요.');
        return;
      }
      S.me = res.you; S.nickname = nickname; store.sset(SESSION, { code: res.code, nickname }); showErr('lobby', '');
    });
  }
  socket.on('connect', () => { const ses = store.sget(SESSION); if (ses && ses.code && ses.nickname) join(ses.code, ses.nickname, true); });
  socket.on('disconnect', () => { if (S.room && S.room.status === 'playing') hud(null, '연결이 끊겼어요', '다시 연결하는 중…'); });

  socket.on('room:state', (st) => {
    const prev = S.room;
    S.room = st; S.offset = st.serverNow - Date.now();
    if (prev && prev.status !== 'lobby' && st.status === 'lobby') resetLocal();
    if (prev && prev.status === 'lobby' && st.status === 'playing') { Sfx.unlock(); Sfx.ambience(true); }
    const sig = st.progress.map((p) => p.status).join('');
    if (sig !== S.lastProg) { S.lastProg = sig; S.progAt = Date.now(); }
    render(!prev || prev.status !== st.status);
  });
  socket.on('game:time', (d) => { if (!S.room) return; S.room.deadline = d.deadline; S.offset = d.serverNow - Date.now(); if (d.penalty) flashTimer(); });
  socket.on('phones', (d) => {
    const list = Array.isArray(d && d.phones) ? d.phones : [];
    const before = Object.fromEntries(S.phones.map((p) => [p.role, p.unlocked]));
    S.phones = list;
    if (S.active >= list.length) S.active = 0;
    list.forEach((p) => { const u = uiOf(p.role); if (p.unlocked && before[p.role] === false) { u.lock = null; u.app = 'home'; u.view = null; u.sub = null; if (p.role === (activePhone() || {}).role) Sfx.unlockSound(); } });
    renderTabs(); renderPhone(false);
  });
  socket.on('chat:history', (list) => { S.msgs = Array.isArray(list) ? list.slice() : []; renderChat(true); });
  socket.on('chat:msg', (m) => {
    S.msgs.push(m); if (S.msgs.length > 400) S.msgs.splice(0, S.msgs.length - 400);
    if (m.ghost) { S.ghostAt = Date.now(); Sfx.ghost(); vibrate([60, 40, 60]); }
    else if (m.fromId !== S.me && m.type !== 'system') Sfx.notify();
    appendChat(m);
    if (S.tab !== 'chat' && m.fromId !== S.me) { $('#chat-dot').hidden = false; }
  });
  socket.on('fx', (f) => handleFx(f));
  socket.on('notify', (n) => {
    if (n.quiet) { const u = uiOf(n.phone); S.typing[n.phone + '/' + n.thread] = 0; if ((activePhone() || {}).role === n.phone && u.view === n.thread) renderPhone(false); return; }
    const ph = S.phones.find((p) => p.role === n.phone);
    if ((activePhone() || {}).role === n.phone) hud(n.app, n.title, n.text);
    else if (ph) { hud(n.app, ph.label + '에 알림', n.text); S.ringPhones[n.phone] = 'noti'; renderTabs(); }
    Sfx.vibrate(); vibrate(120);
  });
  socket.on('npc:typing', (d) => { S.typing[d.phone + '/' + d.thread] = Date.now() + 4000; if ((activePhone() || {}).role === d.phone) renderPhone(false); });
  socket.on('call:state', (c) => onCall(c));
  socket.on('game:end', (d) => { S.ended = d; Sfx.ambience(false); Sfx.heartbeat(false); Sfx.ring(false); $('#vignette').hidden = true; if (d.result === 'dead') Sfx.powerOff(); else Sfx.escape(); renderEnding(); });

  function resetLocal() { S.phones = []; S.ui = {}; S.ov = null; S.msgs = []; S.calls = {}; S.ended = null; S.loop = null; S.panelIn = ''; S.panelMsg = ''; S.ringPhones = {}; $('#ending').hidden = true; $('#callov').hidden = true; Sfx.ring(false); Sfx.heartbeat(false); Sfx.ambience(false); $('#vignette').hidden = true; }

  /* ================= 로비 ================= */
  const nickIn = $('#nick'), codeIn = $('#code');
  nickIn.value = store.get('yongin-0404-nick') || '';
  function showErr(where, msg) { const n = $(where === 'room' ? '#room-err' : '#lobby-err'); if (n) n.textContent = msg; }
  const nick = () => { const v = nickIn.value.trim(); if (v) store.set('yongin-0404-nick', v); return v; };
  $('#btn-create').addEventListener('click', () => {
    Sfx.unlock();
    const n = nick(); if (!n) { showErr('lobby', '닉네임을 입력해 주세요.'); nickIn.focus(); return; }
    socket.emit('room:create', { nickname: n }, (res) => { if (!res || !res.ok) return showErr('lobby', (res && res.error) || '방을 만들지 못했어요.'); S.me = res.you; S.nickname = n; store.sset(SESSION, { code: res.code, nickname: n }); showErr('lobby', ''); });
  });
  function tryJoin() { Sfx.unlock(); const n = nick(); const c = codeIn.value.replace(/\D/g, ''); if (!n) { showErr('lobby', '닉네임을 입력해 주세요.'); return; } if (c.length !== 4) { showErr('lobby', '4자리 방 코드를 입력해 주세요.'); return; } join(c, n, false); }
  $('#btn-join').addEventListener('click', tryJoin);
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 4); });
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryJoin(); });
  nickIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') (codeIn.value.length === 4 ? tryJoin() : $('#btn-create').click()); });
  $('#btn-leave').addEventListener('click', leave);
  $('#btn-start').addEventListener('click', () => start(false));
  $('#btn-test').addEventListener('click', () => start(true));
  $('#btn-copy').addEventListener('click', () => { const code = S.room ? S.room.code : ''; try { navigator.clipboard.writeText(code).then(() => { $('#btn-copy').textContent = '복사했어요'; setTimeout(() => { $('#btn-copy').textContent = '코드 복사'; }, 1500); }, () => {}); } catch (e) {} });
  document.querySelectorAll('#fear-opts button').forEach((b) => b.addEventListener('click', () => socket.emit('room:settings', { fear: Number(b.dataset.fear) }, () => {})));
  function start(test) { Sfx.unlock(); socket.emit('game:start', { test }, (res) => { if (!res || !res.ok) showErr('room', (res && res.error) || '시작하지 못했어요.'); else showErr('room', ''); }); }
  function leave() { socket.emit('room:leave', {}, () => {}); store.sdel(SESSION); S.room = null; resetLocal(); render(true); }

  /* ================= 화면 전환 ================= */
  function render(full) {
    const st = S.room;
    const screen = !st ? 'join' : st.status === 'lobby' ? 'room' : 'game';
    $('#screen-lobby').hidden = screen === 'game';
    $('#screen-game').hidden = screen !== 'game';
    $('#join-card').hidden = screen !== 'join';
    $('#room-card').hidden = screen !== 'room';
    if (screen === 'room') renderRoom();
    if (screen === 'game') { renderSide(); renderTabs(); if (full) { renderPhone(true); renderChat(true); } }
    if (screen !== 'game') $('#ending').hidden = true;
  }
  function renderRoom() {
    const st = S.room;
    $('#room-code').textContent = st.code;
    const n = st.players.filter((p) => p.online).length;
    $('#room-count').textContent = n + ' / ' + st.maxPlayers + '명 · ' + st.minPlayers + '명부터 시작할 수 있어요';
    const list = $('#player-list'); list.replaceChildren();
    for (let i = 0; i < st.maxPlayers; i++) {
      const p = st.players[i];
      if (!p) { list.append(el('li', { class: 'empty' }, '빈자리')); continue; }
      list.append(el('li', { class: p.online ? '' : 'off' }, el('span', { class: 'seat' }, String(i + 1)), el('span', { class: 'nm' }, p.nickname), p.id === st.hostId ? el('span', { class: 'tag host' }, '방장') : null, p.id === S.me ? el('span', { class: 'tag me' }, '나') : null));
    }
    const host = st.hostId === S.me;
    $('#host-ctl').hidden = !host; $('#wait-msg').hidden = host;
    $('#btn-start').disabled = !(n >= st.minPlayers && n <= st.maxPlayers);
    $('#btn-test').disabled = n < 1;
    document.querySelectorAll('#fear-opts button').forEach((b) => { b.setAttribute('aria-checked', Number(b.dataset.fear) === st.fear ? 'true' : 'false'); b.disabled = !host; });
  }

  /* ================= 사이드 (내 폰: 단톡방·진행·현관 패널) ================= */
  const ACT_NAME = { 1: '1막 · 잠금', 2: '2막 · 조사', 3: '3막 · 현관' };
  function renderSide() {
    const st = S.room; if (!st) return;
    $('#side-code').textContent = st.code;
    $('#side-fear').textContent = st.fearName;
    $('#side-act').textContent = ACT_NAME[st.act] || '';
    renderProg(); renderPanel(); renderMembers();
  }
  document.querySelectorAll('.side-tabs button').forEach((b) => b.addEventListener('click', () => {
    S.tab = b.dataset.tab;
    document.querySelectorAll('.side-tabs button').forEach((x) => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
    ['chat', 'prog', 'panel'].forEach((t) => { $('#tab-' + t).hidden = t !== S.tab; });
    if (S.tab === 'chat') { $('#chat-dot').hidden = true; const cb = $('#chat-body'); cb.scrollTop = cb.scrollHeight; }
  }));
  function selectTab(t) { const b = document.querySelector('.side-tabs button[data-tab="' + t + '"]'); if (b) b.click(); }

  function renderMembers() {
    const m = $('#members'); if (!S.room) return;
    const n = S.room.players.filter((p) => p.online).length;
    const wrong = Date.now() - S.ghostAt < 5000;
    m.textContent = (wrong ? n + 1 : n) + '명';
    m.classList.toggle('wrong', wrong);
    if (wrong) setTimeout(renderMembers, 5100);
  }
  function msgNode(m) {
    if (m.type === 'system') return el('div', { class: 'sys ' + (m.tone || '') }, m.text);
    const mine = m.fromId === S.me;
    return el('div', { class: 'msg' + (mine ? ' me' : '') + (m.type === 'clue' ? ' clue' : '') }, el('span', { class: 'who' }, m.nickname), el('div', { class: 'bub' }, m.text), el('span', { class: 't' }, '04:04'));
  }
  function renderChat(full) { const b = $('#chat-body'); if (!full) return; b.replaceChildren(...S.msgs.map(msgNode)); b.scrollTop = b.scrollHeight; }
  function appendChat(m) { const b = $('#chat-body'); const near = b.scrollHeight - b.scrollTop - b.clientHeight < 140; b.append(msgNode(m)); if (near || m.fromId === S.me) b.scrollTop = b.scrollHeight; renderMembers(); }
  function sendChat() { const i = $('#chat-in'); const t = i.value.trim(); if (!t) return; socket.emit('chat:send', { text: t }, (res) => { if (res && res.error) hud(null, '전송 실패', res.error); }); i.value = ''; }
  $('#chat-send').addEventListener('click', sendChat);
  $('#chat-in').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendChat(); } });

  function renderProg() {
    const box = $('#prog-list'); const st = S.room; if (!st || !box) return;
    box.replaceChildren();
    [1, 2, 3].forEach((act) => {
      const items = st.progress.filter((p) => p.act === act);
      if (act > st.act && items.every((p) => p.status === 'hidden')) { box.append(el('p', { class: 'act-h' }, ACT_NAME[act]), el('div', { class: 'pz-hidden' }, '아직 열리지 않았어요')); return; }
      box.append(el('p', { class: 'act-h' }, ACT_NAME[act] + ' · ' + items.filter((p) => p.status === 'solved').length + '/' + items.length));
      const hidden = items.filter((p) => p.status === 'hidden').length;
      items.filter((p) => p.status !== 'hidden').sort((a, b) => (a.status === 'solved') - (b.status === 'solved')).forEach((p) => {
        const solved = p.status === 'solved';
        box.append(el('div', { class: 'pz' + (solved ? ' solved' : '') },
          el('div', { class: 'top' }, el('b', null, p.title), el('span', { class: 'ph' }, p.phone)),
          solved ? el('span', { class: 'done' }, '✓ 해결') : null,
          !solved && p.think ? el('span', { class: 'pz-think' }, '“' + p.think + '”') : null,
          p.hints.map((h, i) => el('div', { class: 'hint-row' }, el('i', null, '힌트 ' + (i + 1)), el('span', null, h))),
          !solved && p.hintLevel < 3 ? el('button', { class: 'btn sm', type: 'button', onclick: () => socket.emit('hint:open', { id: p.id }, (r) => { if (r && r.error) hud(null, '힌트', r.error); }) }, '힌트 ' + (p.hintLevel + 1) + '단계 보기 (-1분)') : null));
      });
      if (hidden) box.append(el('div', { class: 'pz-hidden' }, '??? 아직 드러나지 않은 자물쇠 ' + hidden + '개'));
    });
    const team = $('#team-list'); team.replaceChildren();
    st.players.forEach((p) => team.append(el('li', { class: p.online ? '' : 'off' }, el('span', null, p.nickname + (p.id === S.me ? ' (나)' : '')), el('span', { class: 'ph-list' }, p.phones.join(' · ') || '—'))));
  }

  function renderPanel() {
    const box = $('#panel-box'); const st = S.room; if (!st || !box) return;
    const focused = document.activeElement && document.activeElement.id === 'name-in';
    if (focused) return;
    box.replaceChildren();
    if (!st.panel.on) {
      box.append(el('div', { class: 'panel off' }, el('b', null, '중앙 현관 보안 패널'), el('p', null, '화면이 꺼져 있다. 전원 표시등도 꺼져 있다.'), el('p', { class: 'small' }, '어딘가에서 전원을 복구해야 켜질 것 같다.')));
      return;
    }
    const stage = st.panel.stage;
    const LEN = [4, 4, 3];
    const lamps = el('div', { class: 'lamps' }, [0, 1, 2, 3].map((i) => el('span', { class: i < stage ? 'on' : i === stage ? 'cur' : '' }, el('i'), i < 3 ? (i + 1) + '단계' : '이름')));
    const door = el('div', { class: 'door' }, el('div', { class: 'slats', style: 'transform:translateY(-' + Math.round(stage / 4 * 85) + '%)' }));
    const p = el('div', { class: 'panel' }, door, lamps);
    if (stage < 3) {
      const len = LEN[stage];
      const digits = el('div', { class: 'digits' + (S.panelBad ? ' err' : '') }); for (let i = 0; i < len; i++) digits.append(el('span', null, S.panelIn[i] || ''));
      const press = (k) => { Sfx.key(); if (k === 'del') S.panelIn = S.panelIn.slice(0, -1); else if (k === 'ok') return submitPanel('s' + (stage + 1), S.panelIn); else if (S.panelIn.length < len) S.panelIn += k; S.panelMsg = ''; S.panelBad = false; renderPanel(); };
      p.append(el('p', { class: 'lbl' }, (stage + 1) + '단계 보안 코드 · ' + len + '자리'), digits,
        el('div', { class: 'pad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => el('button', { type: 'button', onclick: () => press(k) }, k)), el('button', { type: 'button', class: 'del', onclick: () => press('del') }, '지우기'), el('button', { type: 'button', onclick: () => press('0') }, '0'), el('button', { type: 'button', class: 'ok', disabled: S.panelIn.length !== len, onclick: () => press('ok') }, '확인')),
        el('p', { class: 'panel-msg' + (S.panelBad ? ' bad' : '') }, S.panelMsg || '틀리면 남은 시간이 3분 줄어요.'));
    } else if (stage === 3) {
      const inp = el('input', { class: 'name-in', id: 'name-in', maxlength: '10', autocomplete: 'off', placeholder: '이름', value: S.panelIn, 'aria-label': '여섯 번째 이름' });
      inp.addEventListener('input', () => { S.panelIn = inp.value; });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) submitPanel('s4', inp.value); });
      p.append(el('p', { class: 'lbl' }, '잔류 인원 확인'), el('p', { class: 'panel-msg' }, '잔류 인원 6명 중 확인되지 않은 1명의 이름을 입력하세요.'), inp,
        el('button', { class: 'btn primary', type: 'button', onclick: () => submitPanel('s4', inp.value) }, '이름 확인'),
        el('button', { class: 'btn ghost sm', type: 'button', onclick: () => socket.emit('puzzle:action', { id: 'skipname' }, () => {}) }, '이름 없이 셔터 열기'),
        el('p', { class: 'panel-msg' + (S.panelBad ? ' bad' : '') }, S.panelMsg));
    } else p.append(el('p', { class: 'lbl' }, '셔터가 열린다…'));
    box.append(p);
  }
  function submitPanel(id, val) {
    socket.emit('puzzle:try', { id, answer: val }, (r) => {
      if (r && r.ok) { S.panelIn = ''; S.panelMsg = ''; S.panelBad = false; Sfx.good(); }
      else { S.panelIn = ''; S.panelMsg = (r && r.error) || '틀렸어요.'; S.panelBad = true; Sfx.bad(); shake(); setTimeout(() => { S.panelBad = false; }, 500); }
      renderPanel();
    });
  }

  /* ================= 폰 탭 ================= */
  function renderTabs() {
    const box = $('#phone-tabs'); box.replaceChildren();
    if (S.phones.length <= 1) { box.hidden = true; return; }
    box.hidden = false;
    S.phones.forEach((p, i) => box.append(el('button', { type: 'button', role: 'tab', 'aria-selected': i === S.active ? 'true' : 'false', onclick: () => { S.active = i; S.ov = null; delete S.ringPhones[p.role]; renderTabs(); renderPhone(true); renderLayer(); renderCallOverlay(); } }, p.owner + (p.unlocked ? '' : ' 🔒'), S.ringPhones[p.role] && i !== S.active ? el('span', { class: 'ring' }) : null)));
  }

  /* ================= 폰 화면 ================= */
  let lastKey = '';
  function go(app, view, sub) { const ph = activePhone(); if (!ph) return; const u = uiOf(ph.role); u.app = app; u.view = view || null; u.sub = sub || null; S.ov = null; stopMedia(); if (app !== 'home') S.opened[ph.role + '/' + app + (view ? '/' + view : '')] = true; renderPhone(true); renderLayer(); }
  function goBack() { const ph = activePhone(); const u = uiOf(ph.role); if (!ph.unlocked) { u.lock = u.lock === 'med' ? 'sos' : u.lock === 'sos' ? 'pass' : null; renderPhone(true); return; } if (u.sub) go(u.app, u.view, null); else if (u.view) go(u.app, null); else go('home'); }
  $('#home-btn').addEventListener('click', () => { Sfx.key(); const ph = activePhone(); if (!ph) return; S.ov = null; renderLayer(); if (!ph.unlocked) { const u = uiOf(ph.role); u.lock = null; renderPhone(true); } else go('home'); });

  function renderPhone(navChanged) {
    const v = $('#view'); const ph = activePhone();
    if (!ph) { v.replaceChildren(el('div', { class: 'scr' }, el('div', { class: 'empty-ph' }, '폰을 받는 중…'))); return; }
    const u = uiOf(ph.role);
    const key = ph.role + '|' + (ph.unlocked ? u.app + '/' + (u.view || '') + '/' + (u.sub || '') : 'lock/' + (u.lock || ''));
    const oldBody = v.querySelector('.body, .lock, .home, .radio, .ys, .cctvl, .eschool');
    const oldTop = oldBody ? oldBody.scrollTop : 0;
    const nearBottom = oldBody ? oldBody.scrollHeight - oldBody.scrollTop - oldBody.clientHeight < 80 : true;
    const ae = document.activeElement; const fid = ae && ae.id && v.contains(ae) ? ae.id : null; let selA = null; try { if (fid) selA = ae.selectionStart; } catch (e) {}
    v.replaceChildren();
    if (!ph.unlocked) {
      if (u.lock !== 'med') v.append(el('div', { class: 'wp' + (u.lock ? ' blur' : ''), html: Art.wall(ph.lock.wall) }));
      v.append(statusBar(ph));
      v.append(u.lock === 'pass' ? viewPass(ph, u) : u.lock === 'sos' ? viewSos(ph, u) : u.lock === 'med' ? viewMed(ph) : viewLock(ph, u));
    } else if (u.app === 'home') {
      v.append(el('div', { class: 'wp dim', html: Art.wall(ph.home.wall) }), statusBar(ph), viewHome(ph));
    } else {
      v.append(statusBar(ph));
      const fn = APPS[u.app];
      v.append(fn ? fn(ph, (ph.apps || {})[u.app] || {}, u) : el('div', { class: 'scr' }, el('div', { class: 'empty-ph' }, '앱을 열 수 없어요')));
    }
    const nb = v.querySelector('.body, .lock, .home, .radio, .ys, .cctvl, .eschool');
    if (nb) { const chat = nb.classList.contains('chat'); if (!navChanged && key === lastKey) nb.scrollTop = chat && nearBottom ? nb.scrollHeight : oldTop; else nb.scrollTop = chat ? nb.scrollHeight : 0; }
    if (!navChanged || key === lastKey) { const s = v.querySelector('.scr'); if (s) s.style.animation = 'none'; }
    if (fid && !navChanged) { const n = document.getElementById(fid); if (n) { n.focus({ preventScroll: true }); try { if (selA != null) n.setSelectionRange(selA, selA); } catch (e) {} } }
    lastKey = key;
  }

  function statusBar(ph) {
    const r = remaining(); const b = Math.max(0, Math.min(100, Math.round(r / (S.room ? S.room.limit : 3600000) * 100)));
    return el('div', { class: 'sb' },
      el('span', { class: 'l' }, el('button', { class: 'tpill' + (r < 600000 ? ' low' : ''), type: 'button', id: 'tpill', 'aria-label': '게임 메뉴, 남은 시간 ' + fmtLeft(r), onclick: () => { S.ov = { kind: 'menu' }; renderLayer(); } }, fmtLeft(r)), el('span', null, '04:04')),
      el('button', { class: 'r', type: 'button', 'aria-label': '제어 센터', onclick: () => { S.ov = { kind: 'cc' }; renderLayer(); } }, el('span', null, ph.carrier), el('span', { html: SIGNAL }), el('span', { class: 'batt' }, el('i', { id: 'sb-batt', class: b <= 20 ? 'low' : b <= 45 ? 'mid' : '', style: 'transform:scaleX(' + Math.max(0.03, b / 100) + ')' })), el('span', { id: 'sb-pct' }, b + '%')));
  }
  function icon(app, cls) { const [bg] = Art.appIcon(app); return el('span', { class: 'ico' + (cls ? ' ' + cls : ''), style: 'background:' + bg, html: Art.iconSvg(app) }); }
  function nav(back, title, sub, right) { return el('div', { class: 'nav' }, back ? el('button', { class: 'bk', type: 'button', onclick: goBack }, back) : el('span'), el('div', { class: 'tt' }, title, sub ? el('small', null, sub) : null), right || el('span')); }
  const shareBtn = (ph, id, label) => el('button', { class: 'share-btn', type: 'button', onclick: (e) => share(ph.role, id, e.currentTarget) }, '↗ ' + (label || '단톡방에 공유'));
  function share(role, id, btn) { socket.emit('share', { phone: role, id }, (r) => { if (r && r.ok) { Sfx.notify(); if (btn) { btn.textContent = '✓ 공유했어요'; btn.classList.add('done'); } } else hud(null, '공유 실패', (r && r.error) || '다시 시도해 주세요.'); }); }

  /* --- 잠금 화면 --- */
  function viewLock(ph, u) {
    const L = ph.lock; const all = S.notiAll[ph.role];
    const shown = all ? L.notis : L.notis.slice(0, 2);
    const notis = el('div', { class: 'notis' }, shown.map((n) => el('button', { class: 'noti', type: 'button', onclick: () => { S.ov = { kind: 'noti', n, role: ph.role }; renderLayer(); } }, icon(n.app, 'sm'), el('b', null, n.title), el('span', { class: 'tm' }, n.time), el('span', { class: 'tx' }, n.text))),
      L.notis.length > 2 ? el('button', { class: 'noti-more', type: 'button', onclick: () => { S.notiAll[ph.role] = !all; renderPhone(false); } }, all ? '간략히 보기' : '알림 ' + (L.notis.length - 2) + '개 더 보기') : null);
    const box = el('div', { class: 'lock' },
      el('span', { class: 'lk-icon', 'aria-hidden': 'true' }, '🔒'), el('div', { class: 'lk-date' }, '11월 1일 일요일'), el('div', { class: 'lk-time' }, '04:04'),
      el('div', { class: 'lk-widgets' }, L.widgets.map((w) => el('span', { class: 'lk-w' }, w[1]))),
      notis,
      el('div', { class: 'lk-bottom' },
        el('button', { class: 'round' + (S.flash ? ' on' : ''), type: 'button', 'aria-label': '손전등', 'aria-pressed': S.flash ? 'true' : 'false', onclick: () => { S.flash = !S.flash; Sfx.key(); updateDark(); renderPhone(false); }, html: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6h-4zM10 9h4v11a2 2 0 0 1-4 0z"/></svg>' }),
        el('button', { class: 'swipe', type: 'button', onclick: () => { u.lock = 'pass'; u.pin = ''; renderPhone(true); } }, '위로 쓸어 올려 열기'),
        el('button', { class: 'round', type: 'button', 'aria-label': '카메라', onclick: () => hud('camera', '카메라', '잠금 상태에서는 카메라를 쓸 수 없어요.'), html: '<svg viewBox="0 0 24 24"><path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.2"/></svg>' })));
    let y0 = null;
    box.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; });
    box.addEventListener('pointerup', (e) => { if (y0 != null && e.clientY - y0 < -60) { u.lock = 'pass'; u.pin = ''; renderPhone(true); } y0 = null; });
    return box;
  }
  const LETTERS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' };
  function viewPass(ph, u) {
    const L = ph.lock;
    const box = el('div', { class: 'pass' }, el('h3', null, L.kind === 'pattern' ? '패턴 그리기' : '암호 입력'), el('div', { class: 'sub', role: 'status' }, u.msg || ('힌트: ' + L.hint)));
    if (L.kind === 'pattern') box.append(patternLock(ph, u));
    else {
      const dots = el('div', { class: 'pdots' + (u.err ? ' err' : '') }); for (let i = 0; i < L.len; i++) dots.append(el('span', { class: i < u.pin.length ? 'on' : '' }));
      const kp = el('div', { class: 'kp' });
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach((k) => kp.append(el('button', { class: 'k', type: 'button', onclick: () => pinKey(ph, u, k) }, el('b', null, k), el('small', null, LETTERS[k] || ''))));
      kp.append(el('span'), el('button', { class: 'k', type: 'button', onclick: () => pinKey(ph, u, '0') }, el('b', null, '0'), el('small', null, '+')), el('span'));
      box.append(dots, kp);
    }
    box.append(el('div', { class: 'pass-foot' }, el('button', { type: 'button', onclick: () => { u.lock = 'sos'; renderPhone(true); } }, '긴급'), el('button', { type: 'button', onclick: () => { if (u.pin) { u.pin = u.pin.slice(0, -1); renderPhone(false); } else { u.lock = null; renderPhone(true); } } }, u.pin ? '삭제' : '취소')));
    return box;
  }
  function pinKey(ph, u, k) {
    Sfx.key(); u.err = false;
    if (u.pin.length < ph.lock.len) u.pin += k;
    if (u.pin.length === ph.lock.len) {
      const code = u.pin; u.pin = '';
      socket.emit('puzzle:try', { id: ph.lock.puzzle, answer: code }, (r) => {
        if (r && r.ok) { u.msg = ''; return; }
        u.err = true; u.msg = (r && r.error) || '암호가 일치하지 않습니다'; Sfx.bad(); vibrate(200); renderPhone(false); setTimeout(() => { u.err = false; }, 500);
      });
    }
    renderPhone(false);
  }
  function patternLock(ph, u) {
    const box = el('div', { class: 'pattern', role: 'group', 'aria-label': '패턴 잠금 3x3' });
    const line = el('div', { html: '<svg viewBox="0 0 240 240"><polyline id="pat-line" fill="none" stroke="#0a84ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" points=""/></svg>' });
    box.append(line);
    const pos = (i) => [40 + ((i - 1) % 3) * 80, 40 + Math.floor((i - 1) / 3) * 80];
    const dots = [];
    for (let i = 1; i <= 9; i++) { const [x, y] = pos(i); const d = el('span', { class: 'dot', style: 'left:' + x + 'px;top:' + y + 'px', 'data-i': String(i) }); dots.push(d); box.append(d); }
    let seq = [], down = false;
    const hit = (e) => { const r = box.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; for (let i = 1; i <= 9; i++) { const [px, py] = pos(i); if (Math.hypot(px - x, py - y) < 30 && !seq.includes(i)) { seq.push(i); dots[i - 1].classList.add('on'); Sfx.key(); } } const pl = box.querySelector('#pat-line'); if (pl) pl.setAttribute('points', seq.map((i) => pos(i).join(',')).concat([x + ',' + y]).join(' ')); };
    box.addEventListener('pointerdown', (e) => { down = true; seq = []; dots.forEach((d) => d.classList.remove('on')); try { box.setPointerCapture(e.pointerId); } catch (er) {} hit(e); });
    box.addEventListener('pointermove', (e) => { if (down) hit(e); });
    const end = () => {
      if (!down) return; down = false;
      const pl = box.querySelector('#pat-line'); if (pl) pl.setAttribute('points', seq.map((i) => pos(i).join(',')).join(' '));
      if (seq.length < 3) { u.msg = '점을 3개 이상 이어 주세요'; renderPhone(false); return; }
      socket.emit('puzzle:try', { id: ph.lock.puzzle, answer: seq }, (r) => { if (r && r.ok) return; u.msg = (r && r.error) || '패턴이 맞지 않습니다'; Sfx.bad(); vibrate(200); renderPhone(false); });
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    return box;
  }
  function viewSos(ph, u) {
    u.sos = u.sos || '';
    const kp = el('div', { class: 'kp' });
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].forEach((k) => kp.append(el('button', { class: 'k', type: 'button', onclick: () => { Sfx.key(); if (u.sos.length < 12) u.sos += k; renderPhone(false); } }, el('b', null, k))));
    return el('div', { class: 'pass' }, el('h3', null, '긴급 통화'), el('div', { class: 'sub', style: 'font-size:28px;min-height:36px;color:#fff' }, u.sos), kp,
      el('button', { class: 'cb no', type: 'button', style: 'margin-top:10px', onclick: () => { u.sos = ''; hud('calls', '긴급 통화', '…신호가 가지 않는다. 수화기 너머로 숨소리만 들린다.'); Sfx.whisper(); renderPhone(false); } }, el('span', { style: 'background:var(--ph-green);width:60px;height:60px', html: HANDSET })),
      el('button', { type: 'button', style: 'color:#ff6961;font-weight:700;margin-top:8px', onclick: () => { u.lock = 'med'; renderPhone(true); } }, '✱ 의료 정보'),
      el('div', { class: 'pass-foot' }, el('span'), el('button', { type: 'button', onclick: () => { u.lock = 'pass'; renderPhone(true); } }, '취소')));
  }
  function viewMed(ph) {
    const m = ph.medical;
    return el('div', { class: 'scr' }, nav('긴급', '의료 정보'), el('div', { class: 'body' },
      el('div', { style: 'padding:0 16px 6px;color:var(--ph-red);font-weight:600' }, '✱ 의료 정보'), el('div', { class: 'large' }, m.name),
      el('div', { class: 'group' }, m.rows.map((r) => el('div', { class: 'cell stack' }, el('small', null, r[0]), el('span', null, r[1])))),
      el('div', { class: 'glabel' }, '긴급 연락처'), el('div', { class: 'group' }, m.contacts.map((c) => el('div', { class: 'cell stack' }, el('small', null, c[0]), el('span', null, c[1])))),
      el('div', { style: 'padding:0 16px 20px' }, shareBtn(ph, 'medical'))));
  }

  /* --- 홈 화면 --- */
  function badgeFor(ph, app) {
    const a = (ph.apps || {})[app]; if (!a) return 0;
    const seen = (k) => S.opened[ph.role + '/' + k];
    if (app === 'sms') return (a.threads || []).filter((t) => !seen('sms/' + t.id) && t.msgs.length && t.msgs[t.msgs.length - 1][0] === 'them').length;
    if (app === 'talk') return (a.chats || []).filter((c) => !seen('talk/' + c.id) && (c.loop || (c.msgs && c.msgs.length && c.msgs[c.msgs.length - 1][0] === 'them'))).length;
    if (app === 'calls') return seen('calls') ? 0 : (a.recents || []).filter((r) => r[1] === 'missed').reduce((s, r) => s + (r[3] || 1), 0) + (a.voicemail || []).length;
    if (app === 'mail') return seen('mail') ? 0 : (a.items || []).length;
    return 0;
  }
  function appBtn(ph, app, dock) {
    const n = badgeFor(ph, app);
    return el('button', { class: 'app', type: 'button', onclick: () => { Sfx.key(); go(app); }, 'aria-label': Art.appName(app) + (n ? ', 알림 ' + n : '') }, el('span', { style: 'position:relative' }, icon(app), n ? el('span', { class: 'badge' }, n > 99 ? '99+' : n) : null), dock ? null : el('span', { class: 'app-name' }, Art.appName(app)));
  }
  function viewHome(ph) {
    const H = ph.home;
    const wdg = (w) => w.kind === 'photo' ? el('div', { class: 'wdg photo', html: slice(Art.photo(w.art)) }) : el('div', { class: 'wdg' }, el('span', { class: 't', style: w.kind === 'shield' ? 'color:#9fd3c7' : w.kind === 'weather' ? 'color:#64d2ff' : w.kind === 'note' ? 'color:#ffd60a' : '' }, w.title), w.lines.map((l) => el('span', { class: 'l' }, l)));
    const grid = el('div', { class: 'grid-apps' }, H.grid.map((a) => appBtn(ph, a)));
    if (H.folder) grid.append(el('button', { class: 'app', type: 'button', onclick: () => { S.ov = { kind: 'folder', folder: H.folder }; renderLayer(); } }, el('span', { class: 'ico folder' }, H.folder.apps.slice(0, 4).map((a) => el('span', { style: 'background:' + Art.appIcon(a)[0], html: Art.iconSvg(a) }))), el('span', { class: 'app-name' }, H.folder.name)));
    return el('div', { class: 'home' }, el('div', { class: 'widgets' }, H.widgets.map(wdg)), grid, el('div', { class: 'page-dots', 'aria-hidden': 'true' }, el('i', { class: 'on' }), el('i')), el('div', { class: 'dock' }, H.dock.map((a) => appBtn(ph, a, true))));
  }

  /* ================= 앱들 ================= */
  const APPS = {};
  const msgDay = (d) => (d === '오늘' || d === '04:04' ? '오늘' : d);
  function bubbles(msgs, cls, avatarName) {
    const box = el('div', { class: 'chatv' });
    let day = '';
    msgs.forEach((m) => {
      const d = msgDay(m[1]); if (d !== day) { day = d; box.append(el('div', { class: 'dpill' }, d)); }
      const mine = m[0] === 'me';
      const b = el('div', { class: 'bub ' + (mine ? 'me' : 'them') }, m[3]);
      const t = el('span', { class: 'tm' }, m[2]);
      box.append(mine ? el('div', { class: 'rowm me' }, t, b) : el('div', { class: 'rowm' }, b, t));
    });
    return box;
  }
  function typingNode() { return el('div', { class: 'rowm' }, el('div', { class: 'bub them typing', 'aria-label': '입력 중' }, el('i'), el('i'), el('i'))); }
  function replyBar(ph, thread, canReply) {
    const id = 'reply-' + ph.role + '-' + thread.id;
    const inp = el('input', { id, maxlength: '120', autocomplete: 'off', placeholder: canReply ? '메시지' : '문자 메시지', 'aria-label': '답장' });
    const send = () => {
      const t = inp.value.trim(); if (!t) return; inp.value = '';
      if (!canReply) { hud('sms', '전송 실패', '메시지를 보낼 수 없습니다. 이 번호는 더 이상 사용되지 않습니다.'); Sfx.bad(); return; }
      socket.emit('npc:send', { phone: ph.role, thread: thread.id, text: t }, (r) => { if (r && r.error) hud(null, '전송 실패', r.error); });
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
    return el('div', { class: 'ibar' }, inp, el('button', { type: 'button', 'aria-label': '보내기', onclick: send, html: '<svg viewBox="0 0 24 24"><path d="M12 4l7 7h-4.5v9h-5v-9H5z"/></svg>' }));
  }

  APPS.sms = (ph, a, u) => {
    const threads = a.threads || [];
    if (u.view) {
      const t = threads.find((x) => x.id === u.view); if (!t) return el('div', { class: 'scr' });
      const box = bubbles(t.msgs, 'sms');
      if ((S.typing[ph.role + '/' + t.id] || 0) > Date.now()) box.append(typingNode());
      return el('div', { class: 'scr sms' }, nav('메시지', t.name, null, el('span', { class: 'rt' }, shareBtn(ph, t.id, '공유'))), el('div', { class: 'body chat' }, box), replyBar(ph, t, !!t.reply));
    }
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '메시지'), el('div', { class: 'search' }, '⌕ 검색'),
      el('div', { class: 'body cells' }, threads.length ? threads.map((t) => { const last = t.msgs[t.msgs.length - 1] || ['', '', '', '']; const unread = !S.opened[ph.role + '/sms/' + t.id] && last[0] === 'them'; return el('button', { class: 'cell', type: 'button', onclick: () => go('sms', t.id) }, el('span', { class: 'av' }, t.name[0]), el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, t.name)), el('span', { class: 't2' }, last[3].replace(/\n/g, ' '))), el('span', { class: 'meta' }, last[2], unread ? el('span', { class: 'cnt' }, '1') : null)); }) : el('div', { class: 'empty-ph' }, '메시지 없음')));
  };
  APPS.talk = (ph, a, u) => {
    const chats = a.chats || [];
    if (u.view) {
      const c = chats.find((x) => x.id === u.view); if (!c) return el('div', { class: 'scr' });
      if (c.loop) {
        if (!S.loop) socket.emit('loop:get', {}, (r) => { if (r && r.ok) { S.loop = r; renderPhone(false); } });
        const L = S.loop || { members: [], msgs: [] };
        const box = el('div', { class: 'chatv' }, el('div', { class: 'dpill' }, '2025년 11월 1일 토요일'), el('div', { class: 'dpill' }, '멤버 ' + L.members.length + '명: ' + L.members.join(', ')));
        let last = '';
        L.msgs.forEach((m) => { const me = m.who === S.nickname; const b = el('div', { class: 'bub ' + (me ? 'me' : 'them') }, m.text); if (me) box.append(el('div', { class: 'rowm me' }, el('span', { class: 'tm' }, '04:04'), b)); else { if (last !== m.who) box.append(el('div', { class: 'whorow' }, el('span', { class: 'av', style: m.who === '윤서하' ? 'background:#6b2a3a' : '' }, m.who[0]), el('div', { class: 'whocol' }, el('span', { class: 'nm' }, m.who), el('div', { class: 'rowm' }, b, el('span', { class: 'tm' }, '04:04'))))); else box.append(el('div', { class: 'rowm', style: 'padding-left:42px' }, b, el('span', { class: 'tm' }, '04:04'))); } last = m.who; });
        return el('div', { class: 'scr talkv' }, nav('채팅', c.name + ' ' + (L.members.length || c.count), '1년 전 대화'), el('div', { class: 'body chat' }, box), el('div', { class: 'ibar' }, el('input', { placeholder: '이 채팅방은 1년 전에 종료되었습니다', disabled: true })));
      }
      const box = bubbles(c.msgs || []);
      if ((S.typing[ph.role + '/' + c.id] || 0) > Date.now()) box.append(typingNode());
      return el('div', { class: 'scr talkv' }, nav('채팅', c.name, null, c.share ? el('span', { class: 'rt' }, shareBtn(ph, c.id, '공유')) : null), el('div', { class: 'body chat' }, box), replyBar(ph, c, !!c.reply));
    }
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '채팅'), el('div', { class: 'body cells' }, chats.length ? chats.map((c) => { const last = c.msgs ? c.msgs[c.msgs.length - 1] : null; return el('button', { class: 'cell', type: 'button', onclick: () => { if (c.loop) S.loop = null; go('talk', c.id); } }, el('span', { class: 'av sq', style: c.loop ? 'background:#6b2a3a' : 'background:#1f7d68' }, c.loop ? '6' : c.name[0]), el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, c.name), c.count ? el('span', { style: 'color:var(--ph-gray);font-weight:400' }, String(c.count)) : null), el('span', { class: 't2' }, c.loop ? '(1년 전) …' : last ? last[3] : '')), el('span', { class: 'meta' }, c.loop ? '04:04' : last ? last[2] : '')); }) : el('div', { class: 'empty-ph' }, '채팅 없음')));
  };

  /* --- 사진 --- */
  function thumb(ph, p, viewKey) { return el('button', { class: 'pthumb', type: 'button', 'aria-label': (p.video ? '동영상 ' : '') + p.title, onclick: () => go('photos', viewKey || 'lib', p.id) }, el('span', { html: slice(Art.photo(p.art)) }), p.video ? el('span', { class: 'vdur' }, '▶ ' + p.dur) : null); }
  APPS.photos = (ph, a, u) => {
    const items = a.items || []; const hid = a.hidden || null;
    const all = items.concat(hid && hid.items ? hid.items : []);
    if (u.sub) { const p = all.find((x) => x.id === u.sub); if (p) return p.video ? videoView(ph, p, '사진', p.where) : photoViewer(ph, p); }
    if (u.view === 'hidden') {
      if (!hid || hid.locked) return el('div', { class: 'scr' }, nav('앨범', '숨긴 항목'), el('div', { class: 'empty-ph' }, '잠겨 있어요.'));
      return el('div', { class: 'scr' }, nav('앨범', '숨긴 항목'), el('div', { class: 'body' }, el('div', { class: 'pgrid' }, hid.items.map((p) => thumb(ph, p, 'hidden')))));
    }
    const albums = el('div', { class: 'albums' },
      el('button', { class: 'album', type: 'button', onclick: () => go('photos', 'lib') }, el('span', { class: 'cover', html: items[0] ? slice(Art.photo(items[0].art)) : '' }), el('span', null, '최근 항목'), el('small', null, String(items.length))),
      hid ? el('button', { class: 'album', type: 'button', onclick: () => { if (hid.locked) { S.ov = { kind: 'pin', puzzle: hid.puzzle, title: '숨긴 항목', hint: hid.hint, len: 4, role: ph.role, after: () => go('photos', 'hidden') }; renderLayer(); } else go('photos', 'hidden'); } }, el('span', { class: 'cover', html: hid.locked ? '<span style="font-size:30px">🔒</span>' : slice(Art.photo(hid.items[0].art)) }), el('span', null, '숨긴 항목'), el('small', null, hid.locked ? '잠김' : String(hid.items.length))) : null);
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '사진'), el('div', { class: 'body' }, el('div', { class: 'pgrid' }, items.map((p) => thumb(ph, p))), el('div', { class: 'large', style: 'font-size:20px;padding-top:16px' }, '앨범'), albums));
  };
  function photoViewer(ph, p) {
    const inner = el('div', { class: 'zoomin' }, el('div', { class: 'artbox', html: Art.photo(p.art) }));
    if (p.uv) inner.append(el('div', { class: 'uvlayer' + (S.flash ? ' lit' : ''), html: Art.photo('board_uv') }));
    const zw = el('div', { class: 'zoomwrap' }, inner, el('span', { class: 'ztip' }, p.uv ? (S.flash ? '손전등을 비추며 움직여 보세요' : '너무 어둡다') : '눌러서 확대 · 확대한 채 끌어서 이동'));
    setupZoom(zw, inner, p);
    return el('div', { class: 'scr' }, el('div', { class: 'viewer' }, nav('사진', p.title, p.when.replace('2025년 ', '').replace('2026년 ', '')), zw,
      el('div', { class: 'pinfo' }, el('b', null, p.where), el('span', null, p.when), p.cap ? el('span', { class: 'cap' }, p.cap) : null, p.share ? shareBtn(ph, p.id) : null)));
  }
  function setupZoom(wrap, inner, p) {
    let s = 1, tx = 0, ty = 0, down = null, moved = false, faced = false;
    const apply = () => { inner.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')'; };
    const clamp = () => { const w = wrap.clientWidth, h = inner.offsetHeight, H = wrap.clientHeight, top0 = (H - h) / 2; tx = Math.min(0, Math.max(w - w * s, tx)); const a = -top0, b = H - top0 - h * s; ty = Math.min(Math.max(a, b), Math.max(Math.min(a, b), ty)); };
    const uv = inner.querySelector('.uvlayer');
    const light = (e) => { if (uv && S.flash) { const r = inner.getBoundingClientRect(); uv.style.setProperty('--mx', ((e.clientX - r.left) / (r.width / inner.offsetWidth)) + 'px'); uv.style.setProperty('--my', ((e.clientY - r.top) / (r.height / inner.offsetHeight)) + 'px'); } };
    wrap.addEventListener('pointermove', (e) => {
      light(e);
      if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (s > 1 && moved) { tx = down.tx + dx; ty = down.ty + dy; clamp(); apply(); }
    });
    wrap.addEventListener('pointerdown', (e) => { light(e); down = { x: e.clientX, y: e.clientY, tx, ty }; moved = false; inner.classList.add('drag'); });
    wrap.addEventListener('pointerup', (e) => {
      inner.classList.remove('drag'); if (!down) return; down = null; if (moved) return;
      const r = inner.getBoundingClientRect();
      if (s === 1) { s = 2.6; tx = -((e.clientX - r.left) * (s - 1)); ty = -((e.clientY - r.top) * (s - 1)); clamp(); if (p.zoom === 'face' && !faced) { faced = true; inner.querySelector('.artbox').innerHTML = Art.photo(p.art, { zoomed: true }); Sfx.whisper(); } }
      else { s = 1; tx = 0; ty = 0; }
      apply();
    });
    wrap.addEventListener('pointerleave', () => { down = null; inner.classList.remove('drag'); });
  }

  /* --- 동영상 (사진·파일·CCTV 공용) --- */
  let media = null;
  function stopMedia() { if (media) { clearInterval(media.t); media = null; } }
  function videoView(ph, item, back, sub, opts) {
    opts = opts || {};
    const step = opts.step || 0;
    const frame = el('div', { class: 'vplay' }, el('div', { class: 'vfr', html: Art.photo(item.art, { step }) }), opts.ts ? el('span', { class: 'ts' }, opts.ts) : null, opts.rec ? el('span', { class: 'rec' }, '● REC') : null, el('button', { class: 'big', type: 'button', 'aria-label': '재생', html: PLAY, onclick: (e) => playVideo(item, e.currentTarget, opts) }), el('div', { class: 'bar' }, el('i', { class: 'vbar' })));
    const caps = el('div', { class: 'caps', 'aria-live': 'polite' }, el('div', { class: 'lbl' }, '자동 생성 자막'), el('div', { class: 'snd' }, '재생하면 자막이 나와요'));
    return el('div', { class: 'scr' }, el('div', { class: 'viewer' }, nav(back, item.title || item.name, sub), el('div', { style: 'flex:1;min-height:0;overflow-y:auto' }, frame, caps, el('div', { style: 'padding:0 14px 16px' }, item.share ? shareBtn(ph, item.id) : null))));
  }
  function playVideo(item, btn, opts) {
    stopMedia();
    const scr = btn.closest('.scr'); const bar = scr.querySelector('.vbar'); const caps = scr.querySelector('.caps'); const frame = scr.querySelector('.vfr');
    btn.hidden = true;
    const total = Math.max(...item.caps.map((c) => c[0])) + 2;
    const t0 = performance.now(); let shown = 0;
    caps.replaceChildren(el('div', { class: 'lbl' }, '자동 생성 자막'));
    Sfx.hiss(total);
    media = { t: setInterval(() => {
      const e = (performance.now() - t0) / 1000;
      bar.style.width = Math.min(100, e / total * 100) + '%';
      if (opts.animate) frame.innerHTML = Art.photo(item.art, { step: Math.min(4, (opts.step || 0) + Math.floor(e / 3)) });
      while (shown < item.caps.length && item.caps[shown][0] <= e) { const c = item.caps[shown++]; caps.append(c[1] ? el('div', null, el('b', null, c[1]), c[2]) : el('div', { class: 'snd' }, c[2])); if (/속삭|이름/.test(c[2])) Sfx.whisper(); if (/고개를 돌린다|카메라 쪽을 본다/.test(c[2])) { Sfx.slam(); } }
      if (e >= total) { stopMedia(); btn.hidden = false; }
    }, 150) };
  }

  /* --- 메모 --- */
  APPS.notes = (ph, a, u) => {
    const items = a.items || [];
    if (u.view) {
      const n = items.find((x) => x.id === u.view); if (!n) return el('div', { class: 'scr' });
      const body = el('div', { class: 'note' }, el('div', { class: 'when' }, n.when || ''), el('h4', null, n.title));
      if (n.locked) body.append(el('p', { style: 'color:var(--ph-gray)' }, '🔒 이 메모는 잠겨 있습니다.'), el('button', { class: 'pbtn', type: 'button', onclick: () => { S.ov = { kind: 'pin', puzzle: n.puzzle, title: n.title, hint: n.hint, len: 4, role: ph.role }; renderLayer(); } }, '메모 보기'));
      else {
        if (n.scale) body.append(el('div', { class: 'ladder', 'aria-label': '계이름 막대: 도 1부터 시 7까지 높이가 높아진다' }, ['도', '레', '미', '파', '솔', '라', '시'].map((x, i) => el('span', null, el('i', { style: 'height:' + (20 + i * 13) + 'px' }), x + ' ' + (i + 1)))));
        body.append(el('pre', null, n.body));
        if (n.share) body.append(el('div', { style: 'margin-top:14px' }, shareBtn(ph, n.id)));
      }
      return el('div', { class: 'scr' }, nav('메모', '', null), el('div', { class: 'body' }, body));
    }
    const folders = [...new Set(items.map((n) => n.folder || '메모'))];
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '메모'), el('div', { class: 'search' }, '⌕ 검색'), el('div', { class: 'body' }, folders.map((f) => [el('div', { class: 'glabel' }, f), el('div', { class: 'group' }, items.filter((n) => (n.folder || '메모') === f).map((n) => el('button', { class: 'cell', type: 'button', onclick: () => go('notes', n.id) }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, (n.locked ? '🔒 ' : '') + n.title)), el('span', { class: 't2' }, n.locked ? '잠긴 메모' : (n.when || '') + '  ' + (n.body || '').split('\n')[0])), el('span', { class: 'chev' }, '›'))))])));
  };

  /* --- 음성 메모 --- */
  APPS.voice = (ph, a, u) => {
    const items = a.items || [];
    if (u.view) {
      const v = items.find((x) => x.id === u.view); if (!v) return el('div', { class: 'scr' });
      const total = Math.max(...v.lines.map((l) => l[0])) + 1.5;
      const wave = el('div', { class: 'wave' }); for (let i = 0; i < 40; i++) wave.append(el('i'));
      const lines = el('div', { class: 'lines', 'aria-live': 'polite' }, el('span', { class: 'snd' }, '재생하면 전사된 내용이 나와요'));
      const bars = v.melody ? el('div', { class: 'melbars', 'aria-label': '음 높이 막대 네 개' }, v.melody.map((n) => el('i', { style: 'height:' + (20 + ['도', '레', '미', '파', '솔', '라', '시'].indexOf(n) * 13) + 'px' }))) : null;
      const btn = el('button', { class: 'pbig', type: 'button', 'aria-label': '재생', html: PLAY });
      btn.addEventListener('click', () => {
        if (media) { stopMedia(); btn.innerHTML = PLAY; wave.classList.remove('on'); return; }
        btn.innerHTML = STOP; wave.classList.add('on'); lines.replaceChildren();
        const t0 = performance.now(); let shown = 0;
        if (v.melody) { Sfx.melody(v.melody); } else Sfx.hiss(total);
        media = { t: setInterval(() => {
          const e = (performance.now() - t0) / 1000;
          wave.querySelectorAll('i').forEach((x) => { x.style.height = (15 + Math.random() * 80) + '%'; });
          if (bars) bars.querySelectorAll('i').forEach((x, i) => x.classList.toggle('lit', e >= i * 0.62 && e < i * 0.62 + 0.6));
          const tc = $('#vtc'); if (tc) tc.textContent = fmtSec(Math.min(total, e)) + ' / ' + v.dur;
          while (shown < v.lines.length && v.lines[shown][0] <= e) { const l = v.lines[shown++]; lines.append(l[1] ? el('p', null, el('b', null, l[1]), l[2]) : el('p', { class: 'snd' }, l[2])); if (l[1] && !v.melody) Sfx.mumble(2); if (/종소리/.test(l[2])) Sfx.bell(); }
          if (e >= total) { stopMedia(); btn.innerHTML = PLAY; wave.classList.remove('on'); }
        }, 120) };
      });
      return el('div', { class: 'scr' }, nav(v.folder || '전체 녹음', ''), el('div', { class: 'body' }, el('div', { class: 'vp' }, el('h4', null, v.title), el('span', { class: 'when' }, v.when), bars, wave, el('div', { class: 'prow' }, btn, el('span', { class: 'tcode', id: 'vtc' }, '0:00 / ' + v.dur)), lines, v.share ? shareBtn(ph, v.id) : null)));
    }
    const folders = [...new Set(items.map((v) => v.folder || '전체 녹음'))];
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '음성 메모'), el('div', { class: 'body' }, folders.map((f) => [el('div', { class: 'glabel' }, f), el('div', { class: 'group' }, items.filter((v) => (v.folder || '전체 녹음') === f).map((v) => el('button', { class: 'cell', type: 'button', onclick: () => go('voice', v.id) }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, v.title)), el('span', { class: 't2' }, v.when)), el('span', { class: 'meta' }, v.dur))))])));
  };

  /* --- 캘린더 · 시계 · 지도 · 날씨 · 설정 --- */
  APPS.calendar = (ph, a, u) => {
    u.day = u.day || 1;
    const ev = a.events || {};
    const grid = el('div', { class: 'calgrid' }, ['일', '월', '화', '수', '목', '금', '토'].map((d) => el('span', { class: 'wd' }, d)));
    for (let d = 1; d <= 30; d++) grid.append(el('button', { class: 'cday' + ((d - 1) % 7 === 0 ? ' sun' : '') + (u.day === d ? ' sel' : ''), type: 'button', onclick: () => { u.day = d; renderPhone(false); } }, el('span', null, d), ev[d] ? el('i') : null));
    const list = ev[u.day] || [];
    return el('div', { class: 'scr' }, el('div', { class: 'body' }, el('div', { class: 'calhead' }, el('b', null, a.month || '2026년 11월'), el('span', { style: 'color:var(--ph-red)' }, '오늘')), grid,
      el('div', { class: 'calev' }, el('span', { class: 'tm' }, '11월 ' + u.day + '일'), list.length ? list.map((e) => el('div', { class: 'e' }, el('i', { style: 'background:' + e[2] }), el('div', null, el('div', null, e[1]), el('div', { class: 'tm' }, e[0])))) : el('span', { class: 'tm' }, '일정 없음'))));
  };
  APPS.clock = (ph, a, u) => {
    u.tab = u.tab || 'alarm';
    const segs = el('div', { class: 'segs' }, [['alarm', '알람'], ['world', '세계 시계']].map(([k, t]) => el('button', { type: 'button', 'aria-selected': u.tab === k ? 'true' : 'false', onclick: () => { u.tab = k; renderPhone(false); } }, t)));
    const body = u.tab === 'alarm' ? (a.alarms || []).map((al) => el('div', { class: 'alarm' + (al[2] ? '' : ' off') }, el('div', null, el('b', null, al[0]), el('div', null, el('span', null, al[1]))), el('span', { class: 'toggle' + (al[2] ? ' on' : '') })))
      : (a.world || []).map((w) => el('div', { class: 'alarm' }, el('div', null, el('span', null, '오늘'), el('div', { style: 'font-size:20px' }, w[0])), el('b', null, w[1])));
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, u.tab === 'alarm' ? '알람' : '세계 시계'), segs, el('div', { class: 'body' }, body));
  };
  APPS.maps = (ph, a, u) => {
    const days = a.days || []; u.day2 = u.day2 || (days[0] && days[0].id);
    const d = days.find((x) => x.id === u.day2) || days[0];
    if (!d) return el('div', { class: 'scr' }, el('div', { class: 'empty-ph' }, '기록 없음'));
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '타임라인'), el('div', { class: 'chips' }, days.map((x) => el('button', { type: 'button', 'aria-pressed': x.id === d.id ? 'true' : 'false', onclick: () => { u.day2 = x.id; renderPhone(false); } }, x.label))),
      el('div', { class: 'body' }, el('div', { class: 'mapbox', html: Art.map(d.map, d.route) }), el('div', { class: 'tl' }, el('ol', null, d.stops.map((s) => el('li', null, el('span', { class: 't' }, s[0]), s[1]))), d.share ? el('div', { style: 'margin-top:12px' }, shareBtn(ph, d.id)) : null)));
  };
  APPS.weather = (ph, a) => el('div', { class: 'scr' }, el('div', { class: 'weather' }, el('div', null, a.place || '동래구'), el('div', { class: 't' }, a.temp || '4°'), el('div', null, a.desc || ''), el('div', { class: 'small', style: 'margin-top:20px' }, a.note || ''), el('div', { class: 'small', style: 'margin-top:30px;color:#ff9a8f' }, '시간별 예보: 04:04 · 04:04 · 04:04 · 04:04')));
  APPS.settings = (ph, a) => el('div', { class: 'scr' }, el('div', { class: 'large' }, '설정'), el('div', { class: 'body' },
    el('div', { class: 'group' }, el('div', { class: 'cell' }, el('span', { class: 'av' }, (a.profile || ph.owner)[0]), el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, a.profile || ph.owner)), el('span', { class: 't2' }, '계정, 백업, 결제')))),
    el('div', { class: 'group' }, (a.rows || []).concat([['배터리', Math.max(0, Math.round(remaining() / (S.room ? S.room.limit : 3600000) * 100)) + '%'], ['일반 › 날짜 및 시간', '04:04 (자동 설정 안 됨)']]).map((r) => el('div', { class: 'cell' }, el('span', { class: 'main' }, r[0]), el('span', { class: 'val' }, r[1]))))));
  APPS.camera = () => {
    const vf = el('div', { class: 'vf' }, '어두워서 아무것도 보이지 않는다');
    return el('div', { class: 'scr' }, el('div', { class: 'camera' }, vf, el('button', { class: 'shutter', type: 'button', 'aria-label': '촬영', onclick: () => {
      Sfx.camera(); vf.classList.remove('flash'); void vf.offsetWidth; vf.classList.add('flash'); S.camShots += 1;
      const scary = S.room && S.room.act >= 2 && S.room.fear >= 2 && S.camShots === 2;
      vf.innerHTML = scary ? Art.photo('window', { zoomed: true }) : Art.photo('hall');
      if (scary) { setTimeout(() => Sfx.jumpscare(), 120); vibrate([200, 100, 200]); }
    } })));
  };
  APPS.browser = (ph, a, u) => {
    if (u.view) { const p = (a.pages || {})[u.view]; if (!p) return el('div', { class: 'scr' }); return el('div', { class: 'scr' }, nav('기록', p.title), el('div', { class: 'body' }, el('div', { class: 'web' }, el('span', { class: 'u' }, p.url), el('h4', null, p.title), el('p', null, p.body)))); }
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '방문 기록'), el('div', { class: 'body' }, el('div', { class: 'group' }, (a.history || []).map((h) => el('button', { class: 'cell', type: 'button', onclick: () => go('browser', h[0]) }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', { style: 'font-weight:400' }, '⌕ ' + h[1]))), el('span', { class: 'chev' }, '›'))))));
  };
  APPS.mail = (ph, a, u) => {
    const items = a.items || [];
    if (u.view) { const m = items.find((x) => x.id === u.view); if (!m) return el('div', { class: 'scr' }); return el('div', { class: 'scr' }, nav('받은 편지함', ''), el('div', { class: 'body' }, el('div', { class: 'mailv' }, el('h4', null, m.title), el('span', { class: 'from' }, m.from + ' · ' + m.when), el('pre', null, m.body), m.share ? shareBtn(ph, m.id) : null))); }
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '받은 편지함'), el('div', { class: 'body cells' }, items.map((m) => el('button', { class: 'cell', type: 'button', onclick: () => go('mail', m.id) }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, m.from)), el('span', { class: 't2', style: 'color:var(--ph-ink)' }, m.title), el('span', { class: 't2' }, m.body.split('\n')[0])), el('span', { class: 'meta' }, m.when)))));
  };
  APPS.files = (ph, a, u) => {
    const items = a.items || [];
    if (u.view) {
      const f = items.find((x) => x.id === u.view); if (!f) return el('div', { class: 'scr' });
      if (f.kind === 'video') return videoView(ph, Object.assign({ title: f.name.split('/').pop() }, f), '파일', f.size, { ts: '2026-11-01 04:04', rec: true, animate: true });
      return el('div', { class: 'scr' }, nav('파일', f.name), el('div', { class: 'body', style: 'background:#2c2c2e' }, el('div', { class: 'pdf' }, f.pages.join('\n')), el('div', { style: 'padding:0 14px 16px' }, f.share ? shareBtn(ph, f.id) : null)));
    }
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '최근 항목'), el('div', { class: 'body cells' }, items.map((f) => el('button', { class: 'cell', type: 'button', onclick: () => go('files', f.id) }, el('span', { class: 'av sq', style: 'background:' + (f.kind === 'pdf' ? '#c0392b' : '#3a3a3c') }, f.kind === 'pdf' ? 'PDF' : '▶'), el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, f.name)), el('span', { class: 't2' }, f.size)), el('span', { class: 'chev' }, '›')))));
  };
  APPS.bank = (ph, a) => el('div', { class: 'scr' }, el('div', { class: 'large' }, '다운뱅크'), el('div', { class: 'body' }, el('div', { class: 'bankc' }, el('span', null, '입출금 통장'), el('b', null, a.balance || '')), el('div', { class: 'group' }, (a.rows || []).map((r) => el('div', { class: 'cell' }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, r[1])), el('span', { class: 't2' }, r[0])), el('span', { class: 'val', style: r[2].startsWith('+') ? 'color:var(--ph-tint)' : '' }, r[2]))))));
  APPS.shop = (ph, a) => el('div', { class: 'scr' }, el('div', { class: 'large' }, '택배 · 주문'), el('div', { class: 'body' }, el('div', { class: 'group' }, (a.orders || []).map((o) => el('div', { class: 'cell' }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, o[1])), el('span', { class: 't2' }, o[0] + ' · ' + o[2])))))));

  /* --- 전화 --- */
  APPS.calls = (ph, a, u) => {
    u.tab = u.tab || 'recent';
    if (u.view) { const vm = (a.voicemail || []).find((x) => x.id === u.view); if (vm) return el('div', { class: 'scr' }, nav('음성사서함', vm.from), el('div', { class: 'body' }, el('div', { class: 'vp' }, el('h4', null, vm.from), el('span', { class: 'when' }, '오늘 04:04 · ' + vm.dur), el('div', { class: 'lines' }, el('p', null, vm.text)), shareBtn(ph, vm.id)))); }
    const segs = el('div', { class: 'segs' }, [['recent', '최근 기록'], ['vm', '음성사서함'], ['pad', '키패드']].map(([k, t]) => el('button', { type: 'button', 'aria-selected': u.tab === k ? 'true' : 'false', onclick: () => { u.tab = k; renderPhone(false); } }, t)));
    let body;
    if (u.tab === 'vm') body = (a.voicemail || []).length ? el('div', { class: 'group' }, a.voicemail.map((v) => el('button', { class: 'cell', type: 'button', onclick: () => go('calls', v.id) }, el('span', { class: 'main' }, el('span', { class: 't1' }, el('span', null, v.from)), el('span', { class: 't2' }, '음성 메시지 · ' + v.dur)), el('span', { class: 'chev' }, '›')))) : el('div', { class: 'empty-ph' }, '음성 메시지 없음');
    else if (u.tab === 'pad') { u.dial = u.dial || ''; const kp = el('div', { class: 'kp', style: 'margin:10px auto' }); ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].forEach((k) => kp.append(el('button', { class: 'k', type: 'button', onclick: () => { Sfx.key(); if (u.dial.length < 13) u.dial += k; renderPhone(false); } }, el('b', null, k)))); body = el('div', { style: 'display:grid;justify-items:center;gap:10px;padding-top:10px' }, el('div', { style: 'font-size:30px;min-height:40px' }, u.dial), kp, el('button', { class: 'cb yes', type: 'button', onclick: () => { hud('calls', u.dial || '번호 없음', '…연결되지 않습니다. 잠시 후 다시 걸어 주십시오.'); u.dial = ''; Sfx.bad(); renderPhone(false); } }, el('span', { html: HANDSET }))); }
    else body = el('div', { class: 'group' }, (a.recents || []).map((r) => el('div', { class: 'cell' }, el('span', { class: 'main' }, el('span', { class: 't1' + (r[1] === 'missed' ? ' missed' : '') }, el('span', null, r[0] + (r[3] > 1 ? ' (' + r[3] + ')' : ''))), el('span', { class: 't2' }, r[1] === 'missed' ? '부재중' : r[1] === 'out' ? '발신' : '수신')), el('span', { class: 'meta' }, r[2]))));
    return el('div', { class: 'scr' }, el('div', { class: 'large' }, '전화'), segs, el('div', { class: 'body' }, body));
  };

  /* --- 스냅 (SNS) --- */
  APPS.snap = (ph, a, u) => {
    const posts = el('div', { class: 'pgrid' }, (a.posts || []).map((p) => el('span', { class: 'pthumb', html: slice(Art.photo(p)) })));
    const priv = a.private ? (a.private.locked ? wordLock(ph, a.private) : el('div', null, el('div', { class: 'glabel' }, '🔓 숨김 게시물'), el('div', { class: 'group' }, a.private.posts.map((p, i) => el('div', { class: 'cell', style: 'display:grid;gap:6px' }, el('span', { html: Art.photo(p.art, { names: S.room ? S.room.players.map((x) => x.nickname) : [] }), style: 'display:block;border-radius:8px;overflow:hidden' }), el('span', null, p.cap), shareBtn(ph, p.id || 'priv' + i)))),
      el('div', { class: 'glabel' }, '메시지 요청'), el('div', { class: 'dm' }, a.private.dm.map((m) => el('div', { class: 'rowm' + (m[0] === a.handle ? ' me' : '') }, el('div', { class: 'bub ' + (m[0] === a.handle ? 'me' : 'them'), style: m[0] === a.handle ? 'background:var(--ph-tint)' : 'background:#2a1416;color:#ffb0a6' }, m[0] + ': ' + m[1])))))) : null;
    return el('div', { class: 'scr' }, nav('', a.handle || ph.owner), el('div', { class: 'body' }, el('div', { class: 'prof' }, el('span', { class: 'av' }, (a.name || ph.owner)[0]), el('div', { class: 'stats' }, el('span', null, el('b', null, String((a.posts || []).length)), '게시물'), el('span', null, el('b', null, '1.1천'), '팔로워'), el('span', null, el('b', null, '204'), '팔로잉'))), el('div', { class: 'bio' }, el('b', null, a.name), a.bio), posts, priv));
  };
  function wordLock(ph, p) {
    const st = (S.ui[ph.role].word = S.ui[ph.role].word || p.wheels.map(() => 0));
    const box = el('div', { class: 'priv' }, el('b', null, '🔒 숨김 게시물'), el('span', { class: 'small' }, '세 글자 단어를 맞추세요 · 힌트: ' + p.hint),
      el('div', { class: 'wordlock' }, p.wheels.map((w, i) => el('div', { class: 'wheel' }, el('button', { type: 'button', 'aria-label': (i + 1) + '번째 글자 위로', onclick: () => { st[i] = (st[i] + w.length - 1) % w.length; Sfx.key(); renderPhone(false); } }, '▲'), el('b', null, w[st[i]]), el('button', { type: 'button', 'aria-label': (i + 1) + '번째 글자 아래로', onclick: () => { st[i] = (st[i] + 1) % w.length; Sfx.key(); renderPhone(false); } }, '▼')))),
      el('button', { class: 'pbtn', type: 'button', onclick: () => socket.emit('puzzle:try', { id: p.puzzle, answer: p.wheels.map((w, i) => w[st[i]]) }, (r) => { if (r && r.ok) { Sfx.unlockSound(); return; } Sfx.bad(); hud('snap', '스냅', (r && r.error) || '단어가 맞지 않아요.'); }) }, '열기'));
    return box;
  }

  /* --- e-교무 --- */
  APPS.eschool = (ph, a, u) => {
    u.tab = u.tab || 'klass';
    const segs = el('div', { class: 'segs', style: 'margin:0 0 4px' }, [['klass', '학급 정보'], ['roster', '출석부']].map(([k, t]) => el('button', { type: 'button', 'aria-selected': u.tab === k ? 'true' : 'false', onclick: () => { u.tab = k; renderPhone(false); } }, t)));
    let body;
    if (u.tab === 'klass') body = el('div', { class: 'group', style: 'margin:0' }, (a.klass || []).map((r) => el('div', { class: 'cell' }, el('span', { class: 'main' }, r[0]), el('span', { class: 'val' }, r[1]))), el('div', { class: 'cell' }, shareBtn(ph, 'klass')));
    else if (a.roster && a.roster.locked) body = dirLock(ph, a.roster);
    else body = el('div', { class: 'roster' }, el('span', { style: 'background:transparent;color:var(--ph-gray)' }, '야자 잔류자 명단 · 11월 1일 04:04'), a.roster.rows.map((r, i) => el('span', { class: i === a.roster.rows.length - 1 ? 'red' : '' }, el('b', null, (i + 1) + '. ' + r[0]), el('em', { style: 'font-style:normal;color:var(--ph-gray);font-size:12px' }, r[1]))), shareBtn(ph, 'roster'));
    return el('div', { class: 'scr' }, nav('', 'e-교무', '2학년 8반'), el('div', { class: 'eschool' }, segs, body));
  };
  function dirLock(ph, p) {
    const u = S.ui[ph.role]; u.dir = u.dir || '';
    const ARW = { U: '↑', D: '↓', L: '←', R: '→' };
    const push = (d) => { Sfx.key(); if (u.dir.length < 6) u.dir += d; renderPhone(false); };
    return el('div', { class: 'dirlock' }, el('b', null, '🔒 출석부 (방향 자물쇠)'), el('span', { class: 'small' }, '힌트: ' + p.hint),
      el('div', { class: 'dirshow' }, [0, 1, 2, 3, 4, 5].map((i) => el('span', null, u.dir[i] ? ARW[u.dir[i]] : ''))),
      el('div', { class: 'dirpad' }, el('span', { class: 'c' }), el('button', { type: 'button', 'aria-label': '위', onclick: () => push('U') }, '↑'), el('span', { class: 'c' }), el('button', { type: 'button', 'aria-label': '왼쪽', onclick: () => push('L') }, '←'), el('button', { type: 'button', 'aria-label': '지우기', onclick: () => { u.dir = u.dir.slice(0, -1); renderPhone(false); }, style: 'font-size:13px' }, '지우기'), el('button', { type: 'button', 'aria-label': '오른쪽', onclick: () => push('R') }, '→'), el('span', { class: 'c' }), el('button', { type: 'button', 'aria-label': '아래', onclick: () => push('D') }, '↓'), el('span', { class: 'c' })),
      el('button', { class: 'pbtn', type: 'button', disabled: u.dir.length !== 6, onclick: () => socket.emit('puzzle:try', { id: p.puzzle, answer: u.dir }, (r) => { if (r && r.ok) { Sfx.unlockSound(); u.dir = ''; return; } u.dir = ''; Sfx.bad(); hud('eschool', '출석부', (r && r.error) || '열리지 않는다.'); renderPhone(false); }) }, '열기'));
  }

  /* --- 세이프캠 CCTV --- */
  APPS.cctv = (ph, a, u) => {
    if (a.locked) {
      const u2 = S.ui[ph.role]; u2.otp = u2.otp || '';
      const inp = el('input', { id: 'otp-in', inputmode: 'numeric', maxlength: '6', value: u2.otp, placeholder: '······', 'aria-label': '인증번호 6자리' });
      inp.addEventListener('input', () => { u2.otp = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = u2.otp; });
      return el('div', { class: 'scr' }, nav('', '세이프캠', '관리자 로그인'), el('div', { class: 'otpbox' },
        el('b', { style: 'color:#8fe0b8' }, '관리자 인증이 필요합니다'), el('span', { class: 'small' }, '인증번호는 등록된 "보안 관리자" 휴대폰으로 전송됩니다.'),
        a.requested ? [inp, el('button', { class: 'pbtn', type: 'button', onclick: () => socket.emit('puzzle:try', { id: 'cctv', answer: u2.otp }, (r) => { if (r && r.ok) { Sfx.unlockSound(); return; } Sfx.bad(); hud('cctv', '세이프캠', (r && r.error) || '인증번호가 맞지 않습니다.'); }) }, '확인'), el('span', { class: 'small' }, '인증번호를 보안 관리자 휴대폰으로 보냈습니다.')]
          : el('button', { class: 'pbtn', type: 'button', onclick: () => socket.emit('puzzle:action', { id: 'cctv_req' }, () => {}) }, '인증번호 요청')));
    }
    if (u.view) {
      const cam = a.cams.find((c) => c.id === u.view); if (!cam) return el('div', { class: 'scr' });
      const k = 'cctvplay_' + cam.id; S[k] = (S[k] || 0) + 1;
      return videoView(ph, Object.assign({ title: cam.name }, cam), 'CCTV', cam.time, { ts: '2026-11-01 ' + cam.time + ':00', rec: true, step: cam.creep ? Math.min(4, S[k] - 1) : 0, animate: !cam.creep });
    }
    return el('div', { class: 'scr' }, nav('', '세이프캠', '실시간 · 녹화'), el('div', { class: 'cctvl' }, a.cams.map((c) => el('button', { class: 'cam', type: 'button', onclick: () => go('cctv', c.id) }, el('span', { class: 'f', html: Art.photo(c.art, { step: 0 }) }), el('b', null, c.name + ' · ' + c.time)))));
  };

  /* --- 무전기 --- */
  APPS.walkie = (ph, a) => {
    const log = (a.log || []).concat(S.walkieExtra);
    const ptt = el('button', { class: 'ptt', type: 'button', 'aria-label': '누르고 말하기' }, '누르고\n말하기');
    let t0 = 0;
    ptt.addEventListener('pointerdown', () => { t0 = Date.now(); ptt.classList.add('on'); Sfx.hiss(1.5); });
    const up = () => { if (!t0) return; ptt.classList.remove('on'); t0 = 0; setTimeout(() => { if (S.walkieExtra.length < 3) { S.walkieExtra.push(['04:04', ['(잡음) …여섯…', '(잡음) …너 뒤에…', '(잡음) …이름… 불러…'][S.walkieExtra.length]]); Sfx.whisper(); renderPhone(false); } }, 1400); };
    ptt.addEventListener('pointerup', up); ptt.addEventListener('pointerleave', up);
    return el('div', { class: 'scr' }, nav('', '무전기', '채널 4'), el('div', { class: 'walkie' }, el('div', { class: 'log2' }, log.map((l) => el('span', null, el('i', null, l[0]), l[1]))), a.share ? shareBtn(ph, 'walkie') : null, ptt));
  };

  /* --- 송출 모니터 (라디오) --- */
  let radio = { on: false, f: 98.1 };
  APPS.radio = (ph, a) => {
    const stations = a.stations || [];
    const near = () => stations.reduce((m, s) => Math.min(m, Math.abs(s[0] - radio.f)), 99);
    const st = () => stations.find((s) => Math.abs(s[0] - radio.f) < 0.05);
    const inn = el('div', { class: 'scale-in' });
    for (let f = 875; f <= 1080; f += 1) { const x = (f - 875) * 6; const mj = f % 10 === 0; inn.append(el('i', { class: mj ? 'mj' : '', style: 'left:' + x + 'px;height:' + (mj ? 24 : f % 5 === 0 ? 16 : 9) + 'px' })); if (mj) inn.append(el('b', { style: 'left:' + x + 'px' }, f / 10)); }
    const freq = el('div', { class: 'freq' }, radio.f.toFixed(1), el('small', null, 'MHz'));
    const sig = el('div', { class: 'sig' }); for (let i = 0; i < 5; i++) sig.append(el('i', { style: 'height:' + (6 + i * 4) + 'px' }));
    const rds = el('div', { class: 'rds', 'aria-live': 'polite' });
    let rdsN = 0, rdsT = null;
    const upd = () => {
      freq.firstChild.textContent = radio.f.toFixed(1);
      inn.style.transform = 'translateX(' + (-(radio.f - 87.5) * 60) + 'px)';
      const d = near(); const bars = d < 0.05 ? 5 : d < 0.2 ? 3 : d < 0.5 ? 1 : 0;
      sig.querySelectorAll('i').forEach((n, i) => n.classList.toggle('on', radio.on && i < bars));
      Sfx.radioMix(d);
      const s = st();
      clearInterval(rdsT);
      if (!radio.on) rds.replaceChildren(el('span', { class: 'st' }, '전원 꺼짐'));
      else if (!s) rds.replaceChildren(el('span', { class: 'st' }, '신호 없음 · 지지직…'));
      else {
        rdsN = 1; const draw = () => rds.replaceChildren(el('span', { class: 'st' }, 'RDS · ' + s[1]), ...s[2].slice(0, rdsN).map((l) => el('span', null, l)));
        draw(); rdsT = setInterval(() => { if (rdsN < s[2].length) { rdsN += 1; draw(); if (s[0] === 108) Sfx.whisper(); } else clearInterval(rdsT); }, 2200);
        if (s[0] === 108 && !a.tuned) socket.emit('puzzle:try', { id: 'radio', answer: radio.f }, () => {});
      }
    };
    const setF = (f) => { radio.f = Math.round(Math.min(108, Math.max(87.5, f)) * 10) / 10; upd(); };
    const scale = el('div', { class: 'scale', role: 'slider', tabindex: '0', 'aria-label': '주파수', 'aria-valuemin': '87.5', 'aria-valuemax': '108', 'aria-valuenow': String(radio.f) }, inn, el('span', { class: 'needle' }));
    let x0 = null, f0 = 0;
    scale.addEventListener('pointerdown', (e) => { x0 = e.clientX; f0 = radio.f; try { scale.setPointerCapture(e.pointerId); } catch (er) {} });
    scale.addEventListener('pointermove', (e) => { if (x0 != null) setF(f0 - (e.clientX - x0) / 60); });
    scale.addEventListener('pointerup', () => { x0 = null; });
    scale.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { setF(radio.f + 0.1); e.preventDefault(); } if (e.key === 'ArrowLeft') { setF(radio.f - 0.1); e.preventDefault(); } });
    const pw = el('button', { class: 'rbtn' + (radio.on ? ' on' : ''), type: 'button', onclick: () => { radio.on = !radio.on; Sfx.radioOn(radio.on); pw.classList.toggle('on', radio.on); pw.textContent = radio.on ? '전원 끄기' : '전원 켜기'; upd(); } }, radio.on ? '전원 끄기' : '전원 켜기');
    setTimeout(upd, 0);
    return el('div', { class: 'scr' }, nav('', '송출 모니터', 'FM STEREO'), el('div', { class: 'radio' }, freq, sig, scale,
      el('div', { class: 'rctl' }, el('button', { class: 'rbtn', type: 'button', 'aria-label': '0.1 낮추기', onclick: () => setF(radio.f - 0.1) }, '◀ 0.1'), pw, el('button', { class: 'rbtn', type: 'button', 'aria-label': '0.1 올리기', onclick: () => setF(radio.f + 0.1) }, '0.1 ▶')),
      rds, el('span', { class: 'small', style: 'text-align:center' }, '눈금을 끌거나 버튼·방향키로 맞추세요')));
  };

  /* --- Y-Secure --- */
  APPS.ysecure = (ph, a, u) => {
    const head = el('div', { class: 'logo', html: Art.iconSvg('ysecure').replace('<svg', '<svg width="26" height="26"') + '<span>Y-Secure</span>' });
    u.ys = u.ys || { pw: '', msg: '', forgot: false, ans: '', np: '', sel: [] };
    const y = u.ys;
    let body;
    if (a.stage === 'login') {
      if (!y.forgot) {
        const pw = el('input', { id: 'ys-pw', type: 'password', placeholder: '비밀번호', value: y.pw, autocomplete: 'off' }); pw.addEventListener('input', () => { y.pw = pw.value; });
        body = el('div', { class: 'card2' }, el('b', null, '관리자 로그인'), el('input', { value: 'admin.choi', disabled: true, 'aria-label': '아이디' }), pw,
          el('button', { class: 'btn2', type: 'button', onclick: () => { y.msg = '비밀번호가 올바르지 않습니다. (90일 경과로 만료됨)'; y.pw = ''; Sfx.bad(); renderPhone(false); } }, '로그인'), el('span', { class: 'msg' }, y.msg), el('button', { class: 'link', type: 'button', onclick: () => { y.forgot = true; y.msg = ''; renderPhone(false); } }, '비밀번호를 잊으셨나요?'));
      } else {
        const ans = el('input', { id: 'ys-ans', placeholder: '답', value: y.ans, autocomplete: 'off' }); ans.addEventListener('input', () => { y.ans = ans.value; });
        const sub = () => socket.emit('puzzle:try', { id: 'ysq', answer: y.ans }, (r) => { if (r && r.ok) { y.msg = ''; Sfx.good(); return; } y.msg = (r && r.error) || '답이 맞지 않습니다.'; Sfx.bad(); renderPhone(false); });
        ans.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) sub(); });
        body = el('div', { class: 'card2' }, el('b', null, '보안 질문'), el('span', null, a.question), ans, el('button', { class: 'btn2', type: 'button', onclick: sub }, '확인'), el('span', { class: 'msg' }, y.msg), el('button', { class: 'link', type: 'button', onclick: () => { y.forgot = false; renderPhone(false); } }, '로그인으로 돌아가기'));
      }
    } else if (a.stage === 'newpw') {
      const np = el('input', { id: 'ys-np', type: 'password', placeholder: '새 비밀번호 (4자리 이상)', value: y.np, autocomplete: 'off' }); np.addEventListener('input', () => { y.np = np.value; });
      body = el('div', { class: 'card2 ok' }, el('b', null, '본인 확인 완료'), el('span', null, '새 비밀번호를 설정하세요.'), np, el('button', { class: 'btn2', type: 'button', onclick: () => socket.emit('puzzle:try', { id: 'yspw', answer: y.np }, (r) => { if (r && r.ok) { Sfx.good(); return; } y.msg = '4자리 이상 입력하세요.'; renderPhone(false); }) }, '설정하고 로그인'), el('span', { class: 'msg' }, y.msg));
    } else {
      const d = a.dash;
      body = [
        el('div', { class: 'card2 warn' }, el('b', null, '중앙 현관 셔터'), el('span', null, d.shutter)),
        el('div', { class: 'card2 ' + (d.powerOn ? 'ok' : 'warn') }, el('b', null, '전원'), el('span', null, d.power),
          d.powerOn ? null : [el('span', { class: 'small' }, '원격 차단기 패널 · 올릴 차단기만 켜고 실행하세요 (잘못 올리면 리셋 · -1분)'),
            el('div', { class: 'btns8' }, d.buttons.map((b) => el('button', { type: 'button', 'aria-pressed': y.sel.includes(b) ? 'true' : 'false', onclick: () => { y.sel = y.sel.includes(b) ? y.sel.filter((x) => x !== b) : y.sel.concat([b]); Sfx.key(); renderPhone(false); } }, b))),
            el('button', { class: 'btn2', type: 'button', onclick: () => socket.emit('puzzle:try', { id: 'power', answer: y.sel }, (r) => { if (r && r.ok) return; y.sel = []; Sfx.bad(); shake(); hud('ysecure', 'Y-Secure', (r && r.error) || '패널이 리셋됐어요.'); renderPhone(false); }) }, '실행')]),
        el('div', { class: 'card2' }, el('b', null, '출입 기록'), el('div', { class: 'log' }, d.log.map((l) => el('span', null, el('span', null, l[0]), el('i', null, l[1]), el('span', null, l[2])))), shareBtn(ph, 'ysecure')),
        el('div', { class: 'card2' }, el('b', null, '셔터 비밀번호 규칙'), el('span', null, d.rules))
      ];
    }
    return el('div', { class: 'scr' }, el('div', { class: 'ys' }, head, body));
  };

  /* ================= 폰 위 레이어 (메뉴·제어 센터·시트·폴더·처음 장면) ================= */
  function renderLayer() {
    const L = $('#layer'); L.replaceChildren();
    const ph = activePhone(); const ov = S.ov; if (!ov) return;
    const close = () => { S.ov = null; renderLayer(); };
    const bg = (inner) => el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target === e.currentTarget) close(); } }, inner);
    if (ov.kind === 'menu') {
      const r = remaining();
      const open = S.room ? S.room.progress.filter((p) => p.status === 'open' && (p.phoneId === (ph && ph.role) || p.phoneId === 'panel')) : [];
      L.append(el('div', { class: 'menu', role: 'dialog', 'aria-label': '게임 메뉴' },
        el('div', { class: 'top' }, el('div', null, el('div', { class: 'small' }, '05:04까지'), el('b', { id: 'menu-left' }, fmtLeft(r))), el('button', { class: 'x', type: 'button', 'aria-label': '닫기', onclick: close }, '✕')),
        el('button', { class: 'mbtn pri', type: 'button', onclick: close }, '▶ 계속하기'),
        el('div', { class: 'mcard' }, el('span', { class: 'mk' }, '이 폰에서 할 수 있는 일'), open.length ? open.map((p) => el('span', null, '• ' + p.title)) : el('span', { class: 'small' }, '이 폰에서 지금 풀 수 있는 자물쇠가 없어요. 다른 사람 폰을 도와주세요.'), el('button', { class: 'mbtn', type: 'button', onclick: () => { close(); selectTab('prog'); } }, '힌트 보기 (진행 탭)')),
        el('div', { class: 'mgrid' },
          el('button', { type: 'button', onclick: () => { S.ov = { kind: 'intro' }; renderLayer(); } }, '🖼', el('span', null, '처음 장면')),
          el('button', { type: 'button', class: S.sound ? 'on' : '', onclick: () => { toggleSound(); renderLayer(); } }, S.sound ? '🔊' : '🔇', el('span', null, '소리')),
          el('button', { type: 'button', onclick: () => { close(); if (ph && ph.unlocked) go('home'); } }, '⌂', el('span', null, '홈')),
          el('button', { type: 'button', onclick: () => { close(); think(true); } }, '💭', el('span', null, '혼잣말')))));
    } else if (ov.kind === 'cc') {
      const tile = (on, label, svg, fn) => el('button', { class: 'tile' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick: fn, html: '<svg viewBox="0 0 24 24">' + svg + '</svg>' }, label);
      const br = el('input', { type: 'range', min: '20', max: '100', value: String(Math.round(S.bright * 100)), 'aria-label': '밝기' });
      br.addEventListener('input', () => { S.bright = Number(br.value) / 100; $('#glass').style.filter = 'brightness(' + S.bright + ')'; });
      L.append(el('div', { class: 'cc', role: 'dialog', 'aria-label': '제어 센터', onclick: (e) => { if (e.target === e.currentTarget) close(); } },
        tile(false, '비행기', '<path d="M2 13l9-2V5a1 1 0 0 1 2 0v6l9 2v2l-9-1v4l2 2v1l-3-1-3 1v-1l2-2v-4l-9 1z"/>', () => hud(null, '제어 센터', '비행기 모드를 켤 수 없어요.')),
        tile(true, 'Wi-Fi', '<path d="M2 9a14 14 0 0 1 20 0M5.5 12.5a9 9 0 0 1 13 0M9 16a4 4 0 0 1 6 0"/><circle cx="12" cy="19" r="1"/>', () => {}),
        tile(S.flash, '손전등', '<path d="M9 3h6l-1 6h-4zM10 9h4v11a2 2 0 0 1-4 0z"/>', () => { S.flash = !S.flash; Sfx.key(); updateDark(); renderLayer(); renderPhone(false); }),
        tile(S.sound, '소리', '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>', () => { toggleSound(); renderLayer(); }),
        el('div', { class: 'wide' }, el('span', null, '밝기'), br),
        el('div', { class: 'wide' }, el('span', null, '화면 기록'), el('span', { class: 'small' }, '기록 중… 04:04')),
        el('button', { class: 'close', type: 'button', onclick: close }, '닫기')));
    } else if (ov.kind === 'noti') {
      L.append(bg(el('div', { class: 'sheet' }, el('h4', null, ov.n.title), el('p', null, ov.n.text), el('span', { class: 'hint2' }, ov.n.time), el('button', { class: 'pbtn', type: 'button', onclick: (e) => share(ov.role, ov.n.id, e.currentTarget) }, '단톡방에 공유'), el('button', { class: 'pbtn ghost', type: 'button', onclick: close }, '닫기'))));
    } else if (ov.kind === 'pin') {
      ov.val = ov.val || '';
      const inp = el('input', { id: 'sheet-pin', inputmode: 'numeric', maxlength: String(ov.len), value: ov.val, autocomplete: 'off', 'aria-label': ov.title + ' 암호' });
      inp.addEventListener('input', () => { ov.val = inp.value.replace(/\D/g, '').slice(0, ov.len); inp.value = ov.val; });
      const sub = () => socket.emit('puzzle:try', { id: ov.puzzle, answer: ov.val }, (r) => { if (r && r.ok) { Sfx.unlockSound(); const after = ov.after; S.ov = null; renderLayer(); if (after) setTimeout(after, 200); return; } ov.val = ''; ov.msg = (r && r.error) || '암호가 맞지 않습니다.'; Sfx.bad(); renderLayer(); const i = $('#sheet-pin'); if (i) i.focus(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') sub(); });
      L.append(bg(el('div', { class: 'sheet' }, el('h4', null, ov.title + ' 잠금 해제'), el('span', { class: 'hint2' }, '힌트: ' + ov.hint), inp, el('span', { class: 'pmsg', role: 'status' }, ov.msg || ''), el('button', { class: 'pbtn', type: 'button', onclick: sub }, '확인'), el('button', { class: 'pbtn ghost', type: 'button', onclick: close }, '취소'))));
      setTimeout(() => { const i = $('#sheet-pin'); if (i) i.focus(); }, 50);
    } else if (ov.kind === 'folder') {
      L.append(el('div', { class: 'folder-ov', onclick: (e) => { if (e.target === e.currentTarget) close(); } }, el('h4', null, ov.folder.name), el('div', { class: 'box' }, ov.folder.apps.map((a) => appBtn(ph, a)))));
    } else if (ov.kind === 'intro') {
      L.append(el('div', { class: 'intro', role: 'dialog', 'aria-label': '처음 본 장면' }, el('div', { class: 'pic', html: Art.photo('intro') }),
        el('p', null, '04:04. 야자실 칠판에 누군가 적어 두었다.\n책상 서랍마다 내 것이 아닌 폰이 하나씩. 여섯 번째 책상 위에는 국화.'),
        el('p', { class: 'small' }, '내 폰의 비밀번호 힌트는 다른 사람 폰에 있어요. 잠금화면의 알림을 눌러 단톡방에 공유하세요.'),
        el('button', { class: 'go', type: 'button', onclick: () => { S.seenIntro = true; store.sset('yongin-0404-intro', true); close(); } }, '서랍을 연다')));
    }
  }
  function toggleSound() { S.sound = !S.sound; Sfx.on = S.sound; store.set('yongin-0404-sound', S.sound ? 'on' : 'off'); if (S.sound) { Sfx.unlock(); Sfx.ambience(true); } else { Sfx.ambience(false); Sfx.radioOn(false); Sfx.ring(false); Sfx.heartbeat(false); } }

  /* ================= 알림 배너 · 혼잣말 ================= */
  let hudT = null;
  function hud(app, title, text) {
    const box = $('#hud');
    const card = el('button', { class: 'hud', type: 'button', onclick: () => card.remove() }, app ? icon(app, 'sm') : el('span', { class: 'ico sm', style: 'background:#3a3a3c' }), el('b', null, title || ''), el('span', { class: 'tm' }, '지금'), el('span', { class: 'tx' }, text || ''));
    box.replaceChildren(card); clearTimeout(hudT); hudT = setTimeout(() => card.remove(), 4200);
  }
  let thinkT = null;
  function think(force, text, red) {
    const t = $('#think');
    let msg = text;
    if (!msg) {
      const ph = activePhone(); const open = S.room ? S.room.progress.filter((p) => p.status === 'open' && p.think) : [];
      const mine = open.filter((p) => ph && p.phoneId === ph.role);
      const pick = (mine.length ? mine : open)[0];
      if (!pick) { if (force) msg = '…조용하다. 너무 조용하다.'; else return; } else msg = pick.think;
    }
    t.textContent = msg; t.classList.toggle('red', !!red); t.hidden = false; S.lastThink = Date.now();
    clearTimeout(thinkT); thinkT = setTimeout(() => { t.hidden = true; }, 6500);
  }

  /* ================= 연출 ================= */
  function shake() { const p = $('#phone'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); }
  let darkT = null;
  function handleFx(f) {
    switch (f.kind) {
      case 'intro': if (!S.seenIntro) { S.ov = { kind: 'intro' }; renderLayer(); } break;
      case 'glitch': { const g = $('#glass'); g.classList.remove('glitching'); void g.offsetWidth; g.classList.add('glitching'); setTimeout(() => g.classList.remove('glitching'), 1500); Sfx.glitch(); vibrate([120, 60, 120]); break; }
      case 'footsteps': Sfx.footsteps(f.near); setTimeout(() => think(true, f.near ? '…발소리가 바로 뒤에서 멈췄다.' : '…복도 끝에서 발소리가 다가온다.', true), f.near ? 4500 : 2500); break;
      case 'slam': Sfx.slam(); shake(); vibrate(150); break;
      case 'shake': shake(); break;
      case 'whisper': Sfx.whisper(); think(true, f.text || '…누가 내 이름을 불렀다.', true); break;
      case 'typing': { const t = $('#chat-typing'); t.textContent = (f.nickname || '누군가') + '님이 입력 중…'; t.hidden = false; Sfx.typing(); setTimeout(() => { t.hidden = true; }, 3800); break; }
      case 'blackout': {
        const d = $('#dark');
        d.replaceChildren(el('div', { class: 'msg' }), el('button', { class: 'dark-flash', type: 'button', 'aria-label': '손전등', html: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6h-4zM10 9h4v11a2 2 0 0 1-4 0z"/></svg>', onclick: () => { S.flash = !S.flash; Sfx.key(); updateDark(); renderPhone(false); } }));
        d.hidden = false; updateDark(); Sfx.blackout(); vibrate(80);
        if (!S.flash) setTimeout(() => { if (!d.hidden && !S.flash) think(true, '…손전등. 손전등부터 켜야 해.', true); }, 1800);
        clearTimeout(darkT); darkT = setTimeout(() => { d.hidden = true; }, f.ms || 6000); break;
      }
      case 'flicker': { const g = $('#glass'); g.classList.remove('flicker'); void g.offsetWidth; g.classList.add('flicker'); Sfx.flicker(); setTimeout(() => g.classList.remove('flicker'), 2000); break; }
      case 'pa': showPA(f.text); break;
      case 'jumpscare': { const s = $('#scare'); s.innerHTML = Art.photo('jumpscare'); s.hidden = false; Sfx.jumpscare(); vibrate([300, 50, 300]); setTimeout(() => { s.hidden = true; s.innerHTML = ''; }, 750); break; }
      case 'heartbeat': Sfx.heartbeat(f.on); $('#vignette').hidden = !f.on; break;
      case 'silence': Sfx.silence(f.ms || 2000); break;
    }
  }
  function updateDark() { const d = $('#dark'); d.classList.toggle('noflash', !S.flash); const m = d.querySelector('.msg'); if (m) m.textContent = S.flash ? '' : '…아무것도 보이지 않는다'; }
  document.addEventListener('pointermove', (e) => { const d = $('#dark'); if (d.hidden) return; const r = $('#glass').getBoundingClientRect(); d.style.setProperty('--mx', (e.clientX - r.left) + 'px'); d.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  let paT = null;
  function showPA(text) {
    const box = $('#pa'); Sfx.pa();
    const txt = el('div', { class: 'txt', 'aria-live': 'polite' });
    box.replaceChildren(el('div', { class: 'box' }, el('span', { class: 'lbl' }, '교내 방송'), txt, el('button', { class: 'close', type: 'button', onclick: () => { box.hidden = true; clearInterval(paT); } }, '닫기')));
    box.hidden = false;
    let i = 0; clearInterval(paT);
    paT = setInterval(() => { i += 1; txt.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(paT); setTimeout(() => { box.hidden = true; }, 4500); } }, 55);
  }

  /* ================= 전화 ================= */
  function onCall(c) {
    const prev = S.calls[c.id];
    if (prev && prev.hidden && c.phase === 'active' && !c.choice) c.hidden = true;
    S.calls[c.id] = c;
    const idx = S.phones.findIndex((p) => p.role === c.phone);
    if (c.phase === 'ringing') {
      if (idx >= 0 && idx !== S.active) { S.active = idx; S.ov = null; renderTabs(); renderPhone(true); renderLayer(); }
      S.ringPhones[c.phone] = 'call';
      Sfx.ring(true); vibrate([400, 200, 400]); const p = $('#phone'); p.classList.remove('buzz'); void p.offsetWidth; p.classList.add('buzz');
    } else { Sfx.ring(Object.values(S.calls).some((x) => x.phase === 'ringing')); delete S.ringPhones[c.phone]; }
    if (c.phase === 'ended' || c.phase === 'missed' || c.phase === 'declined') setTimeout(() => { delete S.calls[c.id]; renderCallOverlay(); }, c.phase === 'ended' ? 1800 : 600);
    renderTabs(); renderCallOverlay();
  }
  function renderCallOverlay() {
    const ov = $('#callov'); const ph = activePhone();
    const c = Object.values(S.calls).find((x) => ph && x.phone === ph.role && !x.hidden);
    if (!c) { ov.hidden = true; ov.replaceChildren(); return; }
    ov.hidden = false;
    const head = [el('span', { class: 'avb' }, c.from === '윤서하' ? '서' : c.from === '엄마' ? '엄' : '?'), el('div', { class: 'who' }, c.from), el('div', { class: 'st' }, c.phase === 'ringing' ? (c.sub || '휴대전화') + ' · ' + c.phoneLabel + '으로 걸려 옴' : c.phase === 'active' ? '통화 중' + (c.answeredBy ? ' · ' + c.answeredBy + '님이 받음' : '') : c.phase === 'ended' ? '통화 종료' : '부재중')];
    if (c.phase === 'ringing') {
      ov.replaceChildren(el('div', { class: 'call' }, head, c.group ? el('div', { class: 'note' }, '모두의 폰이 동시에 울리고 있다.') : null,
        el('div', { class: 'cbtns' }, el('button', { class: 'cb no', type: 'button', onclick: () => socket.emit('call:decline', { id: c.id }, () => {}) }, el('span', { html: HANDSET }), '거절'), el('button', { class: 'cb yes', type: 'button', onclick: () => socket.emit('call:answer', { id: c.id }, () => {}) }, el('span', { html: HANDSET }), '응답'))));
      return;
    }
    const script = el('div', { class: 'script', 'aria-live': 'polite' }, c.transcript.map((l) => l.who === 'c' ? el('p', null, el('b', null, c.from), l.text) : l.who === 'me' ? el('p', { class: 'me' }, '“' + l.text + '”' + (l.by ? ' — ' + l.by : '')) : el('p', { class: 'sys' }, l.text)));
    const opts = c.choice ? el('div', { class: 'opts' }, el('div', { class: 'lbl' }, '뭐라고 할까? · 고른 말은 함께 받은 사람 모두에게 들려요'), c.choice.map(([k, t]) => el('button', { type: 'button', onclick: () => socket.emit('call:choose', { id: c.id, choice: k }, () => {}) }, t))) : null;
    ov.replaceChildren(el('div', { class: 'call' }, head, script, opts, el('div', { class: 'cbtns' }, el('button', { class: 'cb no', type: 'button', onclick: () => { c.hidden = true; renderCallOverlay(); } }, el('span', { html: HANDSET }), '화면 닫기'))));
    script.scrollTop = script.scrollHeight;
  }

  /* ================= 엔딩 ================= */
  function renderEnding() {
    const d = S.ended; const box = $('#ending'); if (!d) { box.hidden = true; return; }
    const st = d.stats; const host = S.room && S.room.hostId === S.me;
    const stats = el('div', { class: 'stats' }, el('div', null, el('b', null, fmtSec(st.seconds)), '걸린 시간'), el('div', null, el('b', null, st.solved + '/' + st.total), '푼 자물쇠'), el('div', null, el('b', null, String(st.hints)), '힌트'), el('div', null, el('b', null, String(st.wrong)), '오답'), el('div', null, el('b', null, String(st.ghosts)), '6번째 메시지'), el('div', null, el('b', null, st.fear), '공포도'));
    const acts = el('div', { class: 'acts' }, host ? el('button', { class: 'btn primary', type: 'button', onclick: () => socket.emit('game:reset', {}, () => {}) }, '대기실로 돌아가기') : el('p', { class: 'small' }, '방장이 대기실로 돌아가면 같이 이동해요.'), el('button', { class: 'btn ghost', type: 'button', onclick: leave }, '방 나가기'));
    let card;
    if (d.result === 'true') card = el('div', { class: 'end-card' }, el('p', { class: 'eyebrow' }, 'TRUE ENDING'), el('div', { class: 'gate' }), el('h2', { id: 'end-title' }, '“윤서하.”'), el('p', null, '이름을 부르자 패널이 초록색으로 바뀌었다. 셔터가 올라가고, 새벽 공기가 밀려 들어왔다.'), el('p', null, '단톡방 인원이 6명에서 ' + st.players.length + '명으로 줄었다. 마지막 메시지 하나가 남았다.'), el('p', { class: 'twist', style: 'color:#8fe0b8' }, '윤서하: 고마워. 이제 나도 집에 갈게.'), stats, acts);
    else if (d.result === 'normal') card = el('div', { class: 'end-card' }, el('p', { class: 'eyebrow' }, 'NORMAL ENDING'), el('div', { class: 'gate' }), el('h2', { id: 'end-title' }, '셔터는 열렸다'), el('p', null, '정문을 빠져나왔다. 새벽 공기가 차갑다. 그런데 주머니 속 폰이 울렸다.'), el('p', { class: 'twist' }, '용인고 단톡방 (6) — 나도 같이 나왔어.'), stats, acts);
    else card = el('div', { class: 'end-card' }, el('p', { class: 'eyebrow' }, 'BAD ENDING · 05:04'), el('h2', { id: 'end-title', style: 'color:var(--red-2)' }, '영원히 용인고 야자실에 갇혔습니다'), el('p', null, '셔터가 완전히 잠겼다. 폰 화면이 하나씩 꺼지고, 마지막 화면에 단톡방 알림이 떴다.'), el('p', { style: 'color:#ff9a8f' }, '내년 11월 1일 야자 잔류자 명단: ' + st.players.join(', ') + ', 윤서하'), stats, acts);
    box.className = 'ending' + (d.result === 'dead' ? ' dead' : '');
    box.replaceChildren(card); box.hidden = false;
  }

  /* ================= 주기적 갱신 ================= */
  function flashTimer() { const t = $('#side-time'); t.classList.add('low'); setTimeout(() => t.classList.toggle('low', remaining() < 600000), 1600); shake(); }
  setInterval(() => {
    if (!S.room || S.room.status !== 'playing') return;
    const r = remaining(); const left = fmtLeft(r); const pct = Math.max(0, Math.min(100, Math.round(r / S.room.limit * 100)));
    const st = $('#side-time'); st.textContent = left; if (r < 600000) st.classList.add('low');
    const sb = $('#side-batt'); sb.style.width = pct + '%'; sb.className = pct <= 15 ? 'low' : pct <= 40 ? 'mid' : '';
    const tp = $('#tpill'); if (tp) { tp.textContent = left; tp.classList.toggle('low', r < 600000); }
    const ml = $('#menu-left'); if (ml) ml.textContent = left;
    const bi = $('#sb-batt'); if (bi) { bi.style.transform = 'scaleX(' + Math.max(0.03, pct / 100) + ')'; bi.className = pct <= 20 ? 'low' : pct <= 45 ? 'mid' : ''; }
    const bp = $('#sb-pct'); if (bp) bp.textContent = pct + '%';
    if (!S.ov && Date.now() - S.progAt > 90000 && Date.now() - S.lastThink > 100000 && !Object.keys(S.calls).length) think(false);
    for (const k of Object.keys(S.typing)) if (S.typing[k] && S.typing[k] < Date.now()) { S.typing[k] = 0; const ph = activePhone(); if (ph && k.startsWith(ph.role + '/')) renderPhone(false); }
  }, 500);
  document.addEventListener('pointerdown', () => { Sfx.unlock(); if (S.room && S.room.status === 'playing' && S.sound) Sfx.ambience(true); }, { capture: true });

  render(true);
})();
