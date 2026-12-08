/* 무카 CAD — 새 소식 팝업 (2026-12-09, 조미료님: "로그인하면 새 영상 업로드 팝업 · 무카트리 · '클로드 설계 두뇌 상향을 위해' · 애플 홈페이지처럼 깔끔하게")
   - 로그인해서 도면 화면이 열리면(cloud.js loadProfile → gate off) 한 번 뜸. 같은 탭에서는 다시 안 뜸(sessionStorage)
   - [오늘 보지 않기] 를 누르면 이 브라우저에서 오늘(한국 시간 날짜) 동안 안 뜸, 내일 다시 뜸 (12-09 조미료님: '다시 보지 않기' → '오늘 보지 않기')
   - 주소에 ?news=1 이면 로그인 없이도 바로 띄움(확인용)
   - 기록: NEWS_SHOW · NEWS_VIDEO · NEWS_TREE · NEWS_HIDE (events unknown_cmd)
   다음 영상 때는 아래 NEWS 만 고치면 된다. */
(() => {
  const NEWS = {
    id: 'ep4-mucca-tree',
    until: '', /* 12-09 조미료님: 기한 없이 계속 띄움 — 끝낼 날이 정해지면 'YYYY-MM-DD' 로 넣기 */
    eyebrow: '새로운 영상',
    head: '구독자 클로드\n설계 두뇌 업그레이드.', /* \n = 줄바꿈 (12-09 02:44 조미료님) */ /* 12-09 02:41 조미료님: '클로드 설계 두뇌 상향을 위해' → 이 문구 */
    sub: '무카트리. 내 클로드에 설계 지침 나무를 심는 방법을 카우스 소거법 새 영상에서 공개했습니다.',
    video: 'Qw7aywCehHU',
    title: 'AI 캐드 자동화, 클로드로 나만의 설계 사무소 만드는 방법 (무카트리 플러그인)',
    len: '6:37',
    more: { text: '무카트리 알아보기', href: '/tree/' }
  };
  const K_HIDE = 'muccacad.news.hide', K_SEEN = 'muccacad.news.seen';
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); /* 한국 시간 날짜 */
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (_) { return null; } };
  const evt = cmd => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd }); } catch (_) { } };
  const force = /[?&]news=1\b/.test(location.search);

  function css() {
    if (document.getElementById('mnStyle')) return;
    const s = document.createElement('style'); s.id = 'mnStyle';
    s.textContent = `
#mnWrap{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.38);-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%);opacity:0;transition:opacity .4s cubic-bezier(.2,.8,.2,1)}
#mnWrap.on{opacity:1}
#mnCard{position:relative;width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#fff;color:#1d1d1f;border-radius:28px;padding:44px 40px 26px;text-align:center;box-shadow:0 30px 80px rgba(0,0,0,.28);transform:translateY(14px) scale(.97);transition:transform .5s cubic-bezier(.2,.8,.2,1);
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Apple SD Gothic Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif;-webkit-font-smoothing:antialiased;word-break:keep-all}
#mnWrap.on #mnCard{transform:none}
#mnCard:focus{outline:none}
#mnCard .mn-x{position:absolute;top:16px;right:16px;width:32px;height:32px;border:0;border-radius:50%;background:#e8e8ed;color:#6e6e73;font-size:17px;line-height:32px;cursor:pointer;padding:0}
#mnCard .mn-x:hover{background:#dcdce1;color:#1d1d1f}
#mnCard .mn-eye{margin:0 0 8px;font-size:15px;font-weight:600;color:#bf4800;letter-spacing:-.01em}
#mnCard h2{margin:0;white-space:pre-line;font-size:34px;line-height:1.14;font-weight:700;letter-spacing:-.025em;color:#1d1d1f}
#mnCard .mn-sub{text-wrap:pretty;margin:14px auto 26px;max-width:420px;font-size:17px;line-height:1.47;color:#6e6e73;letter-spacing:-.01em}
#mnCard .mn-sub b{color:#1d1d1f;font-weight:600}
#mnCard .mn-th{position:relative;display:block;border-radius:18px;overflow:hidden;aspect-ratio:16/9;background:#f5f5f7;box-shadow:0 10px 30px rgba(0,0,0,.12)}
#mnCard .mn-th img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
#mnCard .mn-th:hover img{transform:scale(1.03)}
#mnCard .mn-play{position:absolute;left:50%;top:50%;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 20px rgba(0,0,0,.18)}
#mnCard .mn-play i{display:block;width:0;height:0;margin-left:5px;border-style:solid;border-width:12px 0 12px 20px;border-color:transparent transparent transparent #1d1d1f}
#mnCard .mn-len{position:absolute;right:10px;top:10px;padding:2px 8px;border-radius:6px;background:rgba(0,0,0,.72);color:#fff;font-size:12px;font-weight:600}
#mnCard .mn-tt{margin:12px 4px 0;font-size:13px;line-height:1.4;color:#86868b}
#mnCard .mn-cta{display:flex;align-items:center;justify-content:center;gap:22px;flex-wrap:wrap;margin:24px 0 6px}
#mnCard .mn-btn{display:inline-block;padding:12px 24px;border-radius:980px;background:#0071e3;color:#fff;font-size:17px;font-weight:500;text-decoration:none;letter-spacing:-.01em}
#mnCard .mn-btn:hover{background:#0077ed}
#mnCard .mn-lk{color:#0066cc;font-size:17px;text-decoration:none;letter-spacing:-.01em}
#mnCard .mn-lk:hover{text-decoration:underline}
#mnCard .mn-ft{margin-top:18px;padding-top:14px;border-top:1px solid #e8e8ed;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#86868b}
#mnCard .mn-ft button{border:0;background:none;color:#86868b;font-size:12px;cursor:pointer;padding:4px 0}
#mnCard .mn-ft button:hover{color:#1d1d1f;text-decoration:underline}
#mnCard a:focus-visible,#mnCard button:focus-visible{outline:3px solid rgba(0,113,227,.45);outline-offset:2px}
@media (max-width:520px){#mnCard{padding:38px 22px 20px;border-radius:24px}#mnCard h2{font-size:27px}#mnCard .mn-sub{font-size:16px}#mnCard .mn-cta{gap:16px}}
@media (prefers-reduced-motion:reduce){#mnWrap,#mnCard,#mnCard .mn-th img{transition:none}}`;
    document.head.appendChild(s);
  }

  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'text') e.textContent = v; else if (k === 'on') { for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); } else e.setAttribute(k, v); }
    for (const c of kids || []) if (c) e.append(c);
    return e;
  }

  function show() {
    if (document.getElementById('mnWrap')) return;
    css();
    const url = 'https://youtu.be/' + NEWS.video;
    let closed = false;
    const close = hide => {
      if (closed) return; closed = true;
      if (hide) { ls(K_HIDE, NEWS.id + '|' + today()); evt('NEWS_HIDE'); }
      wrap.classList.remove('on'); document.removeEventListener('keydown', onKey, true);
      setTimeout(() => wrap.remove(), 420);
    };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    const img = el('img', { src: 'https://i.ytimg.com/vi/' + NEWS.video + '/maxresdefault.jpg', alt: NEWS.title + ' 썸네일', loading: 'eager' });
    img.addEventListener('error', () => { if (!/hqdefault/.test(img.src)) img.src = 'https://i.ytimg.com/vi/' + NEWS.video + '/hqdefault.jpg'; }, { once: false });
    const card = el('div', { id: 'mnCard', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mnHead' }, [
      el('button', { class: 'mn-x', type: 'button', 'aria-label': '닫기', text: '✕', on: { click: () => close(false) } }),
      el('p', { class: 'mn-eye', text: NEWS.eyebrow }),
      el('h2', { id: 'mnHead', text: NEWS.head }),
      el('p', { class: 'mn-sub', text: NEWS.sub }),
      el('a', { class: 'mn-th', href: url, target: '_blank', rel: 'noopener', 'aria-label': '영상 보기: ' + NEWS.title, on: { click: () => { evt('NEWS_VIDEO'); close(false); } } }, [img, el('span', { class: 'mn-play', 'aria-hidden': 'true' }, [el('i')]), el('span', { class: 'mn-len', text: NEWS.len })]),
      el('p', { class: 'mn-tt', text: '카우스 소거법 · ' + NEWS.title }),
      el('div', { class: 'mn-cta' }, [
        el('a', { class: 'mn-btn', href: url, target: '_blank', rel: 'noopener', text: '영상 보기', on: { click: () => { evt('NEWS_VIDEO'); close(false); } } }),
        el('a', { class: 'mn-lk', href: NEWS.more.href, target: '_blank', rel: 'noopener', text: NEWS.more.text + ' ›', on: { click: () => { evt('NEWS_TREE'); close(false); } } })
      ]),
      el('div', { class: 'mn-ft' }, [el('span', { text: '무카 CAD 소식' }), el('button', { type: 'button', text: '오늘 보지 않기', on: { click: () => close(true) } })])
    ]);
    // 이름 강조: '무카트리.' 를 굵게
    const sub = card.querySelector('.mn-sub'); const m = /^(무카트리\.)\s*/.exec(NEWS.sub);
    if (m) { sub.textContent = ''; sub.append(el('b', { text: m[1] }), document.createTextNode(' ' + NEWS.sub.slice(m[0].length))); }
    const wrap = el('div', { id: 'mnWrap', on: { click: e => { if (e.target === wrap) close(false); } } }, [card]);
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('on')));
    card.tabIndex = -1; setTimeout(() => { try { card.focus({ preventScroll: true }); } catch (_) { } }, 450);
    ss(K_SEEN, NEWS.id); evt('NEWS_SHOW');
  }

  /* cloud.js 가 로그인 뒤 부름. 다른 창(가져오기·닉네임 등)이 떠 있으면 이번엔 건너뜀 */
  function maybe() {
    if (!force) {
      if (ls(K_HIDE) === NEWS.id + '|' + today() || ss(K_SEEN) === NEWS.id) return;
      if (NEWS.until && new Date() > new Date(NEWS.until + 'T23:59:59+09:00')) return;
      if (document.querySelector('.modal, .cl-modal, .dlg, #mnWrap')) return;
    }
    show();
  }
  window.MUCCA_NEWS = { show, maybe, NEWS };
  if (force) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(show, 600)); else setTimeout(show, 600); }
})();
