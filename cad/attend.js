/* v1.10.40 (12-13 조미료님): 무카 CAD 출석부 — "지속사용자가 생겨나는 만큼 출석부를 만들어서 랭킹을 보여주려고해 / 깃허브(잔디)처럼 /
   사람들의 부지런함으로 성취도를 느끼게 / 무카캐드를 들어와서 명령어 사용 및 5분이상 사용해야 출석 / 잔디는 카우스소거법 마크로"
   - 출석 조건: 한국 날짜 하루 동안 이 브라우저에서 ① 마우스·키보드 입력이 있었던 '분'이 5분 이상 ② 명령을 1번 이상(명령줄·버튼·단축키 = startTool, 또는 AI 가 그림)
   - 조건이 되면 서버 함수 attend_mark 로 기록(로그인 필요, 같은 날은 한 번만 새로 셈). 사용 분이 30·60·120·240분을 넘을 때 분만 늘려 잔디 진하기에 씀
   - 출석부 창: 연속·최고·누적·이번 달, 최근 53주 잔디(출석한 날 = 카우스 소거법 마크), 연속 출석일 랭킹(운영자 제외), 출석 5일마다 등급 점수 1점
   - 명령: 출석부 · 출석 · 잔디 · ATTEND · 상단 [출석] 버튼
   - 기록: ATTEND_OPEN(창 열기) · ATTEND_MARK(오늘 첫 출석) · ATTEND_FAIL_<원인> */
(() => {
  const KEY = 'muccacad.local.attend'; /* 'muccacad.local.' = 서버 설정 동기화에서 빠지는 값 */
  const MARK = '/assets/attend-mark.png', MARK2 = '/assets/attend-mark@2x.png';
  const NEED_MIN = 5, NEED_CMD = 1, STEPS = [30, 60, 120, 240];
  const kst = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
  const evt = c => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: c }); } catch (_) { } };
  const cloud = () => window.__muccaCloud && window.__muccaCloud.sb;

  /* ---- 오늘 사용 분·명령 수 (새로고침해도 이어서 셈) ---- */
  let st = load();
  function load() { let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { } return v && v.d === kst() ? v : { d: kst(), m: 0, c: 0, done: false, sent: 0 }; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { } }
  function roll() { if (st.d !== kst()) { st = { d: kst(), m: 0, c: 0, done: false, sent: 0 }; stats = stats ? { ...stats, done: false } : stats; save(); paintBtn(); } }
  let hit = false;
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, () => { hit = true; }, { passive: true, capture: true });
  setInterval(() => { roll(); if (hit && document.visibilityState === 'visible') { st.m++; save(); check(); paintBtn(); } hit = false; }, 60000);
  const bump = () => { roll(); st.c++; save(); check(); };
  const hookTool = () => {
    if (typeof window.startTool !== 'function' || window.startTool.__att) return;
    const o = window.startTool;
    const w = function (name) { try { if (name && name !== 'select' && name !== 'pan' && name !== 'attend') bump(); } catch (_) { } return o.apply(this, arguments); };
    w.__att = 1; window.startTool = w;
  };
  const hookEvt = () => {
    if (typeof window.__muccaEvt !== 'function' || window.__muccaEvt.__att) return;
    const o = window.__muccaEvt;
    const w = function (k, d) { try { if (d && d.cmd === 'AI_DRAW') bump(); } catch (_) { } return o.apply(this, arguments); };
    Object.assign(w, o); w.__att = 1; window.__muccaEvt = w;
  };
  hookTool(); hookEvt(); setTimeout(() => { hookTool(); hookEvt(); }, 1500);

  /* ---- 서버 ---- */
  let stats = null, busy = false;
  async function signedIn() { const sb = cloud(); if (!sb) return false; try { const { data } = await sb.auth.getSession(); return !!(data && data.session); } catch (_) { return false; } }
  async function check() {
    if (busy || st.m < NEED_MIN || st.c < NEED_CMD) return;
    const step = STEPS.filter(s => st.m >= s).length + 1; /* 1 = 첫 출석, 2~ = 30·60·120·240분 넘음 */
    if (st.done && st.sent >= step) return;
    if (!(await signedIn())) return;
    busy = true;
    try {
      const { data, error } = await cloud().rpc('attend_mark', { p_minutes: st.m, p_cmds: st.c });
      if (error) { evt('ATTEND_FAIL_' + (/fetch|network/i.test(error.message) ? 'NET' : 'RPC')); return; }
      if (data && data.ok) {
        const first = !st.done; st.done = true; st.sent = step; save(); stats = { ...(stats || {}), ...data };
        if (data.new) { evt('ATTEND_MARK'); try { toast(`오늘 출석 완료 · 연속 ${data.streak}일`); log(`🐮 오늘 출석 완료 — 연속 ${data.streak}일 · 누적 ${data.total}일 (상단 [출석]에서 출석부·랭킹 보기)`, 'ok'); } catch (_) { } }
        else if (first) { /* 다른 탭·기기에서 이미 출석 */ }
        paintBtn(); if (dlg && dlg.isConnected) render(); if (data.new) { loadRank(); setTimeout(() => { try { window.__muccaGradeUp && window.__muccaGradeUp.check(); } catch (_) { } }, 1500); }
      }
    } catch (_) { evt('ATTEND_FAIL_NET'); } finally { busy = false; }
  }
  async function loadMine() { if (!(await signedIn())) return null; try { const { data } = await cloud().rpc('attend_my'); if (data) { stats = data; if (data.done && !st.done) { st.done = true; st.sent = Math.max(st.sent, 1); save(); } } return data; } catch (_) { return null; } }
  /* 12-13 조미료님 "출석 순위 옆에 점수 순위도" — 연속 출석 + 기여 점수 순위를 같이 받음 */
  let prank = [];
  async function loadRank() {
    const sb = cloud(); if (!sb) return [];
    try {
      const [a, p] = await Promise.all([sb.rpc('attend_ranking', { p_limit: 10 }), sb.rpc('points_ranking', { p_limit: 10 })]);
      const R = (a && a.data) || []; prank = (p && p.data) || []; paintRibbon(R, prank); return R;
    } catch (_) { return []; }
  }
  const gsrc = g => { g = (g | 0) === 9 ? 9 : Math.min(5, Math.max(1, g | 0 || 1)); return `/assets/grade/g${g}.png`; };
  /* 리본 오른쪽 (예전 광고 자리): 명예의 전당 — 🔥 연속 출석 1~3위 | ⭐ 점수 1~3위 (좁은 화면은 출석만) — 누르면 출석부 */
  function paintRibbon(R, P) {
    const box = document.getElementById('ribbonRank'); if (!box) return;
    box.title = '명예의 전당 — 연속 출석·기여 점수 1~3위 (눌러서 출석부·10위까지 보기)'; box.onclick = () => open();
    box.textContent = '';
    const A3 = (R || []).filter(r => r.rk <= 3).slice(0, 3), P3 = (P || []).filter(r => r.rk <= 3).slice(0, 3);
    if (!A3.length && !P3.length) { box.hidden = true; return; } /* 12-13 조미료님: 빈 안내 문구 없앰 — 1위가 생기기 전에는 칸을 숨김 */
    box.hidden = false;
    const h = document.createElement('div'); h.className = 'h'; const t = document.createElement('b'); t.textContent = '🏆 명예의 전당'; h.append(t, document.createTextNode('출석부 ›')); box.append(h);
    const cols = document.createElement('div'); cols.className = 'cols'; box.append(cols);
    const col = (cls, label, rows, val) => {
      const c = document.createElement('div'); c.className = 'col ' + cls; const lb = document.createElement('div'); lb.className = 'lb'; lb.textContent = label; c.append(lb);
      if (!rows.length) { const e = document.createElement('div'); e.className = 'r0'; e.textContent = '—'; c.append(e); }
      for (const r of rows) {
        const row = document.createElement('div'); row.className = 'r' + (r.me ? ' me' : '');
        const md = document.createElement('span'); md.textContent = r.rk === 1 ? '🥇' : r.rk === 2 ? '🥈' : '🥉';
        const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.nickname;
        const gi = document.createElement('img'); gi.src = gsrc(r.grade); gi.alt = ''; nm.append(gi);
        const d = document.createElement('span'); d.className = 'd'; d.textContent = val(r);
        row.append(md, nm, d); c.append(row);
      }
      cols.append(c);
    };
    col('ca', '🔥 연속 출석', A3, r => r.streak + '일');
    col('cp', '⭐ 기여 점수', P3, r => r.points + '점');
    box.classList.toggle('only-p', !A3.length);
  }
  setTimeout(() => { loadRank(); }, 800); setInterval(() => { if (document.visibilityState === 'visible') loadRank(); }, 10 * 60 * 1000);

  /* ---- 상단 [출석] 버튼 ---- */
  const css = document.createElement('style');
  css.textContent = `
  .att-btn{display:inline-flex;align-items:center;gap:4px}
  .att-btn img{width:18px;height:18px;opacity:.45;filter:grayscale(1)}
  .att-btn.on img{opacity:1;filter:none}
  .att-btn b{font-size:12px;color:#f1c232;font-weight:700}
  .att{width:100%;min-width:0;color:var(--ink,#e8e8e8)}
  .att .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 12px}
  .att .stats div{background:#161b22;border:1px solid #2a313c;border-radius:8px;padding:10px 12px}
  .att .stats b{display:block;font-size:24px;color:#f1c232;line-height:1.2}
  .att .stats span{font-size:12px;color:#9aa4b2}
  .att .today{margin:0 0 12px;padding:9px 12px;border-radius:8px;background:#1d2430;font-size:14px}
  .att .today.ok{background:#16301f;color:#8fe3a6}
  .att .bar{height:6px;border-radius:3px;background:#2a313c;margin-top:6px;overflow:hidden}.att .bar i{display:block;height:100%;background:#f1c232}
  .att .grasswrap{overflow-x:auto;padding:4px 0 6px;border:1px solid #2a313c;border-radius:8px;background:#0e1116}
  .att .grass{display:grid;grid-template-rows:12px repeat(7,12px);grid-auto-flow:column;grid-auto-columns:12px;gap:3px;padding:6px 10px 4px 30px;position:relative;width:max-content;margin:0 auto}
  .att .grass .c{width:12px;height:12px;border-radius:3px;background:#1b2129}
  .att .grass .c.f{background:transparent}
  .att .grass .c.y{background:url(${MARK}) center/contain no-repeat;background-image:image-set(url(${MARK}) 1x,url(${MARK2}) 2x)}
  .att .grass .c.l1{opacity:.45}.att .grass .c.l2{opacity:.72}.att .grass .c.l3{opacity:1}.att .grass .c.l4{opacity:1;filter:drop-shadow(0 0 3px rgba(241,194,50,.75))}
  .att .grass .c.t{outline:1px solid #f1c232;outline-offset:1px}
  .att .grass .mo{font-size:10px;color:#9aa4b2;white-space:nowrap;height:12px;line-height:12px}
  .att .grass .dw{position:absolute;left:6px;font-size:10px;color:#9aa4b2;line-height:12px}
  .att .legend{display:flex;align-items:center;gap:4px;justify-content:flex-end;font-size:11px;color:#9aa4b2;margin:6px 0 2px}
  .att .legend .c{width:12px;height:12px;border-radius:3px;background:#1b2129;display:inline-block}
  .att .legend .c.y{background:url(${MARK}) center/contain no-repeat}
  .att .rule{font-size:12px;color:#9aa4b2;margin:6px 0 14px;line-height:1.6}
  .att h4{margin:4px 0 8px;font-size:15px}
  .att table{width:100%;border-collapse:collapse;font-size:14px}
  .att td,.att th{padding:6px 8px;border-bottom:1px solid #222a35;text-align:left}
  .att th{font-size:12px;color:#9aa4b2;font-weight:400}
  .att td.n{text-align:right;font-variant-numeric:tabular-nums}.att th.n{text-align:right}
  .att tr.me td{background:#2a2410;color:#f6d77a}
  .att td .gr{width:16px;height:16px;vertical-align:-3px;margin-left:4px}
  .att .rk1{color:#f1c232;font-weight:700}
  .att .empty{color:#9aa4b2;font-size:13px;padding:10px 4px}
  @media (max-width:640px){.att .stats{grid-template-columns:repeat(2,1fr)}}
  #ribbonRank{grid-column:2;grid-row:2;align-self:center;justify-self:end;margin:4px 12px 4px 6px;width:440px;background:#121821;border:1px solid #2a313c;border-radius:8px;padding:6px 10px 5px;cursor:pointer;color:var(--ink,#e8e8e8);font-size:13px}
  #ribbonRank:hover{border-color:#f1c232}
  #ribbonRank .h{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#9aa4b2;margin-bottom:3px}
  #ribbonRank .h b{color:#f1c232;font-weight:700;font-size:12.5px}
  #ribbonRank .cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  #ribbonRank .lb{font-size:11px;color:#9aa4b2;height:15px}
  #ribbonRank .r0{color:#5b6573;height:20px;line-height:20px}
  #ribbonRank .r{display:grid;grid-template-columns:20px minmax(0,1fr) auto;align-items:center;gap:3px;height:19px}
  #ribbonRank .r .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #ribbonRank .r .nm img{width:14px;height:14px;vertical-align:-2px;margin-left:3px}
  #ribbonRank .r .d{color:#f1c232;font-variant-numeric:tabular-nums;font-weight:600}
  #ribbonRank .r.me .nm{color:#f6d77a}
  #ribbonRank .e{font-size:12px;color:#9aa4b2;line-height:1.5;padding:2px 0}
  @media (max-width:1499px){#ribbonRank{width:230px}#ribbonRank .cols{grid-template-columns:1fr}#ribbonRank .cp{display:none}#ribbonRank.only-p .cp{display:block}#ribbonRank.only-p .ca{display:none}}
  @media (max-width:1279px){#ribbonRank{display:none!important}}
  .att .rk2{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  @media (max-width:700px){.att .rk2{grid-template-columns:1fr}}`;
  document.head.append(css);
  const btn = document.createElement('button');
  btn.className = 'tbtn att-btn'; btn.type = 'button';
  btn.innerHTML = `<img src="${MARK}" srcset="${MARK} 1x, ${MARK2} 2x" alt=""><span>출석</span><b hidden></b>`;
  btn.onclick = () => open();
  function placeBtn() {
    if (btn.isConnected) return true;
    const bar = document.getElementById('bPanel') && document.getElementById('bPanel').parentNode; if (!bar) return false;
    const q = [...bar.children].find(x => x.textContent.trim() === '문의'); if (!q) return false;
    bar.insertBefore(btn, q); return true;
  }
  function paintBtn() {
    const done = st.done || (stats && stats.done), s = stats ? stats.streak : 0, b = btn.querySelector('b');
    btn.classList.toggle('on', !!done);
    b.hidden = !s; b.textContent = s ? s + '일' : '';
    btn.title = done ? `오늘 출석 완료 · 연속 ${s}일 — 출석부·랭킹 보기` : `오늘 출석까지: 사용 ${Math.min(st.m, NEED_MIN)}/${NEED_MIN}분 · 명령 ${Math.min(st.c, NEED_CMD)}/${NEED_CMD}번 — 출석부·랭킹 보기`;
  }
  const tryPlace = (n = 0) => { if (!placeBtn() && n < 40) setTimeout(() => tryPlace(n + 1), 250); else paintBtn(); };
  tryPlace();
  /* 로그인 상태가 정해지면 내 출석 불러오기 (로그인 직후 조건이 이미 됐으면 바로 출석) */
  setTimeout(async () => { await loadMine(); paintBtn(); check(); try { cloud() && cloud().auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN') loadMine().then(() => { paintBtn(); check(); }); if (ev === 'SIGNED_OUT') { stats = null; paintBtn(); } }); } catch (_) { } }, 1200);

  /* ---- 출석부 창 ---- */
  let dlg = null, rank = null, mine = null, logged = false;
  async function open() {
    evt('ATTEND_OPEN');
    const box = document.createElement('div'); box.className = 'att'; box.innerHTML = '<p class="empty">불러오는 중…</p>';
    if (dlg && dlg.isConnected) dlg.remove();
    dlg = modal('출석부', [box]); { const sh = dlg.querySelector('.sheet'); if (sh) sh.style.width = 'min(920px,100%)'; }
    roll(); logged = await signedIn();
    [mine, rank] = await Promise.all([logged ? loadMine() : null, loadRank()]);
    paintBtn(); render();
  }
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  function render() {
    const box = dlg && dlg.querySelector('.att'); if (!box) return;
    const S = mine || stats || { streak: 0, best: 0, total: 0, month: 0, done: false, days: [] };
    box.textContent = '';
    /* 숫자 4칸 */
    const stt = el('div', 'stats');
    for (const [v, l] of [[S.streak, '연속 출석'], [S.best, '최고 연속'], [S.total, '누적 출석'], [S.month, '이번 달']]) { const d = el('div'); d.append(el('b', null, (v | 0) + '일'), el('span', null, l)); stt.append(d); }
    box.append(stt);
    /* 오늘 */
    const done = st.done || S.done;
    const td = el('div', 'today' + (done ? ' ok' : ''));
    if (!logged) td.textContent = '로그인하면 오늘부터 출석이 기록됩니다. (오늘 사용 ' + st.m + '분 · 명령 ' + st.c + '번)';
    else if (done) td.textContent = `✓ 오늘 출석 완료 · 오늘 사용 ${st.m}분 · 명령 ${st.c}번`;
    else {
      const left = [st.m < NEED_MIN ? `${NEED_MIN - st.m}분 더 사용` : '', st.c < NEED_CMD ? '명령 1번 사용' : ''].filter(Boolean).join(' · ');
      td.textContent = `오늘 출석까지: ${left} (지금 ${st.m}/${NEED_MIN}분 · 명령 ${Math.min(st.c, NEED_CMD)}/${NEED_CMD}번)`;
      const bar = el('div', 'bar'), i = el('i'); i.style.width = Math.min(100, (Math.min(st.m, NEED_MIN) / NEED_MIN * 80 + (st.c >= NEED_CMD ? 20 : 0))) + '%'; bar.append(i); td.append(bar);
    }
    box.append(td);
    /* 잔디 53주 (일~토 세로), 출석한 날 = 카우스 소거법 마크 */
    const days = new Map((S.days || []).map(([d, m]) => [d, m | 0]));
    if (done && !days.has(st.d)) days.set(st.d, Math.max(st.m, NEED_MIN));
    const wrap = el('div', 'grasswrap'), g = el('div', 'grass');
    const today = new Date(st.d + 'T00:00:00Z'), dow = today.getUTCDay();
    const start = new Date(today.getTime() - (52 * 7 + dow) * 864e5);
    let lastMo = -1;
    for (let w = 0; w < 53; w++) {
      const first = new Date(start.getTime() + w * 7 * 864e5), mo = first.getUTCMonth();
      const lab = el('div', 'mo', mo !== lastMo && first.getUTCDate() <= 7 ? (mo + 1) + '월' : ''); if (lab.textContent) lastMo = mo; g.append(lab);
      for (let k = 0; k < 7; k++) {
        const dt = new Date(start.getTime() + (w * 7 + k) * 864e5), key = dt.toISOString().slice(0, 10);
        const c = el('div', 'c');
        if (dt > today) { c.classList.add('f'); g.append(c); continue; }
        const m = days.get(key);
        if (m != null) { c.classList.add('y', m >= 120 ? 'l4' : m >= 60 ? 'l3' : m >= 30 ? 'l2' : 'l1'); c.title = `${key} · 출석 · ${m}분`; }
        else c.title = key;
        if (key === st.d) c.classList.add('t');
        g.append(c);
      }
    }
    for (const [i, t] of [[2, '월'], [4, '수'], [6, '금']]) { const d = el('div', 'dw', t); d.style.top = (6 + i * 15) + 'px'; g.append(d); }
    wrap.append(g); box.append(wrap);
    const lg = el('div', 'legend'); lg.append(el('span', null, '적음'));
    for (const o of [0, .45, .72, 1]) { const c = el('span', 'c' + (o ? ' y' : '')); if (o) c.style.opacity = o; lg.append(c); }
    lg.append(el('span', null, '많음 (하루 사용 5·30·60·120분)')); box.append(lg);
    box.append(el('p', 'rule', '무카 CAD에서 하루(한국 시간 0~24시) 5분 이상 쓰고 명령을 1번 이상 쓰면 출석됩니다. 출석한 날에는 카우스 소거법 마크가 찍히고, 출석 5일마다 등급 점수 1점이 쌓입니다.'));
    requestAnimationFrame(() => { wrap.scrollLeft = wrap.scrollWidth; });
    /* 랭킹: 🔥 연속 출석 | ⭐ 기여 점수 (12-13 조미료님 "출석 순위 옆에 점수 순위도") — 각 10위 + 내 순위 */
    const two = el('div', 'rk2'); box.append(two);
    const table = (title, R, heads, cells, empty) => {
      const c = el('div'); c.append(el('h4', null, title)); two.append(c);
      if (!R.length) { c.append(el('p', 'empty', empty)); return; }
      const tb = el('table'), hd = el('tr'); for (const [t, cl] of heads) hd.append(el('th', cl || null, t)); tb.append(hd);
      let gap = false;
      for (let i = 0; i < R.length; i++) {
        const r = R[i];
        if (i > 0 && r.me && R[i - 1].rk < r.rk - 1 && r.rk > 10 && !gap) { gap = true; const tr = el('tr'); const td2 = el('td', null, '…'); td2.colSpan = heads.length; tr.append(td2); tb.append(tr); }
        const tr = el('tr', r.me ? 'me' : null);
        tr.append(el('td', r.rk === 1 ? 'rk1' : null, r.rk === 1 ? '🥇 1' : r.rk === 2 ? '🥈 2' : r.rk === 3 ? '🥉 3' : String(r.rk)));
        const nm = el('td', null, r.nickname + (r.me ? ' (나)' : '')); const gi = el('img', 'gr'); gi.src = gsrc(r.grade); gi.alt = ''; nm.append(gi); tr.append(nm);
        for (const v of cells(r)) tr.append(el('td', 'n', v));
        tb.append(tr);
      }
      c.append(tb);
    };
    table('🔥 연속 출석 랭킹', rank || [], [['순위'], ['닉네임'], ['연속', 'n'], ['누적', 'n']], r => [r.streak + '일', r.total + '일'], '아직 출석한 사람이 없습니다. 오늘 첫 출석의 주인공이 되어 보세요!');
    table('⭐ 기여 점수 랭킹', prank || [], [['순위'], ['닉네임'], ['점수', 'n']], r => [r.points + '점'], '아직 점수가 있는 회원이 없습니다.');
    box.append(el('p', 'rule', '기여 점수: 공유 확정 1점 · 다른 회원이 내 블록을 가져갈 때마다 1점 · 요청 채택 2점 · 출석 5일마다 1점'));
  }

  /* ---- 명령 ---- */
  try {
    TOOLS.attend = () => { open(); return null; };
    Object.assign(ALIAS, { ATTEND: 'attend', ATTENDANCE: 'attend' });
    Object.assign(CMD_KO, { attend: '출석부' });
    Object.assign(KO_CMD, { 출석부: 'attend', 출석: 'attend', 잔디: 'attend', 출첵: 'attend', 출석체크: 'attend', 랭킹: 'attend' });
  } catch (_) { }
  window.__muccaAttend = { state: () => ({ ...st }), stats: () => stats, open, check, tick: () => { hit = true; st.m++; save(); check(); paintBtn(); } };
})();
