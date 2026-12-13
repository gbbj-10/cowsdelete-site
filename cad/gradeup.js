/* v1.10.42 (12-13 조미료님): 등급이 오르면 오른 이유 팝업 — "2일 동안 뜨게 / 오늘은 보지않기 체크칸 / 체크칸 누르면 팝업이 꺼지게"
   - 서버 grade_events(등급이 오를 때마다 refresh_grades 가 한 줄) → grade_up_my(): 최근 2일 안에 오른 것 + 지금 점수의 이유
   - 로그인해서 도면 화면이 열리면 한 번(탭마다), 새 소식 팝업(#mnWrap)이 떠 있으면 닫힌 뒤에. 오늘 출석으로 점수가 올라 등급이 바뀐 때도 바로
   - [오늘 보지 않기] 체크 → 바로 닫히고 오늘(한국 날짜)은 안 뜸, 내일 다시(오른 지 2일까지). [확인] 은 이 탭에서만 닫음
   - 12-13: '블록 공유를 해 보세요!' 안내 + [블록 공유하기](공유 창) · [커뮤니티에 글 남기기](엔지니어 갤러리 /board/)
   - 기록: GRADEUP_SHOW · GRADEUP_HIDE · GRADEUP_SHARE · GRADEUP_BOARD */
(() => {
  const GRADES = ['', '기능사', '산업기사', '기사', '기술사', '명장']; GRADES[9] = '운영자';
  const K_HIDE = 'muccacad.local.gradeup.hide', K_SEEN = 'muccacad.gradeup.seen';
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (_) { return null; } };
  const evt = c => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: c }); } catch (_) { } };
  const sb = () => window.__muccaCloud && window.__muccaCloud.sb;
  const gimg = g => { g = (g | 0) === 9 ? 9 : Math.min(5, Math.max(1, g | 0 || 1)); return `/assets/grade/g${g}.png`; };

  function css() {
    if (document.getElementById('guStyle')) return;
    const s = document.createElement('style'); s.id = 'guStyle';
    s.textContent = `
#guWrap{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.38);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#guCard{width:min(420px,100%);background:#fff;color:#1d1d1f;border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.35);padding:30px 28px 20px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif}
#guCard .eb{font-size:13px;font-weight:600;color:#bf8a00;letter-spacing:.02em;margin:0 0 10px}
#guCard .gs{display:flex;align-items:center;justify-content:center;gap:14px;margin:4px 0 12px}
#guCard .gs img{width:52px;height:52px}#guCard .gs img.o{width:38px;height:38px;opacity:.45;filter:grayscale(1)}
#guCard .gs span{font-size:22px;color:#86868b}
#guCard h3{font-size:26px;line-height:1.25;margin:0 0 6px;font-weight:700;letter-spacing:-.02em}
#guCard .sub{font-size:14px;color:#6e6e73;margin:0 0 16px}
#guCard ul{list-style:none;padding:0;margin:0 0 18px;text-align:left;background:#f5f5f7;border-radius:14px}
#guCard li{display:flex;justify-content:space-between;gap:10px;padding:10px 14px;font-size:14px;border-top:1px solid #e8e8ed}
#guCard li:first-child{border-top:0}#guCard li b{font-weight:600;color:#1d1d1f;white-space:nowrap}
#guCard li.t{color:#a05a00;font-weight:600}
#guCard .tip{background:#fff8e6;border:1px solid #f5d98b;border-radius:14px;padding:12px 14px;margin:0 0 14px;text-align:left;font-size:13.5px;line-height:1.55;color:#5c4400}
#guCard .tip b{display:block;font-size:15px;color:#1d1d1f;margin-bottom:2px}
#guCard .acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}
#guCard .acts button{border:1px solid #d2d2d7;background:#fff;border-radius:12px;padding:10px 6px;font-size:14px;font-weight:600;color:#1d1d1f;cursor:pointer}
#guCard .acts button.p{background:#f1c232;border-color:#f1c232}
#guCard .ok{width:100%;border:0;border-radius:12px;background:#1d1d1f;color:#fff;font-size:15px;font-weight:600;padding:12px;cursor:pointer}
#guCard label{display:inline-flex;align-items:center;gap:6px;margin-top:12px;font-size:13px;color:#6e6e73;cursor:pointer;user-select:none}
#guCard label input{width:16px;height:16px;cursor:pointer}`;
    document.head.append(s);
  }
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

  function show(d) {
    if (document.getElementById('guWrap')) return;
    css();
    const wrap = el('div'); wrap.id = 'guWrap'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', '등급 상승');
    const card = el('div'); card.id = 'guCard';
    card.append(el('p', 'eb', '등급이 올랐습니다'));
    const gs = el('div', 'gs');
    const io = el('img', 'o'); io.src = gimg(d.old); io.alt = '';
    const inew = el('img'); inew.src = gimg(d.new); inew.alt = '';
    gs.append(io, el('span', null, '→'), inew); card.append(gs);
    card.append(el('h3', null, `${GRADES[d.new] || ''} 달성`));
    const ro = w => { const c = (w || ' ').charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? w + '으로' : w + '로'; };
    card.append(el('p', 'sub', `${GRADES[d.old] || ''}에서 ${ro(GRADES[d.new] || '')} 올랐어요. 올라간 이유는 이렇습니다.`));
    const ul = el('ul');
    const li = (a, b, cls) => { const x = el('li', cls || null); x.append(el('span', null, a), el('b', null, b)); ul.append(x); };
    if (d.tree_bonus > 0 && d.tree_tier) li(`무카트리 ${String(d.tree_tier).toUpperCase()} 회원`, `+${d.tree_bonus}단계`, 't');
    if (d.new === 5) li('기여 점수 전체 상위 10%', '명장');
    li('기여 점수 합계', `${d.points | 0}점`);
    if (d.share) li('공유 확정', `${d.share}개 × 1점`);
    if (d.copies) li('다른 사람이 내 블록 가져감', `${d.copies}번 × 1점`);
    if (d.answers) li('요청에 답해 채택', `${d.answers}번 × 2점`);
    if (d.attend) li('출석 (5일마다 1점)', `${d.attend}일 → ${Math.floor(d.attend / 5)}점`);
    card.append(ul);
    /* 12-13 조미료님: "블록 공유를 해보세요! · 점수를 올릴 수 있다고 명시 · 커뮤니티 글 남기는 것도 유도" */
    const tip = el('div', 'tip'); tip.append(el('b', null, '블록 공유를 해 보세요!'), document.createTextNode('공유가 확정되면 +1점, 다른 회원이 내 블록을 가져갈 때마다 +1점이 쌓여 다음 등급이 빨라집니다. 커뮤니티(엔지니어 갤러리)에 작업 이야기나 질문도 남겨 보세요.'));
    card.append(tip);
    const acts = el('div', 'acts');
    const bS = el('button', 'p', '블록 공유하기'); bS.type = 'button';
    const bB = el('button', null, '커뮤니티에 글 남기기'); bB.type = 'button';
    acts.append(bS, bB); card.append(acts);
    const ok = el('button', 'ok', '확인'); ok.type = 'button';
    const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; lab.append(cb, document.createTextNode('오늘 보지 않기'));
    card.append(ok, lab); wrap.append(card); document.body.append(wrap);
    const close = () => wrap.remove();
    bS.onclick = () => { evt('GRADEUP_SHARE'); close(); const bar = document.getElementById('bPanel') && document.getElementById('bPanel').parentNode; const b = bar && [...bar.querySelectorAll('button')].find(x => x.textContent.trim() === '공유'); if (b) b.click(); else window.open('/community/', '_blank', 'noopener'); };
    bB.onclick = () => { evt('GRADEUP_BOARD'); window.open('/board/', '_blank', 'noopener'); };
    ok.onclick = close;
    cb.onchange = () => { if (cb.checked) { ls(K_HIDE, today() + ':' + d.id); evt('GRADEUP_HIDE'); close(); } };
    wrap.addEventListener('pointerdown', e => { if (e.target === wrap) close(); });
    addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && wrap.isConnected) { close(); removeEventListener('keydown', esc); } });
    evt('GRADEUP_SHOW');
  }

  let busy = false;
  async function check(force) {
    if (busy) return; const c = sb(); if (!c) return;
    if (!force && ss(K_SEEN)) return;
    busy = true;
    try {
      const { data: s } = await c.auth.getSession(); if (!s || !s.session) return;
      const { data: d, error } = await c.rpc('grade_up_my'); if (error || !d || !(d.new > d.old)) return;
      if (ls(K_HIDE) === today() + ':' + d.id) return;
      if (ss(K_SEEN) === String(d.id)) return; /* 이 탭에서 이미 본 것 */
      const go = () => { if (document.getElementById('mnWrap')) return setTimeout(go, 800); ss(K_SEEN, String(d.id)); show(d); };
      go();
    } catch (_) { } finally { busy = false; }
  }
  /* 로그인 뒤 한 번 (새 소식 팝업 다음) */
  setTimeout(() => check(false), 2500);
  try { const c = sb(); c && c.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_IN') setTimeout(() => check(false), 2500); }); } catch (_) { }
  /* 출석·공유 등으로 이 탭에서 점수가 바뀐 뒤 다시 확인 (출석부가 부름) */
  window.__muccaGradeUp = { check: () => check(true), show };
  if (/[?&]gradeup=1\b/.test(location.search)) setTimeout(() => show({ id: 0, old: 1, new: 2, points: 3, share: 1, copies: 0, answers: 0, attend: 10, tree_tier: 'pro', tree_bonus: 1 }), 1500);
})();
