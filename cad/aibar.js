/* 무카 CAD v1.10.51 (12-19 조미료님 요청) — 오른쪽 AI 칸 아래 버튼 한 줄
   왼쪽: [사진·PDF 첨부] [규격 찾기] [새 대화]  ·  오른쪽: [그리기]
   모두 아이콘만, 마우스를 올리면 설명(title). 그리기 = 연필이 곡선을 그리는 아이콘, 그리는 중 = 중지(네모) 아이콘.
   [그리기] 버튼의 글자('그리기'·'중지')는 다른 코드가 상태로 읽으므로 글자는 그대로 두고 화면에서만 숨김 */
(function () {
  const SVG = {
    clip: '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
    spec: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8 10.5h5M10.5 8v5"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v6M9 10h6"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[k]}</svg>`;
  const enc = (s) => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
  const PEN = enc('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1b1d22" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2.5l3.5 3.5-9 9-4.5 1 1-4.5z"/><path d="M16 4.5l3.5 3.5"/><path d="M3 21c2.5-4 4.5 1 7-2.5s3.5 1 5 0"/></svg>');
  const STOP = enc('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="#1b1d22"/></svg>');
  const st = document.createElement('style');
  st.textContent = `
.aiAttach.aiBar{align-items:center;gap:6px;margin-top:6px}
.aiBar .aiIco{width:32px;height:30px;padding:0!important;display:inline-flex;align-items:center;justify-content:center;margin:0!important}
.aiBar .aiIco svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.aiBar #bAi{margin-left:auto!important;width:48px;height:30px;padding:0!important;font-size:0!important;color:transparent!important;background-image:${PEN};background-repeat:no-repeat;background-position:center;background-size:20px}
.aiBar #bAi[data-busy="1"]{background-image:${STOP}}
.aiRefTip{display:block;margin-top:4px;font-size:12px;line-height:1.45;color:var(--ink-dim)}
.aiRefTip:empty{display:none}
#aiLog:empty{display:none}`;
  document.head.appendChild(st);
  const icon = (b, k, label) => { if (!b || b.dataset.ico) return; b.dataset.ico = k; b.classList.add('aiIco'); b.innerHTML = svg(k); b.setAttribute('aria-label', label); b.title = label; };
  function arrange() {
    const bar = document.querySelector('.sec.ai .aiAttach'), bAi = document.getElementById('bAi');
    if (!bar || !bAi) return false;
    bar.classList.add('aiBar');
    const clip = [...bar.querySelectorAll('button')].find(b => b.id !== 'aiSpecBtn' && b.id !== 'aiNew' && b.id !== 'bAi');
    const spec = document.getElementById('aiSpecBtn'), nw = document.getElementById('aiNew');
    icon(clip, 'clip', '사진·손그림·PDF 첨부 (붙여넣기·끌어다 놓기도 됩니다)');
    if (spec) { icon(spec, 'spec', '규격 찾기 — 규격 치수를 출처와 함께 찾기 (KS·ASME 등)'); if (clip && spec.previousElementSibling !== clip) clip.after(spec); }
    if (nw) { icon(nw, 'chat', '새 대화 — 앞의 요청을 잊고 새로 시작'); (spec || clip || bar.firstChild) && (spec || clip).after(nw); }
    /* 첨부 안내 글자는 버튼 줄 아래 한 줄로 */
    const tip = [...bar.children].find(x => x.tagName === 'SPAN' && !x.classList.contains('empty'));
    if (tip) { tip.classList.add('aiRefTip'); bar.after(tip); }
    /* 그리기 버튼은 오른쪽 끝 */
    const row = bAi.parentElement;
    if (row !== bar) {
      bar.appendChild(bAi);
      const cost = document.getElementById('aiCost'); if (cost) bAi.before(cost);
      if (row && row.classList.contains('row') && !row.querySelector('button,select,input')) row.style.display = 'none';
    }
    if (!bAi.dataset.ico) {
      bAi.dataset.ico = 'pen';
      const sync = () => { const busy = bAi.textContent === '중지'; bAi.dataset.busy = busy ? '1' : '0'; const t = busy ? '중지 — AI 가 그리던 것을 멈춤' : '그리기 — 쓴 요청대로 AI 가 도면을 그림 (Enter)'; bAi.title = t; bAi.setAttribute('aria-label', t); };
      new MutationObserver(sync).observe(bAi, { childList: true, characterData: true, subtree: true }); sync();
    }
    return !!(clip && spec && nw);
  }
  if (!arrange()) { let n = 0; const t = setInterval(() => { if (arrange() || ++n > 80) clearInterval(t); }, 250); }
  window.__aiBarArrange = arrange;
})();
