/* 무카 CAD — 웹 배포판 계정·클라우드 모듈 (카카오 로그인 · 닉네임 · 내 도면 저장 · 사용 기록)
   - 로그인 없이도 캐드는 그대로 쓸 수 있음. 로그인은 '클라우드 저장'에만 필요
   - 도면은 기본 비공개: 데이터베이스 행 수준 보안(RLS)으로 본인만 읽고 씀
   - 사용 기록은 명령 이름·오류 메시지만 (도면 내용은 보내지 않음)
   - 앱 본체(index.html)의 전역 변수·함수(doc, pushUndo, normDoc, changed, zoomExtents, sel, log, modal)를 사용 */
(function () {
  'use strict';
  const CFG = window.COWS_CONFIG || {};
  const READY = !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase);
  const GRADES = ['', '기능사', '산업기사', '기사', '기술사', '명장']; GRADES[9] = '운영자';
  const gradeImg = (g, cls) => { g = (g | 0) === 9 ? 9 : Math.min(5, Math.max(1, g | 0 || 1)); const i = document.createElement('img'); i.className = cls || 'gr'; i.src = `/assets/grade/g${g}.png`; i.srcset = `/assets/grade/g${g}.png 1x, /assets/grade/g${g}@2x.png 2x`; i.alt = GRADES[g]; i.title = GRADES[g]; i.width = 18; i.height = 18; return i; };
  const APP_VER = CFG.appVer || 'web';
  const NICK_RE = /^[가-힣A-Za-z0-9_]{2,12}$/;
  const RESERVED = ['관리자', '운영자', 'admin', 'administrator', '카우스소거법', '카우스', '무카캐드', '무카', 'cowsdelete', 'mucca', 'muccacad'];
  const MAX_BYTES = 3 * 1000 * 1000;
  const SYNC_SKIP = ['muccacad.ai.code'];
  /* v1.10.12 (11-04): 'muccacad.local.' 로 시작하는 값은 브라우저에만 둠(서버 설정 동기화에서 뺌) — 도면에서 익힌 습관 등 */
  const SYNC_SKIP_PREFIX = 'muccacad.local.';

  const sb = READY ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
  }) : null;
  window.__muccaCloud = { sb, ready: READY };

  let user = null, profile = null, cur = null; // cur = {id, name} 지금 열려 있는 클라우드 도면

  /* ---------- 작은 도우미 ---------- */
  const $ = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } for (const c of kids) e.append(c); return e; };
  const say = (m, c) => { try { log(m, c); } catch (_) { console.log(m); } };
  const fmt = d => { const x = new Date(d); const p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}`; };
  const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB';
  function sheet(title, inner, foot, opts = {}) {
    const m = modal(title, inner, foot);
    if (opts.locked) { const x = m.querySelector('[data-x]'); if (x) x.remove(); m.addEventListener('pointerdown', e => { if (e.target === m) e.stopImmediatePropagation(); }, true); }
    return m;
  }

  /* ---------- v1.10.3 (11-02): 가져오기 크레딧 확인 — 하루 무료 3개(매일 3개로 다시 채움) → 다 쓰면 내 크레딧 1개
     넣기 전 팝업(오늘 하루 보지 않기), 무료·크레딧 모두 없으면 안내만. 반환 true = 진행 ---------- */
  const SKIP_KEY = 'mucca.importConfirmSkip';
  const todayKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  function noCreditSheet(q) {
    sheet('크레딧이 없습니다', [
      $('p', { class: 'cl-p', text: `오늘 무료 크레딧 ${q.free_daily || 3}개를 모두 썼고, 내 크레딧도 ${q.credits || 0}개라 가져올 수 없습니다.` }),
      $('p', { class: 'cl-p', text: `무료 크레딧은 내일 0시에 다시 ${q.free_daily || 3}개로 채워집니다. 블록을 커뮤니티에 공유하면 1개마다 크레딧 1개를 바로 받습니다. 한 번 가져온 블록은 다시 가져와도 무료입니다.` })],
      [$('a', { class: 'tbtn', href: '/community/', target: '_blank', rel: 'noopener', text: '커뮤니티 보기' })]);
  }
  async function importGate(id) {
    if (!sb) return true;
    let q; try { const r = await sb.rpc('import_quote', { item_id: id }); if (r.error) return true; q = r.data; } catch (_) { return true; }
    if (!q || !q.login || q.will === 'none') return true;
    if (q.will === 'blocked') { noCreditSheet(q); return false; }
    let skip = ''; try { skip = localStorage.getItem(SKIP_KEY) || ''; } catch (_) { }
    if (skip === todayKST()) return true;
    return await new Promise(res => {
      const free = q.will === 'free';
      const cb = $('input', { type: 'checkbox', id: 'clSkipToday' });
      const txt = free ? `오늘 무료 크레딧 1개를 씁니다. (남은 무료 ${q.free_left}/${q.free_daily} → ${q.free_left - 1}/${q.free_daily} · 내 크레딧 ${q.credits})`
        : `오늘 무료 크레딧 ${q.free_daily}개를 모두 써서 내 크레딧 ${q.cost}개를 씁니다. (내 크레딧 ${q.credits} → ${q.credits - q.cost})`;
      let done = false; const fin = v => { if (done) return; done = true; if (v && cb.checked) { try { localStorage.setItem(SKIP_KEY, todayKST()); } catch (_) { } } m.remove(); res(v); };
      const ok = $('button', { class: 'tbtn primary', text: '가져오기', onclick: () => fin(true) });
      const no = $('button', { class: 'tbtn', text: '취소', onclick: () => fin(false) });
      const m = sheet('블록을 가져오면 크레딧이 쓰입니다', [
        $('p', { class: 'cl-p', text: `「${q.title || ''}」 — ${txt}` }),
        $('p', { class: 'cl-hint', text: '한 번 가져온 블록은 다시 가져와도 무료입니다. 무료 크레딧은 매일 0시에 다시 채워집니다.' }),
        $('label', { class: 'cl-hint', style: 'display:flex;gap:6px;align-items:center;margin-top:8px;cursor:pointer' }, cb, $('span', { text: '오늘 하루 보지 않기' }))], [no, ok]);
      const x = m.querySelector('[data-x]'); if (x) x.addEventListener('click', () => fin(false));
      m.addEventListener('click', e => { if (e.target === m) fin(false); });
      new MutationObserver((_, o) => { if (!m.isConnected) { o.disconnect(); fin(false); } }).observe(document.body, { childList: true });
      ok.focus();
    });
  }
  window.__muccaCloud.importGate = importGate;
  window.__muccaCloud.noCreditSheet = noCreditSheet;

  /* ---------- 스타일 ---------- */
  document.head.append($('style', {}, `
  .acct{display:flex;align-items:center;gap:6px}
  .acct .chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rule);border-radius:999px;padding:3px 10px 3px 4px;background:var(--chrome-2);color:var(--ink)}
  .acct .chip img{width:20px;height:20px;border-radius:50%;object-fit:cover;background:var(--rule)}
  .acct .chip img.gr,.cl-gr{width:18px;height:18px;border-radius:0;background:none;object-fit:contain}
  .ac-head{display:flex;gap:14px;align-items:center;margin:0 0 12px}
  .ac-av{width:56px;height:56px;border-radius:50%;object-fit:cover;background:#222}
  .ac-av0{display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;color:#f1c232;background:#2a313c}
  .ac-nick{display:flex;align-items:center;gap:6px}.ac-nick b{font-size:18px}.ac-nick img{width:22px;height:22px}
  .ac-h{font-size:13px;font-weight:600;margin:12px 0 6px;color:var(--ink)}
  .ac-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}
  .ac-t{border:1px solid var(--rule);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:1px}
  .ac-t b{font-size:18px;color:#f1c232;line-height:1.2}.ac-t span{font-size:12px;color:var(--muted,#9aa4b2)}.ac-t i{font-size:10.5px;font-style:normal;color:#6b7480}
  .ac-del{background:none;border:0;padding:4px 0;color:#e06c6c;font-size:12px;text-decoration:underline;cursor:pointer;margin-top:4px}
  .ac-ul{margin:0 0 6px 18px;padding:0;font-size:13px;line-height:1.7}
  .ac-go{background:#c0392b!important;border-color:#c0392b!important;color:#fff!important}
  .ac-why{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}.ac-why .ac-h{flex-basis:100%}.ac-whyb{font-size:12px!important;padding:4px 10px!important}.ac-whyb[aria-pressed="true"]{background:#f1c232!important;color:#111!important;border-color:#f1c232!important}.ac-whyhelp a{color:#f1c232}
  @media (max-width:520px){.ac-stats{grid-template-columns:repeat(2,1fr)}}
  .cl-wallet{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center;border:1px solid var(--rule);border-radius:8px;padding:12px;margin:0 0 12px}
  .cl-wallet img{width:48px;height:48px}
  .cl-wallet b{font-size:16px}
  .cl-bar{height:6px;border-radius:3px;background:var(--rule);overflow:hidden;margin:6px 0 4px}
  .cl-bar i{display:block;height:100%;background:#f1c232}
  .acct .beta{font-size:11px;color:var(--tag-ink);background:var(--tag);border-radius:4px;padding:1px 6px;font-weight:600}
  .kakao{background:#FEE500;color:#191600;font-weight:600;border-radius:5px;padding:5px 10px;border:0}
  .kakao:hover{filter:brightness(.97)}
  .cl-row{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--rule)}
  .cl-row .n{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cl-row .m{color:var(--ink-dim);font-size:12px}
  .cl-in{width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--rule);background:var(--ground);color:var(--ink)}
  .cl-hint{font-size:12px;color:var(--ink-dim);margin:6px 0 0}
  .cl-bad{color:var(--danger)} .cl-ok{color:var(--ok)}
  .cl-p{margin:0 0 10px;line-height:1.6}
  .cl-gate{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#0a1220;
    background-image:linear-gradient(#1a2a44 1px,transparent 1px),linear-gradient(90deg,#1a2a44 1px,transparent 1px);background-size:48px 48px}
  .cl-gate .g{width:min(460px,100%);background:#0f1a2b;border:1px solid #24395a;border-radius:14px;padding:30px 28px;color:#e6eef8;box-shadow:0 30px 80px -40px rgba(56,214,245,.45)}
  .cl-gate .lg{display:flex;align-items:center;gap:10px;font-weight:700;margin-bottom:22px}
  .cl-gate .lg img{width:36px;height:36px;border-radius:50%}
  .cl-gate h2{font-size:26px;letter-spacing:-.03em;line-height:1.25;margin:0 0 10px}
  .cl-gate p{color:#a3b4cc;margin:0 0 20px;line-height:1.65}
  .cl-gate .kakao{width:100%;padding:13px;font-size:16px;border-radius:8px}
  .cl-gate .links{display:flex;gap:14px;margin-top:18px;font-size:13px}
  .cl-gate .links a{color:#6f83a0}
  .cl-gate .cl-in{background:#07101c;border-color:#24395a;font-size:16px;padding:12px}
  .cl-gate .go{width:100%;margin-top:14px;padding:12px;font-size:16px}
  .cl-gate .sub{font-size:13px;margin:12px 0 0}
  a.tbtn{text-decoration:none;display:inline-flex;align-items:center}
  .cl-share .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .cl-share label{display:block;font-size:13px;color:var(--ink-dim);margin:10px 0 4px}
  .cl-share .pv{width:100%;aspect-ratio:16/10;background:#111418 center/contain no-repeat;border:1px solid var(--rule);border-radius:6px}
  .cl-share .chk{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:8px 0 0;color:var(--ink)}
  .cl-share .chk input{margin-top:3px}
  .cl-ta{width:100%;min-height:120px;padding:8px 10px;border-radius:6px;border:1px solid var(--rule);background:var(--ground);color:var(--ink);resize:vertical}
  `));

  /* ---------- 상단 버튼 ---------- */
  const bar = document.getElementById('bPanel') && document.getElementById('bPanel').parentNode;
  const acct = $('span', { class: 'acct' });
  const bCloudSave = $('button', { class: 'tbtn', title: '클라우드에 저장 (로그인 필요)', text: '클라우드 저장' });
  const bMine = $('button', { class: 'tbtn', title: '내가 저장한 도면', text: '내 도면' });
  const bFeedback = $('button', { class: 'tbtn', title: '문의 게시판 — 없는 기능·불편한 점을 남기면 운영자가 답합니다 (새 탭)', text: '문의' });
  const bHome = $('a', { class: 'tbtn', href: CFG.homeUrl || '../', title: '카우스 소거법 홈', text: '홈' });
  const bShare = $('button', { class: 'tbtn', title: '블록이나 도면을 커뮤니티에 공유', text: '공유' });
  const bComm = $('a', { class: 'tbtn', href: '/community/', target: '_blank', rel: 'noopener', title: '공유 블록·도면 찾기', text: '커뮤니티' });
  if (bar) {
    const panelBtn = document.getElementById('bPanel');
    bar.insertBefore(bHome, panelBtn);
    bar.insertBefore($('span', { class: 'sep' }), panelBtn);
    if (READY) { bar.insertBefore(bMine, panelBtn); bar.insertBefore(bShare, panelBtn); bar.insertBefore(bComm, panelBtn); }
    bar.insertBefore(bFeedback, panelBtn);
    bar.insertBefore(acct, panelBtn);
    bar.insertBefore($('span', { class: 'sep' }), panelBtn);
  }

  function renderAcct() {
    acct.textContent = '';
    acct.append($('span', { class: 'beta', text: '베타' }));
    if (!READY) return;
    if (!user) { acct.append($('button', { class: 'kakao', text: '카카오 로그인', onclick: login })); return; }
    const img = $('img', { alt: '' }); const pic = user.user_metadata && (user.user_metadata.avatar_url || user.user_metadata.picture); if (pic) img.src = pic;
    const chip = $('button', { class: 'chip', title: '계정 정보 · 등급 · 내 활동 기록', onclick: openAccount }, img, $('span', { text: profile ? profile.nickname : '닉네임 설정 필요' }));
    if (profile) chip.append(gradeImg(profile.grade));
    acct.append(chip);
  }

  /* ---------- 로그인 ---------- */
  async function login() {
    const redirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo } });
    if (error) say('로그인 실패: ' + error.message, 'err');
  }
  async function logout() { await sb.auth.signOut(); user = null; profile = null; cur = null; renderAcct(); gate('login'); }

  async function loadProfile() {
    const { data, error } = await sb.from('profiles').select('nickname,grade,created_at').eq('id', user.id).maybeSingle();
    if (error) { say('프로필 불러오기 실패: ' + error.message, 'err'); return; }
    profile = data; renderAcct();
    if (!profile) gate('nickname'); else { gate('off'); pullSettings(); runImport(); setTimeout(() => { try { window.MUCCA_NEWS && window.MUCCA_NEWS.maybe(); } catch (_) { } }, 1200);
      /* 12-14: 다른 페이지에서 프로필을 누르고 온 경우(/cad/?account=1) 계정 정보 창 바로 열기 */
      try { const q = new URLSearchParams(location.search); if (q.get('account') === '1') { q.delete('account'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); setTimeout(() => { const w = document.getElementById('mnWrap'); if (w) w.remove(); openAccount(); }, 700); } } catch (_) { } } /* 12-09: 새 소식 팝업(news.js) */
  }

  function checkNick(n) {
    if (!NICK_RE.test(n)) return '한글·영문·숫자·밑줄(_) 2~12자로 정해 주세요';
    if (RESERVED.includes(n.toLowerCase())) return '쓸 수 없는 닉네임입니다';
    return '';
  }
  function openNickname(first) {
    const inp = $('input', { class: 'cl-in', maxlength: '12', placeholder: '예: 도면장인_01', autocomplete: 'off' });
    if (profile) inp.value = profile.nickname;
    const hint = $('p', { class: 'cl-hint', text: '한글·영문·숫자·밑줄(_) 2~12자 · 카카오 이름 대신 이 닉네임만 보입니다' });
    const ok = $('button', { class: 'tbtn primary', text: '저장' });
    const body = [$('p', { class: 'cl-p', text: first ? '무카 CAD에서 쓸 닉네임을 정해 주세요. 나중에 블록을 공유하면 이 닉네임으로 표시됩니다.' : '새 닉네임을 입력하세요.' }), inp, hint];
    const foot = first ? [$('button', { class: 'tbtn', text: '로그아웃', onclick: () => { m.remove(); logout(); } }), ok] : [ok];
    const m = sheet(first ? '닉네임 정하기' : '닉네임 바꾸기', body, foot, { locked: first });
    let t = 0;
    inp.oninput = () => {
      const n = inp.value.trim(); const bad = checkNick(n); hint.className = 'cl-hint ' + (bad ? 'cl-bad' : '');
      hint.textContent = bad || '확인 중…'; clearTimeout(t); if (bad) return;
      t = setTimeout(async () => { const { data, error } = await sb.rpc('nickname_available', { n }); if (inp.value.trim() !== n) return;
        if (error) { hint.textContent = '확인 실패: ' + error.message; hint.className = 'cl-hint cl-bad'; return; }
        const mine = profile && profile.nickname.toLowerCase() === n.toLowerCase();
        hint.textContent = (data || mine) ? '쓸 수 있는 닉네임입니다' : '이미 쓰는 닉네임입니다'; hint.className = 'cl-hint ' + ((data || mine) ? 'cl-ok' : 'cl-bad'); }, 350);
    };
    ok.onclick = async () => {
      const n = inp.value.trim(); const bad = checkNick(n); if (bad) { hint.textContent = bad; hint.className = 'cl-hint cl-bad'; return; }
      ok.disabled = true;
      const { error } = await sb.from('profiles').upsert({ id: user.id, nickname: n }, { onConflict: 'id' });
      ok.disabled = false;
      if (error) { hint.textContent = error.code === '23505' ? '이미 쓰는 닉네임입니다' : '저장 실패: ' + error.message; hint.className = 'cl-hint cl-bad'; return; }
      profile = { nickname: n }; renderAcct(); m.remove(); say(`닉네임 "${n}"(으)로 저장했습니다`, 'ok');
    };
    setTimeout(() => inp.focus(), 50);
  }

  /* 12-14 조미료님: "프로필 사진을 누르면 계정정보 확인 팝업 · 가입일·내 점수·등급·공유글 등 전반적인 기록 · 거기에 탈퇴 버튼" */
  const ymd = t => { if (!t) return '-'; const d = new Date(t); if (isNaN(d)) return '-'; const k = new Date(d.getTime() + 9 * 3600e3); return k.toISOString().slice(0, 10); };
  const dday = t => { const d = new Date(t); return isNaN(d) ? '' : ` · ${Math.max(1, Math.floor((Date.now() - d.getTime()) / 864e5) + 1)}일째`; };
  async function openAccount() {
    const pic = user && user.user_metadata && (user.user_metadata.avatar_url || user.user_metadata.picture);
    const av = pic ? $('img', { class: 'ac-av', alt: '' }) : $('div', { class: 'ac-av ac-av0', text: (profile && profile.nickname || '?').slice(0, 1) }); if (pic) av.src = pic;
    const head = $('div', { class: 'ac-head' }, av, $('div', {},
      $('div', { class: 'ac-nick' }, $('b', { text: profile ? profile.nickname : '(닉네임 없음)' }), ...(profile ? [gradeImg(profile.grade)] : [])),
      $('div', { class: 'cl-hint ac-join', text: '불러오는 중…' })));
    const wbox = $('div', { class: 'cl-wallet' }, $('span', { class: 'cl-hint', text: '불러오는 중…' }));
    const stats = $('div', { class: 'ac-stats' });
    const del = $('button', { class: 'ac-del', text: '회원 탈퇴', onclick: () => { m.remove(); openDelete(); } });
    const rows = [head, wbox, $('div', { class: 'ac-h', text: '내 활동 기록' }), stats,
      $('p', { class: 'cl-hint', text: '저장한 도면은 본인만 볼 수 있습니다(비공개). 회사 기밀 도면은 올리지 않기를 권장합니다.' }), del];
    const m = sheet('계정 정보', rows, [
      $('button', { class: 'tbtn', text: '닉네임 바꾸기', onclick: () => { m.remove(); openNickname(false); } }),
      $('button', { class: 'tbtn primary', text: '로그아웃', onclick: () => { m.remove(); logout(); } })
    ]);
    { const sh = m.querySelector('.sheet'); if (sh) sh.style.width = 'min(620px,100%)'; }
    try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'ACCOUNT_OPEN' }); } catch (_) { }
    const [{ data: w, error }, { data: a }] = await Promise.all([sb.rpc('my_wallet'), sb.rpc('my_account_summary').then(r => r, () => ({ data: null }))]);
    /* 가입일·로그인 */
    const jn = head.querySelector('.ac-join');
    if (a) jn.textContent = `카카오 로그인 · ${ymd(a.joined || a.signup)} 가입${dday(a.joined || a.signup)}` + (a.last_login ? ` · 마지막 로그인 ${ymd(a.last_login)}` : '');
    else jn.textContent = '카카오 로그인';
    /* 활동 기록 칸 */
    if (a) {
      const tile = (v, l, sub) => $('div', { class: 'ac-t' }, $('b', { text: String(v) }), $('span', { text: l }), ...(sub ? [$('i', { text: sub })] : []));
      stats.append(
        tile(a.shares_block, '공유한 블록'), tile(a.shares_drawing, '공유한 도면'), tile(a.copied_by_others, '내 공유를 가져간 수'),
        tile(a.likes_got, '받은 좋아요'), tile(a.imports, '가져온 블록·도면'), tile(a.answers_won, '채택된 답', '요청 게시판'),
        tile(a.requests, '요청 글'), tile(a.posts, '갤러리 글'), tile(a.comments, '갤러리 댓글'),
        tile(a.qna, '문의 글'), tile(`${a.drawings}/300`, '클라우드 도면'), tile(a.attend_total + '일', '누적 출석'));
    } else stats.append($('span', { class: 'cl-hint', text: '기록을 불러오지 못했습니다' }));
    /* 등급·점수·크레딧 */
    wbox.textContent = '';
    if (error || !w) { wbox.append($('span', { class: 'cl-hint', text: '등급·크레딧을 불러오지 못했습니다' })); return; }
    if (profile && profile.grade !== w.grade) { profile.grade = w.grade; renderAcct(); }
    const pct = w.next ? Math.min(100, Math.round(w.points / w.next * 100)) : 100;
    const bar = $('div', { class: 'cl-bar' }); const fill = document.createElement('i'); fill.style.width = pct + '%'; bar.append(fill);
    wbox.append(gradeImg(w.grade, 'cl-big'), $('div', {},
      $('b', { text: `${GRADES[w.grade]} · 기여 ${w.points}점` }), bar,
      $('div', { class: 'cl-hint', text: w.grade === 9 ? '카우스 소거법 운영자' : w.grade >= 5 ? `명장 · 전체 ${w.users}명 중 ${w.rank}위 (상위 ${w.master_pct}%)` : w.grade === 4 ? `명장은 전체 상위 ${w.master_pct}% · 지금 컷 ${w.master_cut}점 (현재 ${w.users}명 중 ${w.rank}위)` : `${GRADES[w.grade + 1]}까지 ${Math.max(0, w.next - w.points)}점 · ${w.users}명 중 ${w.rank}위` }),
      $('div', { class: 'cl-p', text: `오늘 무료 ${w.free_left ?? '-'}/${w.free_daily ?? 3} · 크레딧 ${w.credits}${w.pending ? ` (확정 대기 ${w.pending})` : ''}` }),
      /* 12-01 (문의 51): 그릴 때마다 크레딧이 빠지는 줄 아는 혼동 */
      $('div', { class: 'cl-hint', text: '크레딧은 커뮤니티 블록·도면을 처음 가져올 때만 씁니다 (그리기·AI 그리기는 쓰지 않음). 무료는 매일 0시에 3개로 다시 채워집니다.' }),
      /* 12-13 조미료님: 무카트리 PRO +1단계 · MAX +2단계 (같은 카카오 계정, 기술사까지, 회원 확인된 것만) */
      ...(w.tree_tier ? [$('div', { class: 'cl-hint', style: 'color:#f1c232', text: w.tree_bonus > 0 ? `무카트리 ${String(w.tree_tier).toUpperCase()} 회원 +${w.tree_bonus}단계 (기술사까지 · 무카트리 이용이 끝나면 빠집니다)` : `무카트리 ${String(w.tree_tier).toUpperCase()} — 유튜브 회원 확인이 끝나면 등급이 +${w.tree_tier === 'max' ? 2 : 1}단계 올라갑니다` })] : []),
      $('div', { class: 'cl-hint', text: '공유가 확정되면 +1점, 다른 사람이 내 블록을 가져갈 때마다 +1점, 요청에 답해 채택되면 +2점, 출석 5일마다 +1점' }),
      $('a', { href: '/requests/', target: '_blank', rel: 'noopener', class: 'cl-hint', text: '요청 게시판 보기' })));
  }
  /* 12-14 조미료님: 탈퇴하면 저장 정보만 지우고, 사이트에 남긴 글·블록은 그대로('탈퇴한 회원'으로 표시) */
  function openDelete() {
    const inp = $('input', { class: 'cl-in', placeholder: profile ? profile.nickname : '', autocomplete: 'off' });
    const go = $('button', { class: 'tbtn ac-go', text: '탈퇴하기' });
    const li = t => $('li', { text: t });
    /* v1.10.48 (12-17 요청): 떠나는 이유 (선택) — 글 입력칸은 두지 않음(개인정보). 탈퇴가 끝났을 때만 ACCOUNT_WHY_<…> 1회 */
    const WHY = [['AICONN', 'AI 연결이 어려워서'], ['FEATURE', '원하는 기능이 없어서'], ['HARD', '쓰기 어려워서'], ['TRIED', '한번 써 봤을 뿐'], ['ETC', '기타']];
    let why = '';
    const whyHelp = $('p', { class: 'cl-hint ac-whyhelp' });
    whyHelp.hidden = true;
    whyHelp.append('AI 연결은 ', $('a', { href: '/qna/', target: '_blank', rel: 'noopener', text: '문의 게시판' }), '에 남겨 주시면 순서를 하나씩 알려 드립니다.');
    const whyBox = $('div', { class: 'ac-why' }, $('div', { class: 'ac-h', text: '떠나는 이유 (선택 — 안 골라도 됩니다)' }),
      ...WHY.map(([k, t]) => { const b = $('button', { class: 'tbtn ac-whyb', text: t, type: 'button' }); b.dataset.k = k;
        b.onclick = () => { why = why === k ? '' : k; whyBox.querySelectorAll('.ac-whyb').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === why))); whyHelp.hidden = why !== 'AICONN'; }; return b; }));
    const m = sheet('회원 탈퇴', [
      $('p', { class: 'cl-p', text: '탈퇴하면 되돌릴 수 없습니다.' }),
      $('div', { class: 'ac-h', text: '지워지는 것' }),
      $('ul', { class: 'ac-ul' }, li('계정과 닉네임'), li('클라우드에 저장한 도면·단축키 등 설정·제도 스타일'), li('크레딧·기여 점수·등급·출석 기록'), li('무카트리 이용 코드')),
      $('div', { class: 'ac-h', text: '남는 것 (작성자는 "탈퇴한 회원"으로 표시)' }),
      $('ul', { class: 'ac-ul' }, li('커뮤니티에 공유한 블록·도면'), li('요청 게시판 글·답, 엔지니어 갤러리 글·댓글, 문의 글')),
      $('p', { class: 'cl-hint', text: '남기고 싶지 않은 글·공유는 탈퇴 전에 직접 지워 주세요. 내 PC에 파일로 저장한 도면은 그대로 남습니다. 나중에 카카오로 다시 로그인하면 새 계정으로 시작합니다.' }),
      whyBox, whyHelp,
      $('p', { class: 'cl-p', text: '계속하려면 닉네임을 입력하세요.' }), inp], [go]);
    go.onclick = async () => {
      if (!profile || inp.value.trim() !== profile.nickname) { inp.focus(); say('닉네임이 맞지 않습니다', 'err'); return; }
      go.disabled = true;
      try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'ACCOUNT_DELETE' }); } catch (_) { }
      const { error } = await sb.rpc('delete_my_account');
      if (error) { go.disabled = false; say('탈퇴 처리 실패: ' + error.message + ' — [문의]로 알려 주시면 운영자가 처리해 드립니다.', 'err'); return; }
      try { window.__aicStopWait && window.__aicStopWait(); } catch (_) { }   /* 탈퇴 뒤 AI 연결 기다리기 끄기 */
      m.remove(); await sb.auth.signOut(); user = null; profile = null; cur = null; renderAcct(); gate('login');
      if (why) try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'ACCOUNT_WHY_' + why }); } catch (_) { }
      say('탈퇴가 완료되었습니다. 이용해 주셔서 감사합니다.', 'ok');
    };
  }

  /* ---------- 클라우드 저장·열기 ---------- */
  function needLogin() {
    if (!user) { sheet('로그인이 필요합니다', [$('p', { class: 'cl-p', text: '클라우드 저장은 카카오 로그인 뒤에 쓸 수 있습니다. 로그인 없이도 캐드와 파일 저장은 그대로 쓸 수 있습니다.' })], [$('button', { class: 'kakao', text: '카카오 로그인', onclick: login })]); return true; }
    if (!profile) { gate('nickname'); return true; }
    return false;
  }
  function stamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return `도면 ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}`; }
  async function cloudSave(asNew) {
    if (needLogin()) return;
    const json = JSON.stringify(doc); const size = new Blob([json]).size;
    if (size > MAX_BYTES) { say(`도면이 너무 큽니다 (${kb(size)}). 클라우드 저장은 3MB까지입니다. 파일 저장을 이용하세요.`, 'err'); return; }
    if (!cur || asNew) {
      const inp = $('input', { class: 'cl-in', maxlength: '80', value: cur ? cur.name + ' (사본)' : stamp() });
      const ok = $('button', { class: 'tbtn primary', text: '저장' });
      const m = sheet('클라우드에 저장', [$('p', { class: 'cl-p', text: '도면 이름' }), inp, $('p', { class: 'cl-hint', text: '본인만 볼 수 있게 저장됩니다(비공개).' })], [ok]);
      setTimeout(() => { inp.focus(); inp.select(); }, 50);
      inp.onkeydown = e => { if (e.key === 'Enter') ok.click(); e.stopPropagation(); };
      ok.onclick = async () => {
        const name = inp.value.trim() || stamp(); ok.disabled = true;
        const { data, error } = await sb.from('drawings').insert({ name, data: JSON.parse(json) }).select('id,name').single();
        ok.disabled = false; if (error) { say('클라우드 저장 실패: ' + error.message, 'err'); return; }
        cur = data; m.remove(); say(`클라우드에 저장했습니다: ${name} (${kb(size)})`, 'ok'); pushSettings(); window.__muccaStem = window.__muccaStem || name; try { window.MUCCA_AUTOSAVE && window.MUCCA_AUTOSAVE.markSaved(); } catch (_) { } /* 12-14: 다음에 열 때 마지막 도면으로 */
      };
      return;
    }
    const { error } = await sb.from('drawings').update({ data: JSON.parse(json) }).eq('id', cur.id);
    if (error) { say('클라우드 저장 실패: ' + error.message, 'err'); return; }
    say(`클라우드에 덮어썼습니다: ${cur.name} (${kb(size)})`, 'ok'); pushSettings(); try { window.MUCCA_AUTOSAVE && window.MUCCA_AUTOSAVE.markSaved(); } catch (_) { }
  }
  async function openMine() {
    if (needLogin()) return;
    const list = $('div', {}, $('p', { class: 'cl-hint', text: '불러오는 중…' }));
    const m = sheet('내 도면', [list], [$('button', { class: 'tbtn', text: '다른 이름으로 저장', onclick: () => { m.remove(); cloudSave(true); } })]);
    const { data, error } = await sb.from('drawings').select('id,name,updated_at,size_bytes').order('updated_at', { ascending: false }).limit(200);
    list.textContent = '';
    if (error) { list.append($('p', { class: 'cl-bad', text: '불러오기 실패: ' + error.message })); return; }
    if (!data.length) { list.append($('p', { class: 'cl-p', text: '아직 저장한 도면이 없습니다. 상단 [클라우드 저장]으로 저장하세요.' })); return; }
    for (const r of data) {
      const row = $('div', { class: 'cl-row' },
        $('div', {}, $('div', { class: 'n', text: r.name + (cur && cur.id === r.id ? '  · 열려 있음' : '') }), $('div', { class: 'm', text: `${fmt(r.updated_at)} · ${kb(r.size_bytes || 0)}` })),
        $('button', { class: 'tbtn primary', text: '열기', onclick: async () => { const ok = await openOne(r.id); if (ok) m.remove(); } }),
        $('button', { class: 'tbtn', text: '삭제', onclick: async () => {
          if (row.dataset.confirm !== '1') { row.dataset.confirm = '1'; row.lastChild.textContent = '한 번 더 눌러 삭제'; return; }
          const { error } = await sb.from('drawings').delete().eq('id', r.id); if (error) { say('삭제 실패: ' + error.message, 'err'); return; }
          if (cur && cur.id === r.id) cur = null; row.remove(); say(`삭제했습니다: ${r.name}`, 'ok'); } }));
      list.append(row);
    }
  }
  async function openOne(id) {
    const { data, error } = await sb.from('drawings').select('id,name,data').eq('id', id).single();
    if (error) { say('열기 실패: ' + error.message, 'err'); return false; }
    try { const d = data.data; if (!d || !d.entities || !d.layers) throw new Error('무카 CAD 도면이 아닙니다');
      pushUndo(true); doc = normDoc(d); sel.clear(); changed(); zoomExtents(); cur = { id: data.id, name: data.name }; say(`클라우드 도면 열기: ${data.name}`, 'ok'); return true;
    } catch (e) { say('열기 실패: ' + e.message, 'err'); return false; }
  }

  /* ---------- 설정 동기화 (단축키·플롯 스타일 등 브라우저 설정) ---------- */
  function localSettings() { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('muccacad.') && !k.startsWith(SYNC_SKIP_PREFIX) && !SYNC_SKIP.includes(k)) o[k] = localStorage.getItem(k); } } catch (_) {} return o; }
  async function pushSettings() { if (!user || !profile) return; const value = localSettings(); await sb.from('user_settings').upsert({ owner: user.id, key: 'local', value }, { onConflict: 'owner,key' }); }
  async function pullSettings() {
    const { data } = await sb.from('user_settings').select('value').eq('key', 'local').maybeSingle();
    if (!data || !data.value) { pushSettings(); return; }
    const loc = localSettings(); let changedN = 0;
    for (const [k, v] of Object.entries(data.value)) { if (typeof v === 'string' && loc[k] !== v) { try { localStorage.setItem(k, v); changedN++; } catch (_) {} } }
    if (changedN) say(`내 설정(단축키 등) ${changedN}개를 불러왔습니다 — 새로고침하면 적용됩니다`, 'ok');
  }

  /* ---------- 사용 기록 · 의견 ---------- */
  const sent = { unknown_cmd: new Set(), n: 0, err: 0 };
  /* v1.10.12 (11-04): 오류 메시지에서 파일 이름·폴더 경로·전자우편을 지우고 보냄 (회사 도면 이름이 기록에 남지 않게) */
  const scrub = m => String(m || '')
    .replace(/(?:[A-Za-z]:)?[\\/](?:[^\\/\s"'<>|:*?]+[\\/])+[^\\/\s"'<>|:*?]*/g, '[경로]')
    .replace(/[^\s"'<>|\\/:*?]+\.(?:dwg|dxf|pdf|dwf|step|stp|igs|iges|ipt|iam|sldprt|sldasm|x_t|3dm|stl|3mf|obj|glb|gltf|png|jpe?g|webp|bmp|tiff?|heic|xlsx?|csv|docx?|pptx?|txt|zip|json)\b/gi, '[파일]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[메일]');
  /* v1.10.75 (12-30 요청): 내 PC 에서 시험할 때(localhost + ?dev=1)의 기록은 운영 DB 로 보내지 않음. 세는 것만 window.__muccaDevEvts 에 남김 */
  const DEVREC = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('dev') === '1';
  const devRec = row => { (window.__muccaDevEvts = window.__muccaDevEvts || []).push(row); };
  async function evt(kind, payload) {
    if (!sb) return;
    if (kind === 'unknown_cmd') { const c = String(payload.cmd || '').toUpperCase(); const lim = /^(AI|FILE|DXF|DWG|L3D|APERTURE|AD|ACAD|SPEC|AUTOSAVE|CADIMP|SCAF|ATTEND|GRADEUP|NEWS|ACCOUNT)_/.test(c) ? 40 : 24; /* v1.10.48: AUTOSAVE·CADIMP 등 긴 원인 이름이 24자에서 버려지던 것 */ /* v1.10.25: 우리 기록 이름은 40자까지 (AI_RECHECK_GEMINI_NO_NOTFOUND 등이 버려지던 것), 사용자가 친 글자는 그대로 24자 */ if (c.length > lim || !/^[A-Z0-9_.\-]+$/.test(c) || sent.unknown_cmd.has(c)) return; /* v1.10.14: 도면 번호처럼 보이는 글자(숫자 2개 이상·'-'·'.' 섞임, 한글 쪽은 숫자 하나라도)는 보내지 않음 */ { const ko = c.startsWith('KO_'), body = ko ? c.slice(3) : (c.includes('_') ? '' : c); if (body && (/[-.]/.test(body) || (body.match(/\d/g) || []).length >= (ko ? 1 : 2))) return; } sent.unknown_cmd.add(c); payload = { cmd: c }; }
    if (kind === 'error' && ++sent.err > 5) return;
    if (kind === 'error' && payload) payload = { ...payload, msg: scrub(payload.msg).slice(0, 200) };
    if (++sent.n > 40) return;
    if (DEVREC) { devRec({ kind, payload }); return; }
    try { await sb.from('events').insert({ kind, payload, app_ver: APP_VER, page: 'cad' }); } catch (_) {}
  }
  window.__muccaEvt = evt;
  /* 12-05: 접속(작업)시간 기록 — 마우스·키보드·터치 입력이 있었던 '분'을 세어 10분마다 한 줄(kind 'active').
     payload: sid = 브라우저마다 무작위 번호(로그인 안 해도 같은 사람 구별, 개인정보 없음), m = 그 10분 중 입력이 있던 분 수(1~10), n = 이 페이지에서 몇 번째 줄
     입력 없는 10분(탭만 켜 둠)은 보내지 않음. 페이지당 150줄(약 25시간)까지. 기존 40개 상한과 따로 셈. */
  (() => {
    if (!sb) return;
    let sid = '';
    try { sid = localStorage.getItem('muccacad.sid') || ''; } catch (_) { }
    if (!/^b_[a-z0-9]{10}$/.test(sid)) { sid = 'b_' + Array.from(crypto.getRandomValues(new Uint8Array(10)), x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); try { localStorage.setItem('muccacad.sid', sid); } catch (_) { } }
    const page = /\/cad-lab\/ai\//.test(location.pathname) ? 'cad-ai' : /\/cad-lab\//.test(location.pathname) ? 'cad-lab' : 'cad';
    let hit = false, mins = 0, ticks = 0, n = 0;
    const mark = () => { hit = true; };
    for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, mark, { passive: true, capture: true });
    /* 창을 닫거나 다른 탭으로 갈 때는 일반 요청이 중간에 끊기므로 keepalive 요청으로 남은 분을 보냄 (짧은 방문도 셈) */
    const tokenNow = () => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i); if (!/^sb-.*-auth-token$/.test(k)) continue;
          const v = JSON.parse(localStorage.getItem(k) || 'null'); const t = v && (v.access_token || (v.currentSession && v.currentSession.access_token));
          const exp = v && (v.expires_at || (v.currentSession && v.currentSession.expires_at));
          if (t && (!exp || exp * 1000 > Date.now() + 30000)) return t;
        }
      } catch (_) { }
      return '';
    };
    /* 12-13: 창을 닫는 순간 남길 AI 기록 한 줄 (일반 요청은 끊기므로 keepalive) — 우리 기록 이름만 */
    window.__muccaEvtKeep = cmd => {
      const c = String(cmd || '').toUpperCase(); if (!/^AI_[A-Z0-9_]{1,37}$/.test(c) || sent.unknown_cmd.has(c) || ++sent.n > 40) return; sent.unknown_cmd.add(c);
      if (DEVREC) { devRec({ kind: 'unknown_cmd', payload: { cmd: c } }); return; }
      try {
        fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/events', { method: 'POST', keepalive: true,
          headers: { apikey: CFG.supabaseKey, Authorization: 'Bearer ' + (tokenNow() || CFG.supabaseKey), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ kind: 'unknown_cmd', payload: { cmd: c }, app_ver: APP_VER, page }) }).catch(() => { });
      } catch (_) { }
    };
    const flush = final => {
      if (!mins || n >= 150) { mins = 0; ticks = 0; return; }
      const m = mins; mins = 0; ticks = 0; n++;
      const row = { kind: 'active', payload: { sid, m, n }, app_ver: APP_VER, page };
      if (DEVREC) { devRec(row); return; }
      if (!final) { sb.from('events').insert(row).then(() => { }, () => { }); return; }
      try {
        fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/events', { method: 'POST', keepalive: true,
          headers: { apikey: CFG.supabaseKey, Authorization: 'Bearer ' + (tokenNow() || CFG.supabaseKey), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify(row) }).catch(() => { });
      } catch (_) { }
    };
    const tick = () => { if (hit) mins++; hit = false; if (++ticks >= 10) flush(); };
    setInterval(tick, 60000);
    const leave = () => { if (hit) mins++; hit = false; flush(true); };
    addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
    window.__muccaActive = () => ({ sid, page, mins, ticks, n, hit });
    window.__muccaActive.tick = tick; /* 시험용: 1분 지난 것처럼 */
  })();
  /* v1.10.11 (11-04): 파일 읽기 오류(NotReadableError — OneDrive 클라우드 전용 파일·다른 프로그램이 잠근 파일 등)
     → 영어 오류 대신 한국어 안내 + 어느 동작이었는지 기록 이름(FILE_NOTREADABLE_OPEN/DROP/PASTE)으로 남김 */
  let lastFileAct = 'X', lastFileAt = 0;
  document.addEventListener('change', e => { const t = e.target; if (t && t.type === 'file') { lastFileAct = 'OPEN'; lastFileAt = Date.now(); } }, true);
  document.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { lastFileAct = 'DROP'; lastFileAt = Date.now(); } }, true);
  document.addEventListener('paste', e => { if (e.clipboardData && e.clipboardData.files && e.clipboardData.files.length) { lastFileAct = 'PASTE'; lastFileAt = Date.now(); } }, true);
  const isNotReadable = r => !!r && (r.name === 'NotReadableError' || /could not be read|NotReadable/i.test(String(r.message || r)));
  let nrShown = 0;
  function fileNotReadable() {
    const act = Date.now() - lastFileAt < 120000 ? lastFileAct : 'X';
    const ko = (typeof FILE_NR_KO === 'string') ? FILE_NR_KO : '파일을 읽지 못했습니다. OneDrive 등 클라우드에만 있는 파일이면 내 PC로 내려받은 뒤, 다른 프로그램에서 열려 있으면 닫고 다시 열어 주세요.';
    if (Date.now() - nrShown > 3000) { nrShown = Date.now(); try { typeof log === 'function' && log(ko, 'err'); } catch (_) {} try { typeof toast === 'function' && toast('파일을 읽지 못했습니다 — 명령창 안내를 확인해 주세요'); } catch (_) {} }
    evt('unknown_cmd', { cmd: 'FILE_NOTREADABLE_' + act });
  }
  window.__muccaFileNotReadable = fileNotReadable;
  /* 11-14: 3D 정밀 엔진(replicad_single.wasm)에서 새어 나온 오류는 위 'error' 5건 상한과 따로 횟수만 세어
     약 1분 뒤 1건으로 보냄: L3D_UNCAUGHT_<횟수>_<3D상태>_<마지막 3D 동작>
     3D상태 = LAB.ext(P 사진·도면→3D / X 다른 외부 / N 없음) + 보기(2 / S 2D|3D / 3) · 동작 = SEL·CHG·ROT·ZOOM·BLD·AI … (도면 내용 없음) */
  let l3dUnc = 0, l3dUncT = 0, l3dUncSent = 0, l3dUncSt = '';
  function l3dState() {   // 처음 터질 때의 3D 상태 (엔진을 버리기 전)
    let E = 'N', M = '2', A = 'X';
    try { const L = window.LAB3D; if (L) { E = L.ext ? (L.ext.kind === 'photo' ? 'P' : 'X') : (L.occBroken ? 'B' : 'N'); const m = L._v ? L._v().mode() : '2d'; M = m === '3d' ? '3' : m === 'split' ? 'S' : '2'; A = String(L.act || 'X').replace(/[^A-Z]/g, '').slice(0, 4) || 'X'; } } catch (_) {}
    return `${E}${M}_${A}`;
  }
  function l3dUncSend() {
    l3dUncT = 0; const n = Math.min(999, l3dUnc); l3dUnc = 0; if (!n || ++l3dUncSent > 3) return;
    evt('unknown_cmd', { cmd: `L3D_UNCAUGHT_${n}_${l3dUncSt}` });
  }
  window.addEventListener('error', e => { try { if (/replicad_single\.wasm/.test(String(e.filename || ''))) { l3dUnc++; if (!l3dUncT) { l3dUncSt = l3dState(); l3dUncT = setTimeout(l3dUncSend, window.__muccaUncDelay || 60000); } } } catch (_) {} });
  window.addEventListener('error', e => { if (isNotReadable(e.error) || isNotReadable(e.message)) { fileNotReadable(); return; } evt('error',{ msg: String(e.message || '').slice(0, 200), at: `${String(e.filename || '').split('/').pop()}:${e.lineno || 0}` }); });
  /* 12-07: 'Failed to fetch'(at: promise)가 어느 요청인지 모르던 것 → 실패한 fetch 의 주소(호스트+경로, 쿼리 뺌)를 3초 동안 기억해 함께 남김.
     연결 프로그램(127.0.0.1·localhost) 확인 중 실패는 오류가 아니라 기록 AI_HUB_FETCH_FAIL 로 (연결 프로그램이 꺼져 있으면 생기는 정상 상황) */
  let lastFetchFail = null; const fetchFailOf = new WeakMap();
  try { const of = window.fetch; if (of && !of.__mucca) { const wf = function (input, init) { const u = (() => { try { const x = new URL(typeof input === 'string' ? input : (input && input.url) || '', location.href); return x.host + x.pathname; } catch (_) { return '?'; } })();
      return of(input, init).catch(err => { lastFetchFail = { u, t: Date.now() }; try { if (err && typeof err === 'object') fetchFailOf.set(err, lastFetchFail); } catch (_) { } throw err; }); }; wf.__mucca = true; window.fetch = wf; } } catch (_) { }
  window.addEventListener('unhandledrejection', e => { if (isNotReadable(e.reason)) { fileNotReadable(); e.preventDefault(); return; }
    const msg = String((e.reason && e.reason.message) || e.reason || '');
    const ff = (e.reason && typeof e.reason === 'object' && fetchFailOf.get(e.reason)) || (lastFetchFail && Date.now() - lastFetchFail.t < 3000 && /fetch|network|load failed/i.test(msg) ? lastFetchFail : null);
    if (ff && /^(127\.0\.0\.1|localhost)(:|$)/.test(ff.u)) { evt('unknown_cmd', { cmd: 'AI_HUB_FETCH_FAIL' }); e.preventDefault(); return; }
    evt('error', { msg: msg.slice(0, 200), at: ff ? ('promise fetch ' + ff.u).slice(0, 80) : 'promise' }); });

  /* 문의 → 문의 게시판 목록부터 (내 문의 확인 + [문의 쓰기]), 새 탭: 그리던 도면은 그대로 */
  bFeedback.onclick = () => { window.open('/qna/?from=cad', '_blank', 'noopener'); };
  const _oldFeedback = () => {
    const ta = $('textarea', { class: 'cl-ta', maxlength: '1000', placeholder: '예: DIMORD(세로좌표 치수)가 없어요 / 해치 패턴 ANSI32가 필요해요 / 이 버튼이 헷갈려요' });
    ta.onkeydown = e => e.stopPropagation();
    const ok = $('button', { class: 'tbtn primary', text: '보내기' });
    const m = sheet('의견 보내기', [$('p', { class: 'cl-p', text: '없는 기능, 불편한 점, 오토캐드와 다르게 동작하는 곳을 알려 주세요.' }), ta, $('p', { class: 'cl-hint', text: '회사명·고객명·단가·실제 도면 내용은 적지 말아 주세요. 보낸 내용은 기능 개선에만 씁니다.' })], [ok]);
    setTimeout(() => ta.focus(), 50);
    ok.onclick = async () => { const t = ta.value.trim(); if (t.length < 2) { ta.focus(); return; } if (!sb) { m.remove(); return; } ok.disabled = true;
      const { error } = DEVREC ? (devRec({ kind: 'feedback' }), {}) : await sb.from('events').insert({ kind: 'feedback', payload: { text: t.slice(0, 1000) }, app_ver: APP_VER, page: 'cad' });
      ok.disabled = false; if (error) { say('보내기 실패: ' + error.message, 'err'); return; } m.remove(); say('의견을 보냈습니다. 고맙습니다!', 'ok'); };
  };

  /* ---------- 새 도면·파일 열기 → 클라우드 연결 끊기 ---------- */
  const bNew = document.getElementById('bNew'), fileIn = document.getElementById('fileIn');
  if (bNew) { const o = bNew.onclick; bNew.onclick = e => { cur = null; return o && o.call(bNew, e); }; }
  if (fileIn) { const o = fileIn.onchange; fileIn.onchange = e => { cur = null; return o && o.call(fileIn, e); }; }
  bCloudSave.onclick = () => cloudSave(false);

  /* ---------- [저장 ▾]: 클라우드 저장 · JSON 파일 저장을 하나로 ---------- */
  (function saveMenu() {
    const bs = document.getElementById('bSave'); if (!bs) return;
    const st = document.createElement('style');
    st.textContent = `.svMenu{min-width:290px}
.svMenu button{flex-direction:column;align-items:flex-start;gap:2px;padding:8px 14px}
.svMenu .row{display:flex;justify-content:space-between;align-items:center;width:100%;gap:18px}
.svMenu .d{font-size:11.5px;color:var(--ink-dim);line-height:1.45;white-space:normal}
.svMenu button:hover .d,.svMenu button:focus-visible .d{color:#dfe8ff}
.svMenu hr{border:0;border-top:1px solid #3a414c;margin:4px 0}
.svWrap{position:relative;display:inline-flex}
#bSaveMenu[aria-expanded="true"]{background:var(--rule,#333a44)}`;
    document.head.appendChild(st);
    const b = $('button', { class: 'tbtn', id: 'bSaveMenu', title: '저장 — 클라우드(내 계정) 또는 JSON 파일(내 PC)', 'aria-haspopup': 'menu', 'aria-expanded': 'false', text: '저장 ▾' });
    const m = $('div', { class: 'outMenu svMenu', role: 'menu' }); m.hidden = true;
    const item = (label, key, desc, run) => {
      const row = $('span', { class: 'row' }, $('span', { text: label })); if (key) row.append($('span', { class: 'k', text: key }));
      const mi = $('button', { role: 'menuitem', tabindex: '-1' }, row, $('span', { class: 'd', text: desc }));
      mi.onclick = () => { close(); run(); }; return mi;
    };
    function build() {
      m.textContent = '';
      if (READY) {
        m.append(item('도면 클라우드 저장', 'Ctrl+Shift+S', cur ? `"${cur.name}"에 덮어쓰기 · 어느 PC에서든 [내 도면]으로 열기` : '내 계정에 저장 · 어느 PC에서든 [내 도면]으로 열기' + (user ? '' : ' (로그인 필요)'), () => cloudSave(false)));
        if (cur) m.append(item('클라우드에 새 도면으로 저장', '', '지금 도면을 다른 이름으로 하나 더 저장', () => cloudSave(true)));
        m.append($('hr'));
      }
      m.append(item('JSON 파일로 저장', '', '내 PC에 .json 파일로 내려받기 · [열기]로 다시 불러오기', () => bs.click()));
      /* v1.10.1 (11-01 갤러리 제안 "저장에도 DXF로 저장이 나오면 좋겠다"): 저장 메뉴에서 바로 DXF·DWG 파일로 */
      const dx = document.getElementById('bDxf'), dw = document.getElementById('miDwg');
      if (dx || dw) m.append($('hr'));
      if (dx) m.append(item('DXF로 저장', '', '내 PC에 DXF 파일(zip 묶음)로 내려받기 · AutoCAD 등 다른 캐드에서 열기', () => dx.click()));
      if (dw) m.append(item('DWG로 저장 (AutoCAD 2013)', 'DWGOUT', '내 PC에 .dwg 파일로 내려받기 · 블록·속성 포함', () => dw.click()));
    }
    const place = () => { const r = b.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(r.left, innerWidth - m.offsetWidth - 4)) + 'px'; m.style.top = (r.bottom + 4) + 'px'; };
    function open(first) { build(); m.hidden = false; b.setAttribute('aria-expanded', 'true'); place(); if (first) { const f = m.querySelector('button'); if (f) f.focus(); } }
    function close() { if (m.hidden) return; m.hidden = true; b.setAttribute('aria-expanded', 'false'); }
    b.onclick = e => { e.stopPropagation(); m.hidden ? open(e.detail === 0) : close(); };
    b.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); open(true); } });
    m.addEventListener('keydown', e => { const bs2 = [...m.querySelectorAll('button')], i = bs2.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); bs2[(i + 1) % bs2.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); bs2[(i - 1 + bs2.length) % bs2.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); b.focus(); }
      else if (e.key === 'Tab') close(); });
    document.addEventListener('pointerdown', e => { if (!m.hidden && !m.contains(e.target) && e.target !== b) close(); }, true);
    addEventListener('resize', close); addEventListener('blur', close);
    const wrap = $('span', { class: 'svWrap' }); bs.before(wrap); wrap.append(b); document.body.appendChild(m);
    bs.style.display = 'none';
  })();

  bMine.onclick = openMine;
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'S' || e.key === 's') && READY) { e.preventDefault(); cloudSave(false); } }, true);


  /* ---------- 로그인 게이트: 로그인 + 닉네임 전에는 캐드를 쓸 수 없음 ---------- */
  const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('dev') === '1';
  const gateEl = $('div', { class: 'cl-gate', role: 'dialog', 'aria-modal': 'true', 'aria-label': '무카 CAD 시작하기' });
  let gateState = '';
  function gate(state) {
    if (DEV || !READY) state = 'off';
    if (state === gateState) return; gateState = state;
    if (state === 'off') { gateEl.remove(); return; }
    gateEl.textContent = '';
    const box = $('div', { class: 'g' }, $('div', { class: 'lg' }, $('img', { src: '/assets/logo.jpg', alt: '' }), $('span', { text: '무카 CAD 베타' })));
    if (state === 'loading') { box.append($('p', { text: '불러오는 중…' })); }
    if (state === 'login') {
      box.append($('h2', { text: '카카오로 로그인하고 시작하세요' }),
        $('p', { text: '로그인하면 도면을 클라우드에 저장하고, 공유 블록을 내 캐드로 가져올 수 있습니다. 무료 베타입니다.' }),
        $('button', { class: 'kakao', text: '카카오로 시작하기', onclick: login }),
        $('div', { class: 'links' }, $('a', { href: '/', text: '홈' }), $('a', { href: '/community/', text: '커뮤니티 둘러보기' }), $('a', { href: '/beta/', text: '베타 이용 안내' }), $('a', { href: '/privacy/', text: '개인정보처리방침' }), $('a', { href: '/oss/', text: '오픈소스 고지' })));
    }
    if (state === 'nickname') {
      const inp = $('input', { class: 'cl-in', maxlength: '12', placeholder: '예: 도면장인_01', autocomplete: 'off', 'aria-label': '닉네임' });
      const hint = $('p', { class: 'cl-hint sub', text: '한글, 영문, 숫자, 밑줄(_) 2~12자. 카카오 이름 대신 이 닉네임만 보입니다.' });
      const go = $('button', { class: 'tbtn primary go', text: '이 닉네임으로 시작' });
      box.append($('h2', { text: '닉네임을 정해 주세요' }), $('p', { text: '공유한 블록과 도면에 이 닉네임이 표시됩니다. 나중에 바꿀 수 있어요.' }), inp, hint, go,
        $('div', { class: 'links' }, $('a', { href: '#', text: '다른 계정으로 로그인', onclick: e => { e.preventDefault(); logout(); } })));
      let t = 0;
      inp.oninput = () => { const n = inp.value.trim(), bad = checkNick(n); hint.className = 'cl-hint sub ' + (bad ? 'cl-bad' : ''); hint.textContent = bad || '확인 중…'; clearTimeout(t); if (bad) return;
        t = setTimeout(async () => { const { data, error } = await sb.rpc('nickname_available', { n }); if (inp.value.trim() !== n) return;
          hint.textContent = error ? '확인하지 못했습니다: ' + error.message : (data ? '쓸 수 있는 닉네임입니다' : '이미 쓰는 닉네임입니다'); hint.className = 'cl-hint sub ' + (!error && data ? 'cl-ok' : 'cl-bad'); }, 350); };
      inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); };
      go.onclick = async () => { const n = inp.value.trim(), bad = checkNick(n); if (bad) { hint.textContent = bad; hint.className = 'cl-hint sub cl-bad'; return; }
        go.disabled = true; const { error } = await sb.from('profiles').insert({ id: user.id, nickname: n }); go.disabled = false;
        if (error) { hint.textContent = error.code === '23505' ? '이미 쓰는 닉네임입니다' : '저장하지 못했습니다: ' + error.message; hint.className = 'cl-hint sub cl-bad'; return; }
        profile = { nickname: n }; renderAcct(); gate('off'); say(`환영합니다, ${n}님`, 'ok'); pullSettings(); runImport(); };
      setTimeout(() => inp.focus(), 60);
    }
    gateEl.append(box); document.body.append(gateEl);
  }
  gate(READY && !DEV ? 'loading' : 'off');

  /* ---------- 썸네일 (현재 도면 또는 블록 하나) ---------- */
  function thumbOf(blockName) {
    const keepDoc = doc, keepView = Object.assign({}, view), keepSel = new Set(sel), keepGrid = flags.grid;
    try {
      if (blockName) doc = Object.assign({}, keepDoc, { entities: [{ id: 999999, type: 'insert', name: blockName, p: { x: 0, y: 0 }, sx: 1, sy: 1, rot: 0, layer: '0', color: null, lt: null, lw: null }] });
      sel.clear(); flags.grid = false; zoomExtents(); render();
      const cvs = document.getElementById('cv'), w = 640, h = 400, o = document.createElement('canvas'); o.width = w; o.height = h;
      const g = o.getContext('2d'); g.fillStyle = '#111418'; g.fillRect(0, 0, w, h);
      const k = Math.min(w / cvs.width, h / cvs.height); const dw = cvs.width * k, dh = cvs.height * k;
      g.drawImage(cvs, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return o.toDataURL('image/jpeg', 0.82);
    } catch (e) { return null; }
    finally { doc = keepDoc; Object.assign(view, keepView); sel = keepSel; flags.grid = keepGrid; dirty = true; }
  }

  /* ---------- 커뮤니티에 공유 ---------- */
  const TEXT_TYPES = ['text', 'table', 'attdef'];
  function stripText(d) { const c = structuredClone(d); c.entities = (c.entities || []).filter(e => !TEXT_TYPES.includes(e.type)).map(e => { if (e.type === 'insert') delete e.attrs; return e; });
    for (const b of Object.values(c.blocks || {})) b.ents = (b.ents || []).filter(e => !TEXT_TYPES.includes(e.type)); return c; }
  function openShare() {
    if (needLogin()) return;
    const blocks = Object.keys(BL());
    const what = $('select', { class: 'cl-in' }, $('option', { value: '', text: '지금 도면 전체' }), ...blocks.map(n => $('option', { value: n, text: '블록: ' + n })));
    const title = $('input', { class: 'cl-in', maxlength: '60', placeholder: '예: M10 육각볼트 (KS B 1002)' });
    const desc = $('textarea', { class: 'cl-ta', maxlength: '600', placeholder: '어디에 쓰는지, 규격, 기준점 위치 등을 적어 주세요' }); desc.style.minHeight = '72px'; desc.style.height = '84px';
    const tags = $('input', { class: 'cl-in', maxlength: '120', placeholder: '태그를 쉼표로: 볼트, KS, 체결' });
    const noText = $('input', { type: 'checkbox' }); noText.checked = true;
    const c1 = $('input', { type: 'checkbox' }), c2 = $('input', { type: 'checkbox' });
    const pv = $('div', { class: 'pv' });
    const go = $('button', { class: 'tbtn primary', text: '공유하기' });
    const refresh = () => { const u = thumbOf(what.value || null); pv.style.backgroundImage = u ? `url(${u})` : ''; pv.dataset.u = u || ''; if (!title.value && what.value) title.value = what.value; };
    for (const el of [title, desc, tags]) el.onkeydown = e => e.stopPropagation();
    what.onchange = refresh;
    const body = $('div', { class: 'cl-share' },
      $('div', { class: 'row2' }, $('div', {}, $('label', { text: '무엇을 공유할까요' }), what, $('label', { text: '이름' }), title, $('label', { text: '태그' }), tags), $('div', {}, $('label', { text: '미리보기' }), pv)),
      $('label', { text: '설명 (선택)' }), desc,
      $('label', { class: 'chk' }, noText, $('span', { text: '문자(표제란·주기·표) 빼고 공유 — 회사명이나 품번이 남지 않게 권장' })),
      $('label', { class: 'chk' }, c1, $('span', { text: '회사 기밀이나 고객 정보가 들어 있지 않습니다' })),
      $('label', { class: 'chk' }, c2, $('span', { text: '내가 그렸거나 공유해도 되는 도면입니다. 공유하면 누구나 보고 복사해 쓸 수 있고, 무카 CAD 개선(블록 모음·AI 예시)에도 쓰일 수 있습니다' })));
    const m = sheet('커뮤니티에 공유', [body], [go]);
    setTimeout(refresh, 30);
    go.onclick = async () => {
      if (!c1.checked || !c2.checked) { say('공유 전에 확인 항목 두 개를 체크해 주세요', 'err'); return; }
      const t = title.value.trim(); if (t.length < 2) { title.focus(); return; }
      let kind = 'drawing', data;
      if (what.value) { const b = BL()[what.value]; if (!b) return; kind = 'block';
        const used = new Set((b.ents || []).map(e => e.layer)); data = { name: what.value, block: structuredClone(b), layers: doc.layers.filter(l => used.has(l.name)) };
        if (noText.checked) data.block.ents = data.block.ents.filter(e => !TEXT_TYPES.includes(e.type)); }
      else { data = noText.checked ? stripText(doc) : structuredClone(doc); }
      const json = JSON.stringify(data); if (new Blob([json]).size > 2e6) { say('공유는 2MB까지입니다. 필요한 부분만 블록으로 만들어 공유해 주세요', 'err'); return; }
      const tg = [...new Set(tags.value.split(',').map(x => x.trim()).filter(Boolean))].slice(0, 8).map(x => x.slice(0, 20));
      go.disabled = true;
      const { data: row, error } = await sb.from('shared_items').insert({ kind, title: t, description: desc.value.trim(), tags: tg, data, thumb: pv.dataset.u || null }).select('id').single();
      go.disabled = false;
      if (error) { say('공유하지 못했습니다: ' + error.message, 'err'); return; }
      m.remove(); evt('share', { kind });
      /* v1.10.2 (11-02): 블록은 올리면 바로 크레딧 +1 확정, 도면은 +1 대기(7일 뒤 또는 누군가 가져가면 확정) */
      let got = null; try { const q = await sb.from('shared_items').select('credited').eq('id', row.id).maybeSingle(); got = q.data ? !!q.data.credited : null; } catch (_) { }
      const rule = '빈 블록·이미 있는 모양은 크레딧이 없고, 신고로 숨겨지면 돌려놓습니다.';
      const msg = got === false ? '이번 공유는 크레딧 대상이 아닙니다. ' + rule : kind === 'block' ? '크레딧 +1을 받았습니다. ' + rule : '크레딧 +1이 대기 중이며, 7일 동안 신고가 없거나 다른 사람이 가져가면 확정됩니다. ' + rule;
      say(`커뮤니티에 공유했습니다: ${t} — ${got === false ? '크레딧 없음' : kind === 'block' ? '크레딧 +1' : '크레딧 +1 대기'}`, 'ok');
      sheet('공유했습니다', [$('p', { class: 'cl-p', text: '커뮤니티에서 누구나 찾아볼 수 있습니다. ' + msg + ' 요청 게시판에 같은 걸 찾는 글이 있으면 답으로 걸어 보세요.' })],
        [$('a', { class: 'tbtn primary', href: '/community/?id=' + row.id, target: '_blank', rel: 'noopener', text: '커뮤니티에서 보기' })]);
    };
  }
  bShare.onclick = openShare;

  /* ---------- 커뮤니티에서 가져오기 (?import=아이디) ---------- */
  let imported = false;
  async function runImport() {
    const id = new URLSearchParams(location.search).get('import'); if (!id || imported) return; imported = true;
    history.replaceState(null, '', location.pathname);
    if (!(await importGate(id))) { say('가져오기를 취소했습니다', 'me'); return; }
    const { data, error } = await sb.rpc('community_copy', { item_id: id });
    if (error) { say('가져오지 못했습니다: ' + error.message, 'err'); return; }
    const d = data.data;
    if (data.paid) say(`크레딧 ${data.cost || 1}개를 써서 가져왔습니다 (남은 크레딧 ${data.credits})`, 'ok'); else if (data.free) say(`오늘 무료 크레딧 1개를 써서 가져왔습니다 (남은 무료 ${data.free_left})`, 'ok');
    if (data.kind === 'block') {
      let name = d.name || data.title, n = name, i = 2; while (BL()[n]) n = `${name}_${i++}`;
      pushUndo(); for (const l of d.layers || []) { if (!doc.layers.find(x => x.name === l.name)) doc.layers.push(l); }
      for (const e of (d.block && d.block.ents) || []) if (e.layer) ensureLayer(e.layer);
      BL()[n] = d.block; changed();
      say(`블록 "${n}"을(를) 가져왔습니다 (${data.author}님 공유). I 명령으로 삽입하세요`, 'ok');
    } else {
      if (!d || !d.entities || !d.layers) { say('가져온 도면 형식이 올바르지 않습니다', 'err'); return; }
      pushUndo(true); doc = normDoc(d); sel.clear(); changed(); zoomExtents(); cur = null;
      say(`"${data.title}" 도면을 열었습니다 (${data.author}님 공유). Ctrl+Z로 이전 도면으로 돌아갑니다`, 'ok');
    }
  }

  /* ---------- 시작 ---------- */
  renderAcct();
  if (!READY) return;
  sb.auth.onAuthStateChange((ev, session) => {
    const u = session ? session.user : null;
    if ((u && u.id) === (user && user.id)) return;
    user = u; profile = null; renderAcct();
    if (user) { gate('loading'); setTimeout(loadProfile, 0); } else gate('login');
  });
  sb.auth.getSession().then(({ data }) => { if (!data.session) gate('login'); });
  const q = new URLSearchParams(location.search); const err = q.get('error_description') || new URLSearchParams(location.hash.slice(1)).get('error_description');
  if (err) say('로그인 실패: ' + err, 'err');
})();
