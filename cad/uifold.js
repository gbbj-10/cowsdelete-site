/* 무카 CAD — 화면 칸 접기 (v1.10.54, 2026-12-19 조미료님)
   "AI 연결 버튼 아래에 화살표 → 리본 접기 / 명령 행 오른쪽 끝 화살표 → 명령 기록 접기 /
    AI 그리기 왼쪽 화살표 → 오른쪽 칸을 오른쪽으로 접기, 접힌 곳엔 한 줄짜리 세로 탭과 반대 화살표 /
    종료했다 다시 열어도 접은 상태 그대로 — 사용자 작업 환경을 기억"
   저장: localStorage 'muccacad.ui' = {ribbon:1, hist:1, side:1} (1 = 접힘) */
(function () {
  const KEY = 'muccacad.ui';
  let S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { S = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { } };
  const evt = (n) => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'UIFOLD_' + n }); } catch (_) { } };
  const kick = () => { try { window.dispatchEvent(new Event('resize')); } catch (_) { } };   // 3D 화면 등 창 크기를 다시 재게

  const st = document.createElement('style'); st.textContent = `
.foldBtn{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:24px;height:22px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--ink-dim);cursor:pointer}
.foldBtn:hover{border-color:var(--rule);color:var(--ink);background:rgba(255,255,255,.05)}
.foldBtn svg{width:14px;height:14px;transition:transform .15s}
@media (prefers-reduced-motion:reduce){.foldBtn svg{transition:none}}
/* ① 리본: 탭 줄만 남김 */
.rtabs .foldBtn{margin:4px 4px 0 auto;align-self:center}
.ribbon.uiMin>:not(.rtabs){display:none!important}
.ribbon.uiMin .rtabs{border-bottom:0}
/* ② 명령 기록: 입력 줄만 남김 */
.cmdline .foldBtn{margin-left:2px}
.cmd.uiMin>.hist{display:none!important}
/* ③ 오른쪽 칸: 한 줄짜리 세로 탭 */
.aiTitle{display:inline-flex;align-items:center;gap:4px}
.aiTitle .foldBtn{margin-left:-4px}
.sideTab{display:none}
@media (min-width:821px){
  .work.sideMin{grid-template-columns:minmax(0,1fr) 30px!important}
  .work.sideMin.l3split{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 30px!important}
  .work.sideMin.l3only{grid-template-columns:0 minmax(0,1fr) 30px!important}
  .work.sideMin>.side{overflow:hidden}
  .work.sideMin>.side>:not(.sideTab){display:none!important}
  .work.sideMin>.side>.sideTab{display:flex}
}
@media (max-width:820px){.aiTitle .foldBtn{display:none}}
.sideTab{flex:1;flex-direction:column;align-items:center;gap:10px;width:100%;padding:10px 0;border:0;background:transparent;color:var(--ink);cursor:pointer;font:inherit}
.sideTab:hover{background:rgba(241,194,50,.08)}
.sideTab .foldBtn{pointer-events:none;color:var(--ink)}
.sideTab .vt{writing-mode:vertical-rl;font-size:13px;font-weight:600;letter-spacing:.12em;white-space:nowrap}
.sideTab .vt small{font-weight:400;color:var(--ink-dim);letter-spacing:.04em}`;
  document.head.appendChild(st);

  /* 화살표 아이콘 (방향은 회전으로) */
  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  function mkBtn(id) { const b = document.createElement('button'); b.type = 'button'; b.className = 'foldBtn'; b.id = id; b.innerHTML = ARROW; return b; }
  function face(b, deg, title) { b.querySelector('svg').style.transform = `rotate(${deg}deg)`; b.title = title; b.setAttribute('aria-label', title); }

  /* ① 리본 */
  function ribbon() {
    const rb = document.querySelector('.ribbon'), tabs = rb && rb.querySelector('.rtabs'); if (!tabs) return false;
    const b = mkBtn('foldRibbon'); tabs.appendChild(b);
    const paint = () => { const min = !!S.ribbon; rb.classList.toggle('uiMin', min); b.setAttribute('aria-expanded', String(!min));
      face(b, min ? 0 : 180, min ? '리본 펼치기' : '리본 접기 (탭 줄만 남김)'); };
    b.onclick = () => { S.ribbon = S.ribbon ? 0 : 1; save(); paint(); kick(); evt(S.ribbon ? 'RIBBON_MIN' : 'RIBBON_OPEN'); };
    /* 접힌 채로 탭(홈·주석·블록·도구)을 누르면 펼침 */
    tabs.addEventListener('click', (e) => { if (S.ribbon && e.target.closest('.rtab')) { S.ribbon = 0; save(); paint(); kick(); } });
    paint(); return true;
  }
  /* ② 명령 기록 */
  function hist() {
    const cmd = document.querySelector('.cmd'), line = cmd && cmd.querySelector('.cmdline'); if (!line) return false;
    const b = mkBtn('foldHist'); line.appendChild(b);
    const paint = () => { const min = !!S.hist; cmd.classList.toggle('uiMin', min); b.setAttribute('aria-expanded', String(!min));
      face(b, min ? 180 : 0, min ? '명령 기록 펼치기' : '명령 기록 접기 (입력 줄만 남김)'); };
    b.onclick = () => { S.hist = S.hist ? 0 : 1; save(); paint(); kick(); evt(S.hist ? 'HIST_MIN' : 'HIST_OPEN');
      if (!S.hist) { const h = document.getElementById('hist'); if (h) h.scrollTop = h.scrollHeight; } };
    paint(); return true;
  }
  /* ③ 오른쪽 AI 칸 */
  function side() {
    const sd = document.getElementById('side'), work = sd && sd.parentElement, sec = sd && sd.querySelector('.sec.ai'), h3 = sec && sec.querySelector('h3');
    if (!h3 || !h3.querySelector('.aiTools')) return false;
    const t = document.createElement('span'); t.className = 'aiTitle';
    const b = mkBtn('foldSide'); face(b, -90, 'AI 칸을 오른쪽으로 접기');
    t.appendChild(b);
    if (h3.firstChild && h3.firstChild.nodeType === 3) t.appendChild(h3.firstChild); else t.appendChild(document.createTextNode('AI로 그리기 '));
    h3.insertBefore(t, h3.firstChild);
    const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'sideTab'; tab.id = 'sideTab';
    tab.title = 'AI 칸 펼치기'; tab.setAttribute('aria-label', 'AI 칸 펼치기');
    const tb = mkBtn('sideTabArrow'); tb.tabIndex = -1; face(tb, 90, 'AI 칸 펼치기'); tb.removeAttribute('aria-label');
    tab.appendChild(tb); const vt = document.createElement('span'); vt.className = 'vt'; vt.innerHTML = 'AI로 그리기 <small>· 도면층 · 특성</small>'; tab.appendChild(vt);
    sd.insertBefore(tab, sd.firstChild);
    const set = (min, why) => { S.side = min ? 1 : 0; save(); paint(); kick(); evt((min ? 'SIDE_MIN' : 'SIDE_OPEN') + (why ? '_' + why : '')); };
    const paint = () => { const min = !!S.side; work.classList.toggle('sideMin', min); b.setAttribute('aria-expanded', String(!min)); tab.setAttribute('aria-expanded', String(!min)); };
    b.onclick = () => set(true);
    tab.onclick = () => { set(false); setTimeout(() => { const i = document.getElementById('aiIn'); i && i.focus(); }, 30); };
    /* 상단 [AI 연결]·[AI로 그리기] 를 누르면 접힌 칸을 펼쳐서 보이게 */
    const top = document.getElementById('bAiFocus');
    if (top) top.addEventListener('click', () => { if (S.side) set(false, 'TOP'); }, true);
    window.__uiFold = { state: () => Object.assign({}, S), openSide: () => S.side && set(false, 'API') };
    paint(); return true;
  }

  const todo = [ribbon, hist, side]; let n = 0;
  (function run() { for (let i = todo.length - 1; i >= 0; i--) if (todo[i]()) todo.splice(i, 1);
    if (todo.length && ++n < 60) setTimeout(run, 100); else if (S.ribbon || S.hist || S.side) kick(); })();
})();
