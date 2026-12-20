/* 카우스 소거법 사이트 공통 스크립트 — 로그인 상태 표시 (무카 CAD와 같은 계정) */
(function () {
  'use strict';
  const C = window.COWS_CONFIG || {};
  const sb = (C.supabaseUrl && window.supabase) ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
  }) : null;
  const S = window.COWS = { sb, user: null, nick: null, grade: 1, ready: null };
  /* 기여 등급: 기능사 → 산업기사 → 기사 → 기술사 (아이콘은 구글 플로우로 만든 육각 너트) */
  S.GRADES = ['', '기능사', '산업기사', '기사', '기술사', '명장']; S.GRADES[9] = '운영자';
  S.gradeIcon = function (g, size) {
    g = (g | 0) === 9 ? 9 : Math.min(5, Math.max(1, (g | 0) || 1)); size = size || 18;
    return `<img class="gr" src="/assets/grade/g${g}.png" srcset="/assets/grade/g${g}.png 1x, /assets/grade/g${g}@2x.png 2x" width="${size}" height="${size}" alt="${S.GRADES[g]}" title="${S.GRADES[g]}">`;
  };
  S.wallet = async function () { if (!sb || !S.user) return null; const { data, error } = await sb.rpc('my_wallet'); return error ? null : data; };
  S.gradeGuide = function () {
    const d = document.createElement('div'); d.className = 'dlg';
    const rows = [[1, '처음 닉네임을 정하면'], [2, '기여 3점'], [3, '기여 10점'], [4, '기여 30점'], [5, '전체 상위 10%<br>(기술사 이상)']]
      .map(([g, t]) => `<li${g === 5 ? ' class="top"' : ''}>${S.gradeIcon(g, 40)}<span><b>${S.GRADES[g]}</b><br><span class="muted">${t}</span></span></li>`).join('');
    d.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="기여 등급 안내" style="width:min(680px,100%)"><header><h3>기여 등급과 크레딧</h3><button class="x" data-x>닫기</button></header>
      <div class="in"><ul class="ladder">${rows}</ul>
      <p class="muted" style="font-size:14px;margin:16px 0 6px"><b style="color:var(--ink)">명장</b> 점수 기준이 아니라 전체 사용자 중 기여 점수 상위 10%에게 주는 등급입니다. 기술사 점수(30점) 이상인 사람만 후보이고, 순위는 공유·가져감이 생길 때마다 다시 매깁니다.</p>
      <p class="muted" style="font-size:14px;margin:0 0 6px"><b style="color:var(--ink)">기여 점수</b> 공유가 확정되면 +1, 다른 사람이 내 블록·도면을 가져갈 때마다 +1, 요청에 답해 채택되면 +2</p>
      <p class="muted" style="font-size:14px;margin:0 0 6px"><b style="color:var(--ink)">크레딧</b> 처음 3개. 블록을 공유하면 바로 +1(도면은 +1이 대기했다가 7일 동안 신고가 없거나 누군가 가져가면 확정). 누군가 찾았는데 없던 것을 올리면 +2 더. 요청 게시판 현상금으로도 받습니다. <b style="color:var(--ink)">가져오기</b>는 처음 가져오는 블록·도면 1개에 크레딧 1개(운영자 블록 포함). 매일 무료 크레딧 3개가 다시 채워지고(3개까지), 다 쓰면 내 크레딧을 씁니다. 한 번 가져온 것은 다시 무료입니다.</p>
      <p class="muted" style="font-size:14px;margin:0 0 6px;display:flex;gap:8px;align-items:center">${S.gradeIcon(9, 22)}<span><b style="color:var(--ink)">운영자</b> 카우스 소거법 운영자(흑우)만 다는 표시입니다. 기여 순위와 명장 계산에서는 빠집니다.</span></p>
      <p class="muted" style="font-size:14px;margin:0">빈 도면·이미 있는 모양은 크레딧이 없습니다(공유로 받는 크레딧은 하루 한도 없이 쌓입니다). 신고로 숨겨지면 받은 크레딧을 돌려놓습니다.</p></div></div>`;
    document.body.append(d);
    const close = () => d.remove();
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  };

  S.login = async function (back) {
    if (!sb) return;
    const redirectTo = back || (location.origin + location.pathname + location.search);
    const { error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo } });
    if (error) alert('로그인을 시작하지 못했습니다: ' + error.message);
  };
  S.logout = async function () { if (sb) await sb.auth.signOut(); location.reload(); };
  /* 미리보기 그림: base64 이미지 데이터 주소만 허용 (따옴표·스크립트가 끼어들 수 없게) */
  S.thumb = t => (typeof t === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(t)) ? `background-image:url('${t}')` : '';
  S.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function paint() {
    const slot = document.querySelector('[data-who]'); if (!slot) return;
    slot.textContent = '';
    if (!sb) return;
    if (!S.user) {
      const b = document.createElement('button'); b.className = 'btn kakao sm'; b.type = 'button'; b.textContent = '카카오 로그인';
      b.onclick = () => S.login(); slot.append(b); return;
    }
    const a = document.createElement('a'); a.className = 'nick'; a.href = '/cad/?account=1'; a.title = '계정 정보 보기 (가입일·등급·활동 기록·탈퇴)'; /* 12-14 조미료님: 어느 페이지에서든 프로필을 누르면 무카 CAD 계정 정보 창으로 */
    const img = document.createElement('img'); img.alt = ''; const m = S.user.user_metadata || {}; if (m.avatar_url || m.picture) img.src = m.avatar_url || m.picture;
    const t = document.createElement('span'); t.textContent = S.nick || '닉네임 정하기';
    a.append(img, t); if (S.nick) a.insertAdjacentHTML('beforeend', S.gradeIcon(S.grade)); slot.append(a);
  }

  S.ready = (async function () {
    if (!sb) { paint(); return S; }
    const { data } = await sb.auth.getSession();
    S.user = data.session ? data.session.user : null;
    if (S.user) {
      const { data: p } = await sb.from('profiles').select('nickname,grade').eq('id', S.user.id).maybeSingle();
      S.nick = p ? p.nickname : null; S.grade = p ? p.grade : 1;
    }
    paint();
    return S;
  })();

  /* 12-20 조미료님: 커뮤니티(블록·도면 공유 · 엔지니어 갤러리 · 요청) 맨 위에 운영자 [공지] 글 고정 줄 */
  (async function notice() {
    const tabs = document.querySelector('nav.ctabs'); if (!tabs || !sb) return;
    try {
      const { data } = await sb.from('board_posts').select('id,title,created_at').eq('status', 'public').eq('author_grade', 9).like('title', '[공지]%').order('created_at', { ascending: false }).limit(1);
      const n = data && data[0]; if (!n) return;
      if (/[?&]id=/.test(location.search) && location.search.includes(n.id)) return;   // 그 공지 글을 보고 있을 때는 숨김
      const st = document.createElement('style');
      st.textContent = '.ntcbar{display:flex;align-items:center;gap:10px;margin:-10px 0 18px;padding:10px 14px;border:1px solid rgba(31,122,255,.35);border-radius:10px;background:rgba(31,122,255,.08);text-decoration:none;color:var(--ink)}.ntcbar:hover{background:rgba(31,122,255,.14)}.ntcbar b{flex:none;font-size:12px;color:#fff;background:#1f7aff;border-radius:4px;padding:2px 7px}.ntcbar span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.ntcbar i{flex:none;margin-left:auto;font-style:normal;color:var(--ink-3);font-size:13px}';
      document.head.appendChild(st);
      const a = document.createElement('a'); a.className = 'ntcbar'; a.href = '/board/?id=' + encodeURIComponent(n.id);
      const b = document.createElement('b'); b.textContent = '공지';
      const t = document.createElement('span'); t.textContent = n.title.replace(/^\[공지\]\s*/, '');
      const i = document.createElement('i'); i.textContent = '자세히 ›';
      a.append(b, t, i); tabs.after(a);
    } catch (_) { }
  })();
})();
