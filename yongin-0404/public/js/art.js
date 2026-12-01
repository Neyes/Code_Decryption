/* 그림 — 외부 이미지 없이 SVG 문자열로 그립니다. window.Art */
(function () {
  'use strict';
  let n = 0;
  const id = (p) => p + (++n);
  const svg = (vb, body, label, par) => '<svg viewBox="' + vb + '"' + (par ? ' preserveAspectRatio="' + par + '"' : '') + ' role="img" aria-label="' + (label || '') + '">' + body + '</svg>';
  const rnd = (seed) => { let x = seed || 7; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; };
  function specks(r, count, x0, y0, w, h, colors) { let s = ''; for (let i = 0; i < count; i++) s += '<circle cx="' + (x0 + r() * w).toFixed(1) + '" cy="' + (y0 + r() * h).toFixed(1) + '" r="' + (r() * 1.3 + 0.3).toFixed(2) + '" fill="' + colors[Math.floor(r() * colors.length)] + '" opacity=".6"/>'; return s; }
  const person = (x, y, s, body, face) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-22 70c0-30 10-46 22-46s22 16 22 46z" fill="' + body + '"/><circle cx="0" cy="8" r="15" fill="' + (face || '#2a2f36') + '"/><path d="M-16 4c2-14 30-14 32 0-6-6-26-6-32 0z" fill="#0d0f12"/></g>';
  const ghostFace = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-22 70c0-30 10-46 22-46s22 16 22 46z" fill="#1d2b3a"/><path d="M-18 30c-6-20 0-40 18-40s24 20 18 40l-4 18h-28z" fill="#0b0d10"/><ellipse cx="0" cy="10" rx="11" ry="14" fill="#d9d3c7"/><ellipse cx="-4" cy="8" rx="2.6" ry="3.4" fill="#000"/><ellipse cx="4.5" cy="8" rx="2.6" ry="3.4" fill="#000"/><path d="M-3 18q3 3 6 0" stroke="#000" stroke-width="1" fill="none"/></g>';

  const A = {};

  /* ---------------- 배경화면 ---------------- */
  A.wall = function (name) {
    const g = id('w');
    const sky = '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03050a"/><stop offset=".6" stop-color="#0d1624"/><stop offset="1" stop-color="#040608"/></linearGradient></defs><rect width="390" height="844" fill="url(#' + g + ')"/>';
    if (name === 'seoha') return svg('0 0 390 844', sky + '<rect y="300" width="390" height="544" fill="#120c14"/><rect x="40" y="170" width="120" height="44" rx="6" fill="#2a0a0c" stroke="#ff3b2f" stroke-width="2"/><text x="100" y="200" text-anchor="middle" font-size="22" font-weight="700" fill="#ff5a4e" font-family="sans-serif" opacity=".9">ON AIR</text><circle cx="100" cy="192" r="70" fill="#ff3b2f" opacity=".06"/>' + person(150, 420, 3.2, '#3d2a3a', '#e7c2a6') + person(260, 440, 3.0, '#2a3a4d', '#d9b48f') + '<rect y="640" width="390" height="204" fill="#08060a" opacity=".7"/>', '방송실 셀카 배경화면', 'xMidYMid slice');
    if (name === 'lab') return svg('0 0 390 844', sky + '<rect x="20" y="230" width="350" height="230" fill="#14261e" stroke="#4a2f1e" stroke-width="10"/><g fill="#cfe0d6" opacity=".14" font-family="serif" font-size="20"><text x="50" y="290">E = mc²</text><text x="200" y="330">F = ma</text><text x="70" y="420">H₂O</text></g><rect y="560" width="390" height="284" fill="#0b0f0e"/><g fill="#141c1a">' + [0, 1, 2].map((i) => '<rect x="' + (30 + i * 120) + '" y="600" width="100" height="40" rx="4"/>').join('') + '</g>', '과학실 배경화면', 'xMidYMid slice');
    if (name === 'gate') return svg('0 0 390 844', sky + '<circle cx="300" cy="160" r="22" fill="#e9e4d4" opacity=".18"/><rect x="0" y="470" width="390" height="374" fill="#07090c"/><rect x="40" y="380" width="70" height="160" fill="#101419"/><rect x="280" y="380" width="70" height="160" fill="#101419"/><g stroke="#1b222a" stroke-width="5">' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<path d="M' + (120 + i * 21) + ' 420v150"/>').join('') + '</g><text x="195" y="410" text-anchor="middle" font-size="13" fill="#2b3642" font-family="serif" letter-spacing="2">용 인 고 등 학 교</text><circle cx="330" cy="330" r="6" fill="#ffd27a"/><path d="M330 330L230 560h200z" fill="#ffd27a" opacity=".06"/>', '정문 배경화면', 'xMidYMid slice');
    if (name === 'onair') return svg('0 0 390 844', sky + '<rect x="95" y="300" width="200" height="74" rx="10" fill="#1a0505" stroke="#ff3b2f" stroke-width="3"/><text x="195" y="350" text-anchor="middle" font-size="40" font-weight="800" fill="#ff4a3d" font-family="sans-serif">ON AIR</text><circle cx="195" cy="337" r="140" fill="#ff3b2f" opacity=".07"/><rect x="60" y="520" width="270" height="70" rx="6" fill="#111317"/><g fill="#2a2e35">' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<rect x="' + (74 + i * 31) + '" y="532" width="8" height="46" rx="2"/>').join('') + '</g>', 'ON AIR 배경화면', 'xMidYMid slice');
    if (name === 'cat') return svg('0 0 390 844', '<rect width="390" height="844" fill="#2a1f19"/><rect y="560" width="390" height="284" fill="#3a2a20"/><circle cx="300" cy="200" r="120" fill="#ffcf8a" opacity=".08"/><g transform="translate(195 520)"><ellipse cx="0" cy="40" rx="90" ry="50" fill="#d9cbb8"/><circle cx="-50" cy="-10" r="44" fill="#e6d8c4"/><path d="M-86-30l6-40 26 24zM-14-30l-6-40-26 24z" fill="#e6d8c4"/><ellipse cx="-64" cy="-14" rx="5" ry="7" fill="#2a2018"/><ellipse cx="-36" cy="-14" rx="5" ry="7" fill="#2a2018"/><path d="M-54 2q4 4 8 0" stroke="#2a2018" stroke-width="2" fill="none"/><rect x="-66" y="28" width="32" height="14" rx="3" fill="#c94f4f"/><text x="-50" y="39" text-anchor="middle" font-size="10" fill="#fff" font-family="sans-serif">두부</text></g>', '고양이 배경화면', 'xMidYMid slice');
    return svg('0 0 390 844', sky, '배경화면', 'xMidYMid slice');
  };

  /* ---------------- 사진 ---------------- */
  A.photo = function (name, opt) {
    opt = opt || {};
    const r = rnd(name.length * 31 + 7);
    switch (name) {
      case 'selfie': case 'onair_s':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#1a1016"/><rect x="20" y="20" width="110" height="40" rx="6" fill="#2a0a0c" stroke="#ff3b2f" stroke-width="2"/><text x="75" y="47" text-anchor="middle" font-size="18" font-weight="700" fill="#ff5a4e" font-family="sans-serif">ON AIR</text>' + person(110, 120, 2.2, '#3d2a3a', '#e7c2a6') + person(200, 130, 2.1, '#2a3a4d', '#d9b48f') + '<rect width="300" height="300" fill="#ff3b2f" opacity=".05"/>', '방송실 셀카');
      case 'onair':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#0c0a0c"/><rect x="60" y="90" width="180" height="64" rx="8" fill="#1a0505" stroke="#ff3b2f" stroke-width="3"/><text x="150" y="133" text-anchor="middle" font-size="34" font-weight="800" fill="#ff4a3d" font-family="sans-serif">ON AIR</text><rect x="40" y="200" width="220" height="56" rx="6" fill="#16181c"/><g fill="#2a2e35">' + [0, 1, 2, 3, 4, 5].map((i) => '<rect x="' + (56 + i * 34) + '" y="210" width="8" height="36" rx="2"/>').join('') + '</g>', '방송실 ON AIR');
      case 'hall': case 'flower': case 'desk6': {
        let desks = '';
        for (let i = 0; i < 6; i++) { const x = 30 + (i % 3) * 88, y = 130 + Math.floor(i / 3) * 80; desks += '<rect x="' + x + '" y="' + y + '" width="64" height="30" rx="3" fill="#2a2620"/><rect x="' + (x + 10) + '" y="' + (y + 30) + '" width="6" height="30" fill="#1a1712"/><rect x="' + (x + 48) + '" y="' + (y + 30) + '" width="6" height="30" fill="#1a1712"/>'; }
        const lamp = name === 'hall' ? '<circle cx="270" cy="200" r="60" fill="#ffd27a" opacity=".16"/><path d="M262 200l8-26h6l2 26z" fill="#d9c79f"/>' : '';
        const flower = name === 'flower' ? '<g transform="translate(240 205)"><path d="M0 0v-22" stroke="#4a6a3a" stroke-width="2"/>' + [0, 60, 120, 180, 240, 300].map((a) => '<ellipse cx="0" cy="-30" rx="4" ry="9" fill="#f1eee4" transform="rotate(' + a + ' 0 -26)"/>').join('') + '<circle cx="0" cy="-26" r="3" fill="#e0c060"/></g>' : '';
        const seat = name === 'desk6' ? '<rect x="206" y="210" width="64" height="30" rx="3" fill="#3a2f22"/>' + ghostFace(238, 160, 0.9) + '<rect width="300" height="300" fill="#000" opacity=".25"/>' : '';
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#0d1016"/><rect y="0" width="300" height="90" fill="#141b24"/><rect x="20" y="20" width="160" height="50" fill="#14261e" stroke="#4a2f1e" stroke-width="4"/><text x="100" y="52" text-anchor="middle" font-size="14" fill="#cfe0d6" opacity=".5" font-family="sans-serif">2학년 8반 야자실</text>' + desks + lamp + flower + seat, name === 'flower' ? '여섯 번째 책상 위 국화' : '야자실 책상 여섯 개');
      }
      case 'window': {
        const face = '<g opacity="' + (opt.zoomed ? '.55' : '.12') + '">' + ghostFace(215, 92, 1.2) + '</g>';
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#06080b"/><rect x="30" y="30" width="240" height="200" fill="#0b121a" stroke="#2a323b" stroke-width="6"/><path d="M150 30v200M30 130h240" stroke="#2a323b" stroke-width="5"/><g fill="#1a2430" opacity=".6"><rect x="50" y="160" width="40" height="60"/><rect x="100" y="150" width="30" height="70"/></g>' + face + '<rect y="240" width="300" height="60" fill="#0a0c0f"/><text x="150" y="275" text-anchor="middle" font-size="10" fill="#3a4450" font-family="sans-serif">3F 복도</text>', '복도 창문');
      }
      case 'hallnight': case 'cctv_hall': {
        const dist = opt.step == null ? 0 : opt.step;
        const s = 0.55 + Math.min(dist, 4) * 0.25; const y = 120 + Math.min(dist, 4) * 18;
        const fig = name === 'cctv_hall' || name === 'hallnight' ? (dist >= 3 ? ghostFace(150, y - 20, s) : person(150, y, s, '#1d2b3a', '#0b0d10')) : '';
        return svg('0 0 300 220', '<rect width="300" height="220" fill="#07090c"/><path d="M0 0L120 90h60L300 0zM0 220L120 130h60L300 220z" fill="#0f141a"/><path d="M120 90h60v40h-60z" fill="#121a22"/><g fill="#d9f0ff" opacity=".18"><rect x="140" y="40" width="20" height="4"/><rect x="138" y="60" width="24" height="4"/></g>' + fig + '<rect x="190" y="95" width="18" height="30" fill="#1a2a20" opacity=".8"/>', '본관 3층 복도');
      }
      case 'stone': {
        const g = id('st'), t = (y, sz, txt, ex) => '<text x="150" y="' + (y + 1) + '" text-anchor="middle" font-size="' + sz + '" fill="#bdbcb3" opacity=".5" ' + (ex || '') + '>' + txt + '</text><text x="150" y="' + y + '" text-anchor="middle" font-size="' + sz + '" fill="#262521" ' + (ex || '') + '>' + txt + '</text>';
        return svg('0 0 300 380', '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f8e86"/><stop offset=".55" stop-color="#6d6c66"/><stop offset="1" stop-color="#47463f"/></linearGradient></defs><rect width="300" height="380" fill="#0a0a09"/><path d="M0 320h300v60H0z" fill="#0c130a"/><path d="M40 108L262 98 270 320 30 326z" fill="url(#' + g + ')" stroke="#22211e" stroke-width="2"/>' + specks(r, 60, 46, 110, 210, 200, ['#a9a8a0', '#3d3c37']) + t(160, 29, '용인고등학교', 'font-weight="700" font-family="serif"') + t(184, 10, 'YONGIN HIGH SCHOOL', 'letter-spacing="3" font-family="monospace"') + '<path d="M78 202h144" stroke="#2c2b27" stroke-width="1.2"/>' + t(236, 19, '1984. 3. 5. 개교', 'font-family="serif"') + t(280, 14, '교훈  성실 · 근면 · 창의', 'font-family="serif"'), '정문 머릿돌');
      }
      case 'board': {
        const g = id('bd');
        return svg('0 0 300 300', '<defs><radialGradient id="' + g + '" cx=".45" cy=".45" r=".8"><stop offset="0" stop-color="#22382f"/><stop offset="1" stop-color="#070d0a"/></radialGradient></defs><rect width="300" height="300" fill="#030303"/><rect x="10" y="40" width="280" height="210" fill="#3a2616"/><rect x="20" y="50" width="260" height="190" fill="url(#' + g + ')"/><g fill="#cfe0d6" opacity=".1" font-family="serif" font-size="12"><text x="34" y="78">E = mc²</text><text x="180" y="226">v = λf</text></g><rect x="20" y="240" width="260" height="8" fill="#2a1a0e"/><text x="150" y="282" text-anchor="middle" font-size="10" fill="#3a4048" font-family="sans-serif">본관 3F 과학실</text>', '과학실 칠판');
      }
      case 'board_uv':
        return svg('0 0 300 300', '<text x="150" y="160" text-anchor="middle" font-size="40" font-weight="700" fill="#ff5a3d" font-family="monospace" transform="rotate(-4 150 155)" style="filter:drop-shadow(0 0 6px #ff3b2f)">8 - ? - 2 - 6</text><text x="150" y="214" text-anchor="middle" font-size="13" fill="#ff8a6e" font-family="sans-serif" opacity=".8" transform="rotate(3 150 210)">여섯 번째 자리에 앉지 마</text>', '형광 분필 글씨');
      case 'group': case 'group2': {
        const ppl = [[45, '#3f72c4'], [95, '#2c8c7c'], [145, '#e58e35'], [195, '#c24f7e'], [245, '#5b5f66']].map(([x, c]) => person(x, 120, 1.1, c, '#d9b48f')).join('');
        const sixth = name === 'group2' ? ghostFace(284, 112, 1.1) : '<g transform="translate(284 120) scale(1.1)"><path d="M-22 70c0-30 10-46 22-46s22 16 22 46z" fill="#1d2b3a"/><path d="M-15 -6c0-16 30-16 30 0v26h-30z" fill="#0b0d10"/></g>';
        return svg('0 0 320 260', '<rect width="320" height="260" fill="#10141a"/><rect x="20" y="20" width="200" height="40" fill="#14261e" stroke="#4a2f1e" stroke-width="3"/><text x="120" y="46" text-anchor="middle" font-size="12" fill="#cfe0d6" opacity=".6" font-family="sans-serif">2-8 야자 ♡ 6인방</text>' + ppl + sixth + '<rect y="210" width="320" height="50" fill="#0a0d11"/>', '2-8 야자 멤버 여섯 명');
      }
      case 'postit':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#14261e"/><g transform="rotate(-5 150 150)"><rect x="60" y="60" width="180" height="180" fill="#ffe680"/><text x="150" y="120" text-anchor="middle" font-size="16" fill="#3b3000" font-family="serif">두 번째 숫자는</text><text x="150" y="150" text-anchor="middle" font-size="16" fill="#3b3000" font-family="serif">매번 지워져 있음</text><text x="150" y="196" text-anchor="middle" font-size="13" fill="#6b5a00" font-family="serif">→ 유진이한테 물어볼 것</text></g>', '포스트잇');
      case 'car':
        return svg('0 0 300 220', '<rect width="300" height="220" fill="#1a1c1f"/><rect y="160" width="300" height="60" fill="#2a2c30"/><path d="M50 150l20-50h150l30 50z" fill="#d9dde2"/><rect x="40" y="140" width="220" height="40" rx="10" fill="#e9edf2"/><circle cx="85" cy="182" r="18" fill="#111"/><circle cx="215" cy="182" r="18" fill="#111"/><rect x="110" y="150" width="80" height="22" rx="3" fill="#fff" stroke="#333"/><text x="150" y="166" text-anchor="middle" font-size="13" font-weight="700" fill="#111" font-family="sans-serif">12가 3456</text>', '차 번호판 12가 3456');
      case 'gate':
        return svg('0 0 300 220', '<rect width="300" height="220" fill="#07090c"/><rect x="20" y="80" width="50" height="100" fill="#101419"/><rect x="230" y="80" width="50" height="100" fill="#101419"/><g stroke="#1b222a" stroke-width="4">' + [0, 1, 2, 3, 4, 5, 6].map((i) => '<path d="M' + (85 + i * 22) + ' 100v80"/>').join('') + '</g><text x="150" y="70" text-anchor="middle" font-size="12" fill="#3a4652" font-family="serif" letter-spacing="2">용인고등학교</text><circle cx="250" cy="50" r="5" fill="#ffd27a"/>', '정문 야경');
      case 'cat':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#3a2a20"/><g transform="translate(150 190)"><ellipse cx="0" cy="30" rx="80" ry="44" fill="#d9cbb8"/><circle cx="-40" cy="-20" r="40" fill="#e6d8c4"/><path d="M-72-40l6-36 22 22zM-8-40l-6-36-22 22z" fill="#e6d8c4"/><ellipse cx="-52" cy="-24" rx="5" ry="7" fill="#2a2018"/><ellipse cx="-28" cy="-24" rx="5" ry="7" fill="#2a2018"/><rect x="-56" y="14" width="32" height="14" rx="3" fill="#c94f4f"/><text x="-40" y="25" text-anchor="middle" font-size="10" fill="#fff" font-family="sans-serif">두부</text></g>', '고양이 두부');
      case 'panel':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#0d1014"/><rect x="70" y="40" width="160" height="220" rx="10" fill="#1d232b" stroke="#3a4552" stroke-width="3"/><rect x="90" y="60" width="120" height="40" rx="4" fill="#0a1a12"/><text x="150" y="87" text-anchor="middle" font-size="16" fill="#3fb37f" font-family="monospace">LOCKED</text><g fill="#2c3540">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => '<rect x="' + (98 + (i % 3) * 36) + '" y="' + (120 + Math.floor(i / 3) * 40) + '" width="28" height="28" rx="5"/>').join('') + '</g>', '중앙 현관 보안 패널');
      case 'cuesheet':
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#e9e6dc"/><text x="30" y="50" font-size="16" font-weight="700" fill="#222" font-family="sans-serif">큐시트 · 첫 방송</text><g font-size="13" fill="#333" font-family="monospace"><text x="30" y="90">04:04  ON AIR</text><text x="30" y="118">FM 108.0</text><text x="30" y="146">송출: 2-8 교실 스피커</text><text x="30" y="174">오프닝: 서하 / 멘트: 유진</text></g><text x="30" y="240" font-size="12" fill="#b23a3a" font-family="serif">종 치면 거꾸로 →</text>', '큐시트');
      case 'roll': {
        const names = (opt.names || ['?', '?', '?', '?', '?']).slice(0, 5).concat(['윤서하']);
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#f1eee4"/><text x="24" y="40" font-size="15" font-weight="700" fill="#222" font-family="sans-serif">야자 출석부 · 11/1</text>' + names.map((nm, i) => '<text x="30" y="' + (80 + i * 34) + '" font-size="14" fill="' + (i === 5 ? '#b11' : '#333') + '" font-family="serif">' + (i + 1) + '. ' + String(nm).replace(/[<&]/g, '') + '</text>').join('') + '<path d="M26 252h200" stroke="#b11" stroke-width="1.5" opacity=".6"/>', '출석부');
      }
      case 'dash':
        return svg('0 0 300 200', '<rect width="300" height="200" fill="#05070a"/><path d="M0 200L120 110h60L300 200z" fill="#14181c"/><circle cx="240" cy="40" r="4" fill="#ffd27a"/><path d="M240 40l-50 100h100z" fill="#ffd27a" opacity=".05"/>' + (opt.step >= 1 ? person(150, 95, 0.55, '#1d2b3a', '#0b0d10') : '') + '<text x="10" y="18" font-size="9" fill="#8ad" font-family="monospace">2026-11-01 04:04:0' + (opt.step || 0) + '  P-MODE</text>', '블랙박스 화면');
      case 'cctv_gate': case 'cctv_lab': case 'cctv_base': {
        const inner = name === 'cctv_gate' ? '<rect x="40" y="80" width="40" height="90" fill="#121619"/><rect x="220" y="80" width="40" height="90" fill="#121619"/><g stroke="#1a2026" stroke-width="3">' + [0, 1, 2, 3, 4, 5].map((i) => '<path d="M' + (95 + i * 22) + ' 100v70"/>').join('') + '</g>' + (opt.step >= 2 ? '<path d="M285 150l12 0 2 30h-12z" fill="#1d2b3a"/>' : '')
          : name === 'cctv_lab' ? '<rect x="40" y="40" width="220" height="110" fill="#0e1a14" stroke="#2a1a0e" stroke-width="5"/><g fill="#141a18">' + [0, 1, 2].map((i) => '<rect x="' + (40 + i * 80) + '" y="170" width="60" height="22"/>').join('') + '</g>'
            : '<rect x="60" y="40" width="180" height="140" fill="#14181c" stroke="#2a323b" stroke-width="3"/><g>' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '<rect x="' + (78 + (i % 4) * 40) + '" y="' + (60 + Math.floor(i / 4) * 60) + '" width="24" height="40" rx="3" fill="#20262d"/><rect x="' + (84 + (i % 4) * 40) + '" y="' + ((opt.step >= 1 ? 84 : 64) + Math.floor(i / 4) * 60) + '" width="12" height="12" fill="' + (opt.step >= 1 ? '#6b2a26' : '#3fb37f') + '"/>').join('') + '</g>';
        return svg('0 0 300 200', '<rect width="300" height="200" fill="#060807"/>' + inner + '<rect width="300" height="200" fill="#3fb37f" opacity=".05"/>', 'CCTV 화면');
      }
      case 'intro': {
        let desks = '';
        for (let i = 0; i < 6; i++) { const x = 30 + (i % 3) * 90, y = 120 + Math.floor(i / 3) * 74; desks += '<rect x="' + x + '" y="' + y + '" width="66" height="30" rx="3" fill="' + (i === 5 ? '#3a2f22' : '#2a2620') + '"/>'; }
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#0b0e12"/><rect x="20" y="20" width="260" height="70" fill="#14261e" stroke="#4a2f1e" stroke-width="4"/><text x="150" y="50" text-anchor="middle" font-size="13" fill="#cfe0d6" opacity=".7" font-family="serif">일어나. 서랍을 열어 봐.</text><text x="150" y="72" text-anchor="middle" font-size="13" fill="#ff7b6e" opacity=".8" font-family="serif">여섯 번째 자리에는 앉지 마.</text>' + desks + '<g transform="translate(260 205)">' + [0, 60, 120, 180, 240, 300].map((a) => '<ellipse cx="0" cy="-8" rx="3" ry="7" fill="#f1eee4" transform="rotate(' + a + ')"/>').join('') + '</g>', '야자실 칠판과 책상 여섯 개');
      }
      case 'jumpscare':
        return svg('0 0 300 400', '<rect width="300" height="400" fill="#000"/><path d="M40 400c0-120 20-260 110-300 90 40 110 180 110 300z" fill="#050505"/><path d="M70 150c0-70 40-110 80-110s80 40 80 110l-10 90h-140z" fill="#020202"/><ellipse cx="150" cy="190" rx="58" ry="80" fill="#d8d2c4"/><ellipse cx="128" cy="175" rx="13" ry="18" fill="#000"/><ellipse cx="172" cy="175" rx="13" ry="18" fill="#000"/><circle cx="128" cy="178" r="2" fill="#f33"/><circle cx="172" cy="178" r="2" fill="#f33"/><path d="M125 240q25 30 50 0q-25 12-50 0z" fill="#000"/><path d="M92 120c20 40 10 120 6 170M208 120c-20 40-10 120-6 170" stroke="#000" stroke-width="14" fill="none"/>', '');
      default:
        return svg('0 0 300 300', '<rect width="300" height="300" fill="#111"/>', '사진');
    }
  };

  /* ---------------- 지도 ---------------- */
  const PLACES = { gate: [150, 300], study: [196, 96], broadcast: [110, 120], lab: [228, 96], office: [96, 150] };
  A.map = function (kind, route) {
    if (kind === 'patrol') {
      const P = { p0: [5, 9], p1: [5, 6], p2: [2, 6], p3: [2, 3], p4: [5, 3], p5: [8, 3], p6: [8, 7] };
      const s = 30, pts = route.map((k) => P[k]).map(([x, y]) => [x * s + 15, y * s + 15]);
      let grid = '';
      for (let i = 0; i <= 10; i++) grid += '<path d="M' + (i * s + 15) + ' 15V315M15 ' + (i * s + 15) + 'H315" stroke="#16202a" stroke-width="1"/>';
      const labels = [['정문', 'p0', 0, 18], ['본관 앞', 'p1', 8, -8], ['교무실', 'p2', -10, 20], ['3층 계단', 'p3', -10, -10], ['복도', 'p4', 0, -10], ['과학실', 'p5', 8, -10], ['기계실 B1', 'p6', 8, 18]];
      let marks = '';
      pts.forEach(([x, y], i) => { marks += '<circle cx="' + x + '" cy="' + y + '" r="9" fill="#d2322d" stroke="#fff" stroke-width="1.5"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#fff" font-family="sans-serif">' + (i + 1) + '</text>'; });
      labels.forEach(([t, k, dx, dy]) => { const [x, y] = P[k]; marks += '<text x="' + (x * s + 15 + dx) + '" y="' + (y * s + 15 + dy) + '" font-size="10" fill="#9fb0bf" font-family="sans-serif">' + t + '</text>'; });
      return svg('0 0 330 330', '<rect width="330" height="330" fill="#0c1218"/>' + grid + '<rect x="45" y="75" width="255" height="90" fill="none" stroke="#2a3a4a" stroke-dasharray="4 4"/><text x="250" y="70" font-size="10" fill="#5b6c7c" font-family="sans-serif">본관</text><path d="M' + pts.map((p) => p.join(' ')).join(' L') + '" fill="none" stroke="#ff4a3d" stroke-width="3" stroke-linejoin="round" stroke-dasharray="7 5"><animate attributeName="stroke-dashoffset" from="24" to="0" dur="1s" repeatCount="indefinite"/></path>' + marks, '순찰 경로 지도');
    }
    if (kind === 'city') return svg('0 0 330 220', '<rect width="330" height="220" fill="#0c1218"/><g stroke="#1a2430" stroke-width="10"><path d="M0 60h330M0 150h330M80 0v220M230 0v220"/></g><circle cx="80" cy="60" r="7" fill="#4a7bd0"/><text x="92" y="56" font-size="10" fill="#9fb0bf" font-family="sans-serif">동래 꽃집</text><circle cx="230" cy="150" r="7" fill="#d2322d"/><text x="200" y="176" font-size="10" fill="#9fb0bf" font-family="sans-serif">용인고 주차장</text><path d="M80 60H230V150" fill="none" stroke="#4a7bd0" stroke-width="2.5" stroke-dasharray="6 4"/>', '시내 지도');
    const pts = (route || []).map((k) => PLACES[k] || [150, 150]);
    let marks = '';
    pts.forEach(([x, y], i) => { marks += '<circle cx="' + x + '" cy="' + y + '" r="8" fill="#d2322d" stroke="#fff" stroke-width="1.5"/><text x="' + x + '" y="' + (y + 3.5) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="sans-serif">' + (i + 1) + '</text>'; });
    return svg('0 0 300 330', '<rect width="300" height="330" fill="#0c1218"/><g font-family="sans-serif" font-size="10" fill="#9fb0bf"><rect x="20" y="190" width="150" height="100" rx="40" fill="#14241a" stroke="#244531" stroke-width="2"/><text x="95" y="244" text-anchor="middle">운동장</text><rect x="60" y="70" width="190" height="100" fill="#1a222c" stroke="#3a4757" stroke-width="2"/><text x="155" y="62" text-anchor="middle" fill="#cfd8e1">본관</text><text x="110" y="140" text-anchor="middle" font-size="9">2F 방송실</text><text x="196" y="118" text-anchor="middle" font-size="9">3F 야자실</text><text x="228" y="80" text-anchor="middle" font-size="9">3F 과학실</text><rect x="190" y="210" width="90" height="56" fill="#1d1f2a" stroke="#3d4058" stroke-width="2"/><text x="235" y="242" text-anchor="middle">급식실</text><rect x="120" y="296" width="60" height="18" fill="#1a222c" stroke="#3a4757"/><text x="150" y="326" text-anchor="middle" fill="#cfd8e1">정문</text></g>' + (pts.length ? '<path d="M' + pts.map((p) => p.join(' ')).join(' L') + '" fill="none" stroke="#ff4a3d" stroke-width="2.5" stroke-dasharray="6 5"/>' : '') + marks, '학교 지도');
  };

  /* ---------------- 앱 아이콘 ---------------- */
  const ICON = {
    calls: ['linear-gradient(160deg,#5BE07A,#27B24A)', '<path fill="#fff" d="M7.2 3.6c.6-.2 1.2 0 1.5.6l1.6 3.3c.3.6.1 1.2-.4 1.6l-1.4 1c.9 2 2.4 3.6 4.4 4.6l1.1-1.3c.4-.5 1.1-.6 1.6-.3l3.3 1.7c.5.3.8.9.6 1.5l-.6 2.1c-.3 1-1.2 1.6-2.2 1.5C9.3 19.6 4.4 14.7 3.6 7.3c-.1-1 .5-1.9 1.5-2.2z"/>'],
    sms: ['linear-gradient(160deg,#5BE07A,#27B24A)', '<path fill="#fff" d="M12 4.5c4.9 0 8.8 3.1 8.8 7s-3.9 7-8.8 7c-1 0-1.9-.1-2.8-.4-1.2.9-2.9 1.6-4.6 1.7.7-.8 1.2-1.7 1.4-2.6C4.3 16 3.2 13.9 3.2 11.5c0-3.9 3.9-7 8.8-7z"/>'],
    talk: ['linear-gradient(160deg,#5ad1b3,#1f7d68)', '<path fill="#fff" d="M12 4.2c4.8 0 8.6 3 8.6 6.9s-3.8 6.9-8.6 6.9c-.9 0-1.7-.1-2.5-.3L5.2 19.8l1.1-3.5C4.5 15 3.4 13.1 3.4 11.1 3.4 7.2 7.2 4.2 12 4.2z"/><text x="12" y="13.6" text-anchor="middle" font-size="5.5" font-weight="800" fill="#1f7d68" font-family="sans-serif">TALK</text>'],
    photos: ['linear-gradient(150deg,#F49B5A,#D6457A)', '<g fill="none" stroke="#fff" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 16l5.2-5 4 4 3-2.8L21 17"/></g><circle cx="16" cy="9" r="1.7" fill="#fff"/>'],
    camera: ['linear-gradient(160deg,#E4E4E8,#A7A7AD)', '<path fill="#1C1C1E" d="M4 7.5h3.2L8.8 5h6.4l1.6 2.5H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13.2" r="3.6" fill="none" stroke="#9A9AA0" stroke-width="1.6"/>'],
    notes: ['linear-gradient(#FFF 0 30%, #FFE07A 30%)', '<g fill="none" stroke="#7A5A00" stroke-width="1.8" stroke-linecap="round"><path d="M7 9h10M7 12.5h10M7 16h6"/></g>'],
    voice: ['#1C1C1E', '<g stroke="#FF453A" stroke-width="2" stroke-linecap="round"><path d="M6.5 9.5v5M9 7v10M11.5 10v4M14 5.5v13M16.5 9v6M19 11v2"/></g>'],
    calendar: ['#fff', '<text x="12" y="8.5" text-anchor="middle" font-size="4.6" fill="#FF3B30" font-weight="700" font-family="sans-serif">일요일</text><text x="12" y="19" text-anchor="middle" font-size="11" fill="#111" font-family="sans-serif">1</text>'],
    clock: ['#111', '<circle cx="12" cy="12" r="8.6" fill="#fff"/><path d="M12 6.5V12l3.5 2" stroke="#111" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r=".9" fill="#FF9500"/>'],
    maps: ['linear-gradient(150deg,#7FC7F5,#3F72C4)', '<path fill="#fff" d="M12 3.5a5.6 5.6 0 0 1 5.6 5.6c0 4.2-5.6 10.4-5.6 10.4S6.4 13.3 6.4 9.1A5.6 5.6 0 0 1 12 3.5z"/><circle cx="12" cy="9.1" r="2.1" fill="#3F72C4"/>'],
    weather: ['linear-gradient(170deg,#4AA3F0,#1E6FD0)', '<circle cx="9" cy="9" r="3.6" fill="#FFD43B"/><path fill="#fff" d="M8.5 19.5a3.8 3.8 0 0 1-.4-7.6 4.9 4.9 0 0 1 9.4 1.4 3.1 3.1 0 0 1-.4 6.2z"/>'],
    browser: ['linear-gradient(160deg,#4AB0FF,#1665D8)', '<g fill="none" stroke="#fff" stroke-width="1.7"><circle cx="12" cy="12" r="8.4"/><path d="M3.6 12h16.8M12 3.6c2.6 2.6 2.6 14.2 0 16.8M12 3.6c-2.6 2.6-2.6 14.2 0 16.8"/></g>'],
    settings: ['linear-gradient(160deg,#9AA1AB,#5E6670)', '<g fill="none" stroke="#fff" stroke-width="1.8"><circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/></g>'],
    mail: ['linear-gradient(160deg,#4AB0FF,#1665D8)', '<rect x="3.5" y="6" width="17" height="12" rx="2" fill="#fff"/><path d="M4 7l8 6 8-6" stroke="#1665D8" stroke-width="1.6" fill="none"/>'],
    files: ['linear-gradient(160deg,#4AB0FF,#1665D8)', '<path fill="#fff" d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4.5l2 2H19a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>'],
    snap: ['linear-gradient(45deg,#f9a03f,#d6457a,#7a3fd6)', '<rect x="4.5" y="4.5" width="15" height="15" rx="4.5" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.6" cy="7.4" r="1" fill="#fff"/>'],
    bank: ['linear-gradient(160deg,#3fb37f,#1d6b48)', '<text x="12" y="16" text-anchor="middle" font-size="12" font-weight="800" fill="#fff" font-family="sans-serif">D</text>'],
    shop: ['linear-gradient(160deg,#ff7a45,#d8432b)', '<path fill="#fff" d="M6 8h12l-1 11H7z"/><path d="M9 8a3 3 0 0 1 6 0" stroke="#fff" stroke-width="1.6" fill="none"/>'],
    eschool: ['linear-gradient(160deg,#3e5cb8,#1e2f6b)', '<text x="12" y="10.5" text-anchor="middle" font-size="5" font-weight="800" fill="#fff" font-family="sans-serif">e-교무</text><path d="M6 14h12M6 17h8" stroke="#fff" stroke-width="1.4"/>'],
    cctv: ['linear-gradient(160deg,#2b3440,#0e1318)', '<path fill="#fff" d="M3 8l12-3 2 5-12 3z"/><path d="M8 13v4h-3" stroke="#fff" stroke-width="1.6" fill="none"/><circle cx="18.5" cy="14" r="1.4" fill="#ff453a"/>'],
    walkie: ['linear-gradient(160deg,#5a6b3a,#2a3418)', '<rect x="7.5" y="7" width="9" height="13" rx="2" fill="#fff"/><path d="M14 7V3" stroke="#fff" stroke-width="1.6"/><rect x="9.5" y="9" width="5" height="3" fill="#2a3418"/>'],
    radio: ['linear-gradient(160deg,#FF9F45,#E0611C)', '<g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="8.5" width="17" height="11" rx="2.5"/><path d="M7 8.5L17 4"/><circle cx="15.5" cy="14" r="2.6"/><path d="M6.5 12.5h4M6.5 15.5h4"/></g>'],
    park: ['linear-gradient(160deg,#4a7bd0,#22407a)', '<rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="#fff" stroke-width="1.6"/><text x="12" y="16.2" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="sans-serif">P</text>'],
    ysecure: ['linear-gradient(160deg,#9fd3c7,#2f7a6a)', '<path fill="#fff" d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="M9 12l2 2 4-4" stroke="#2f7a6a" stroke-width="1.8" fill="none"/>']
  };
  const NAMES = { calls: '전화', sms: '메시지', talk: '톡', photos: '사진', camera: '카메라', notes: '메모', voice: '음성 메모', calendar: '캘린더', clock: '시계', maps: '지도', weather: '날씨', browser: '인터넷', settings: '설정', mail: '메일', files: '파일', snap: '스냅', park: '주차관리', bank: '다운뱅크', shop: '택배', eschool: 'e-교무', cctv: '세이프캠', walkie: '무전기', radio: '송출 모니터', ysecure: 'Y-Secure' };
  A.appIcon = (app) => ICON[app] || ['#333', ''];
  A.appName = (app) => NAMES[app] || app;
  A.iconSvg = (app) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[app] ? ICON[app][1] : '') + '</svg>';

  window.Art = A;
})();
