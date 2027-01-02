/* 무카 CAD [테스트 서버] 손그림 개선용으로 보내기 (2026-12-29, 조미료님: "보내기 전 '개선용으로 보내시겠습니까' 확인 버튼이 뜨게")
   - AI 가 손그림·도면 사진을 읽어 채운 판금 양식으로 전개도를 그린 뒤, 한 번 물어봄. [보내기]를 눌러야만 나감 (닫기·안 보내기 = 아무것도 안 보냄)
   - 보내는 것: 화면에 보이는 그림(긴 쪽 1600px JPEG 로 다시 그림 → 사진 속 위치 정보 없음, 가린 곳은 검게 칠해진 채), AI 가 읽은 값과 사람이 고친 값, 무카 CAD 판
   - 안 보내는 것: 부품명·AI 메모·읽은 곳 글, 파일 이름
   - 저장: Supabase 비공개 버킷 sketches + 표 sketch_samples (본인·운영자만 봄, 6개월). 받을 수 있는지는 서버 함수 sketch_can 이 정함 — 처리방침을 고치기 전에는 운영자만 */
(function () {
  'use strict';
  const PX = 1600, OFF = 'muccacad.local.sketchoff', EV = c => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: c }); } catch (_) { } };
  /* 조미료님 01-02: "손그림은 손그림 도면화 개발에만 이용된다는 문구가 있어야해" */
  const USE = '보낸 손그림은 손그림 도면화(손그림을 도면으로 바꾸는 기능) 개발에만 이용됩니다.';
  const cloud = () => (window.__muccaCloud || {}).sb, el = (t, a, ...k) => { const e = Object.assign(document.createElement(t), a || {}); e.append(...k); return e; };
  const seen = new Set(), key = u => { let h = 5381; for (let i = 0; i < u.length; i += Math.max(1, Math.floor(u.length / 5000))) h = (h * 33 ^ u.charCodeAt(i)) >>> 0; return u.length + '_' + h; };
  const css = el('style'); css.textContent = `.skBox{display:grid;gap:10px;font-size:13px;line-height:1.55}.skBox p{margin:0}.skBox .q{font-size:15px;font-weight:600}.skPics{display:flex;flex-wrap:wrap;gap:8px}.skPics canvas{max-width:100%;max-height:min(26vh,300px);border:1px solid var(--rule);border-radius:6px;background:#fff;cursor:crosshair;touch-action:none}.skBox ul{margin:0;padding-left:18px}.skBox small{color:var(--ink-dim,#9aa4b5)}.skWarn{color:#ffd166}.skOnly{font-weight:600}.skBox a{color:inherit}.skAll{display:grid;gap:14px}.skAll .it{border:1px solid var(--rule);border-radius:8px;padding:10px;display:grid;gap:8px}.skAll .ims{display:flex;flex-wrap:wrap;gap:8px}.skAll .ims img{max-width:100%;max-height:260px;background:#fff;border-radius:4px}.skAll table{border-collapse:collapse;font-size:12px}.skAll td,.skAll th{border:1px solid var(--rule);padding:3px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}.skAll td:first-child{white-space:nowrap}.skAll tr.df td{color:#ffd166}.skRow{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.skList{display:grid;gap:8px}.skList>div{display:flex;gap:10px;align-items:center}.skList img{width:72px;height:54px;object-fit:contain;background:#fff;border-radius:4px}.skErr{color:var(--danger,#e5574c)}`; document.head.append(css);

  async function who() { const sb = cloud(); if (!sb) return null; try { const s = await sb.auth.getSession(), u = s.data.session && s.data.session.user; if (!u) return null; const r = await sb.rpc('sketch_can'); return !r.error && r.data === true ? u : null; } catch (_) { return null; } }
  const load = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림을 읽지 못했습니다')); i.src = u; });
  const clean = v => { const f = r => { const o = {}; for (const k of ['seg', 'side', 'off', 'from', 'wid', 'len', 'lenfrom', 'dir', 'ang', 'c', 'd', 'w', 'wfrom', 'kind', 'size', 'st', 'edited']) if (r[k] != null && r[k] !== '') o[k] = r[k]; return o; }; return { v: Object.fromEntries(['profile', 't', 'r', 'k', 'w', 'ref'].map(k => [k, (v.v || {})[k]]).filter(x => x[1] != null)), rows: (v.rows || []).map(f), flaps: (v.flaps || []).map(f), cuts: v.cuts || {}, mat: v.mat || '', st: v.st || {} }; };

  /* 물어보기. s = {imgs:[dataURL], ai:{…}, final:{…}} → 'sent' | 'no' | 'skip' */
  async function ask(s) {
    const imgs = (s.imgs || []).slice(0, 4); if (!imgs.length) return 'skip';
    const k = imgs.map(key).join('|'); if (seen.has(k)) return 'skip'; try { if (localStorage.getItem(OFF) === '1') return 'skip'; } catch (_) { }
    const u = await who(); if (!u) return 'skip'; let pics; try { pics = await Promise.all(imgs.map(load)); } catch (_) { return 'skip'; } if (seen.has(k)) return 'skip'; seen.add(k); EV('SK_ASK');
    return new Promise(done => {
      const box = el('div', { className: 'skBox' }), wrap = el('div', { className: 'skPics' }), undo = [], err = el('p', { className: 'skErr' }); err.setAttribute('role', 'alert');
      const cv = pics.map((im, n) => {
        const q = Math.min(1, PX / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(im.naturalWidth * q)), height: Math.max(1, Math.round(im.naturalHeight * q)) }), g = c.getContext('2d'); c.setAttribute('aria-label', `보낼 그림 ${n + 1}`); const hide = [];
        const paint = t => { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); g.fillStyle = '#000'; for (const r of t ? [...hide, t] : hide) g.fillRect(...r); }; paint(); let a = null, r = null;
        const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; };
        c.onpointerdown = e => { if (busy) return; a = at(e); try { c.setPointerCapture(e.pointerId); } catch (_) { } }; c.onpointermove = e => { if (!a) return; const p = at(e); r = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.abs(p[0] - a[0]), Math.abs(p[1] - a[1])]; paint(r); }; c.onpointerup = c.onpointercancel = e => { if (a && r && r[2] > 4 && r[3] > 4 && e.type === 'pointerup') { hide.push(r); undo.push(() => { hide.pop(); paint(); }); bU.disabled = false; } a = r = null; paint(); };
        wrap.append(c); return c;
      });
      let busy = false, over = false; const bU = el('button', { type: 'button', className: 'tbtn', textContent: '가린 곳 되돌리기', disabled: true }); bU.onclick = () => { const f = undo.pop(); f && f(); bU.disabled = !undo.length; };
      const off = el('input', { type: 'checkbox', id: 'skOff' }), lb = el('label', {}, off, ' 다시 묻지 않기'); const list = el('button', { type: 'button', className: 'tbtn', textContent: '보낸 그림 보기·지우기' }); list.onclick = () => mine();
      box.append(el('p', { className: 'q', textContent: '이 손그림을 손그림 도면화 개발용으로 보내시겠습니까?' }), el('p', { className: 'skOnly', textContent: USE }), el('p', { textContent: '보내지 않아도 모든 기능을 그대로 쓸 수 있습니다.' }), el('p', { className: 'skWarn', textContent: '⚠ 회사 도면이나 회사명·고객명이 들어간 그림은 보내지 마세요.' }), wrap, el('div', { className: 'skRow' }, el('small', { textContent: '보이고 싶지 않은 곳은 그림 위에서 끌어 검게 가리세요.' }), bU),
        el('ul', {}, el('li', { textContent: '보내는 것: 위 그림, AI 가 읽은 값과 확인·수정한 값, 재질' }), el('li', { textContent: '6개월 뒤 지우며, 그 전에도 직접 지울 수 있습니다. 운영자만 보고 공개하지 않습니다.' }), el('li', {}, '자세한 내용: ', el('a', { href: '/privacy/', target: '_blank', rel: 'noopener', textContent: '개인정보처리방침' }))), el('div', { className: 'skRow' }, lb, list), err);
      const no = el('button', { className: 'tbtn', textContent: '안 보내기' }), yes = el('button', { className: 'tbtn primary', textContent: '동의하고 보내기' }), m = modal('손그림 도면화 개발용으로 보내기', [box], [no, yes]); m.classList.add('skAsk');
      const fin = r => { if (over) return; over = true; obs.disconnect(); if (r === 'no') { EV('SK_NO'); if (off.checked) { try { localStorage.setItem(OFF, '1'); } catch (_) { } log('손그림 보내기를 다시 묻지 않습니다. 다시 켜려면 명령 「손그림」', 'ok'); } } if (m.isConnected) m.remove(); done(r); };
      const obs = new MutationObserver(() => { if (!m.isConnected && !busy) fin('no'); }); obs.observe(m.parentNode, { childList: true }); no.onclick = () => fin('no');
      yes.onclick = async () => {
        busy = true; yes.disabled = no.disabled = bU.disabled = true; yes.textContent = '보내는 중…'; err.textContent = ''; const sb = cloud(), id = crypto.randomUUID(), up = [];
        try {
          for (let i = 0; i < cv.length; i++) { const b = await new Promise(r => cv[i].toBlob(r, 'image/jpeg', 0.85)); if (!b) throw new Error('그림을 바꾸지 못했습니다'); const p = `${u.id}/${id}_${i + 1}.jpg`, r = await sb.storage.from('sketches').upload(p, b, { contentType: 'image/jpeg' }); if (r.error) throw r.error; up.push(p); }
          const r = await sb.from('sketch_samples').insert({ paths: up, ai: clean(s.ai || {}), final: clean(s.final || {}), app_ver: String((window.COWS_CONFIG || {}).appVer || '').slice(0, 60) }); if (r.error) throw r.error;
          busy = false; EV('SK_SENT'); log('손그림을 도면화 개발용으로 보냈습니다. 고맙습니다! 지우려면 명령 「손그림」', 'ok'); if (off.checked) { try { localStorage.setItem(OFF, '1'); } catch (_) { } } fin('sent');
        } catch (e) { if (up.length) { try { await sb.storage.from('sketches').remove(up); } catch (_) { } } EV('SK_FAIL'); busy = false; if (!m.isConnected) { log('손그림을 보내지 못했습니다: ' + (e.message || e), 'err'); return fin('no'); } err.textContent = '보내지 못했습니다: ' + (e.message || e); yes.disabled = no.disabled = false; bU.disabled = !undo.length; yes.textContent = '다시 보내기'; }
      };
    });
  }

  /* 내가 보낸 그림 — 보기·지우기, 다시 묻기 켜기 */
  async function mine() {
    const sb = cloud(), box = el('div', { className: 'skBox' }), L = el('div', { className: 'skList' }, '불러오는 중…'), on = el('input', { type: 'checkbox' }); try { on.checked = localStorage.getItem(OFF) !== '1'; } catch (_) { on.checked = true; }
    on.onchange = () => { try { on.checked ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1'); } catch (_) { } }; const allB = el('button', { type: 'button', className: 'tbtn', textContent: '모인 손그림 보기 (운영자)', hidden: true }); allB.onclick = () => all(); box.append(el('p', { textContent: USE }), L, el('div', { className: 'skRow' }, el('label', {}, on, ' 손그림으로 그린 뒤 보낼지 물어보기'), allB)); modal('내가 보낸 손그림', [box]).classList.add('skMine');
    try {
      const s = sb && (await sb.auth.getSession()).data.session; if (!s) { L.textContent = '로그인하면 볼 수 있습니다.'; return; }
      sb.from('admins').select('user_id').eq('user_id', s.user.id).limit(1).then(a => { allB.hidden = !(a.data && a.data.length); }, () => { });
      const r = await sb.from('sketch_samples').select('id,paths,created_at,expires_at').eq('owner', s.user.id).order('created_at', { ascending: false }).limit(100); if (r.error) throw r.error; L.textContent = r.data.length ? '' : '보낸 그림이 없습니다.';
      const all = r.data.map(q => q.paths[0]), url = {}; if (all.length) { const g = await sb.storage.from('sketches').createSignedUrls(all, 600); for (const x of g.data || []) if (x.signedUrl) url[x.path] = x.signedUrl; }
      for (const q of r.data) {
        const im = el('img', { alt: '보낸 손그림' }); if (url[q.paths[0]]) im.src = url[q.paths[0]]; const del = el('button', { className: 'tbtn', textContent: '지우기' }), day = t => new Date(t).toLocaleDateString('ko-KR'), row = el('div', {}, im, el('span', { textContent: `${day(q.created_at)} 보냄 · ${q.paths.length}장 · ${day(q.expires_at)} 까지 보관` }), del); let sure = false;
        del.onclick = async () => { if (!sure) { sure = true; del.textContent = '정말 지우기'; return; } del.disabled = true; try { const a = await sb.storage.from('sketches').remove(q.paths); if (a.error) throw a.error; const b = await sb.from('sketch_samples').delete().eq('id', q.id); if (b.error) throw b.error; row.remove(); if (!L.children.length) L.textContent = '보낸 그림이 없습니다.'; EV('SK_DEL'); } catch (e) { del.disabled = false; del.textContent = '다시 지우기'; log('지우지 못했습니다: ' + (e.message || e), 'err'); } }; L.append(row);
      }
    } catch (e) { L.textContent = '불러오지 못했습니다: ' + (e.message || e); }
  }
  /* 운영자: 모인 손그림 — AI 가 읽은 값과 사람이 고친 값을 견줌. 누구 것인지는 안 보여 줌 (볼 수 있는지는 서버 규칙이 정함) */
  const flat = o => { const v = o || {}, r = {}, put = (k, x) => { if (x != null && x !== '') r[k] = String(x); }; for (const [k, n] of [['profile', '옆모습'], ['t', '두께'], ['r', '안쪽 R'], ['k', 'K계수'], ['w', '폭·높이'], ['ref', '치수 기준']]) put(n, (v.v || {})[k]); put('재질', v.mat); const row = (n, q) => put(n, ['seg', 'side', 'off', 'from', 'd', 'w', 'wfrom', 'wid', 'len', 'lenfrom', 'dir', 'ang', 'c', 'kind', 'size'].filter(k => q[k] != null && q[k] !== '').map(k => k + ' ' + q[k]).join(' · ')); (v.flaps || []).forEach((q, i) => row('다리 ' + (i + 1), q)); (v.rows || []).forEach((q, i) => row('구멍 ' + (i + 1), q)); return r; };
  async function all() {
    const sb = cloud(), L = el('div', { className: 'skAll' }, '불러오는 중…'), more = el('button', { type: 'button', className: 'tbtn', textContent: '더 보기', hidden: true }); modal('모인 손그림 (운영자)', [el('div', { className: 'skBox' }, L, more)]).classList.add('skAllM'); let from = 0; const N = 10;
    const next = async () => {
      more.disabled = true;
      try {
        const r = await sb.from('sketch_samples').select('id,paths,ai,final,app_ver,created_at,expires_at', { count: 'exact' }).order('created_at', { ascending: false }).range(from, from + N - 1); if (r.error) throw r.error; if (!from) L.textContent = r.data.length ? `모두 ${r.count}건 — 노란 줄은 AI 가 읽은 값과 사람이 확인한 값이 다른 곳` : '모인 그림이 없습니다.';
        const ps = r.data.flatMap(q => q.paths), url = {}; if (ps.length) { const g = await sb.storage.from('sketches').createSignedUrls(ps, 600); for (const x of g.data || []) if (x.signedUrl) url[x.path] = x.signedUrl; }
        for (const q of r.data) {
          const a = flat(q.ai), f = flat(q.final), tb = el('table', {}, el('tr', {}, el('th', { textContent: '칸' }), el('th', { textContent: 'AI 가 읽은 값' }), el('th', { textContent: '확인한 값' }))); let n = 0;
          for (const k of new Set([...Object.keys(a), ...Object.keys(f)])) { const d = (a[k] || '') !== (f[k] || ''); if (d) n++; tb.append(el('tr', { className: d ? 'df' : '' }, el('td', { textContent: k }), el('td', { textContent: a[k] || '—' }), el('td', { textContent: f[k] || '—' }))); }
          L.append(el('div', { className: 'it' }, el('b', { textContent: `${new Date(q.created_at).toLocaleDateString('ko-KR')} · ${q.paths.length}장 · 다른 곳 ${n} · ${q.app_ver || ''} · ${new Date(q.expires_at).toLocaleDateString('ko-KR')} 까지` }), el('div', { className: 'ims' }, ...q.paths.map(x => url[x] ? el('a', { href: url[x], target: '_blank', rel: 'noopener' }, el('img', { src: url[x], alt: '모인 손그림' })) : el('small', { textContent: '그림을 불러오지 못함' }))), tb));
        }
        from += r.data.length; more.hidden = from >= (r.count || 0);
      } catch (e) { L.append(el('p', { className: 'skErr', textContent: '불러오지 못했습니다: ' + (e.message || e) })); } more.disabled = false;
    }; more.onclick = next; await next();
  }
  TOOLS.sketchlist = () => { setTimeout(mine); return null; };
  Object.assign(ALIAS, { SKETCHLIST: 'sketchlist' }); if (typeof CMD_KO === 'object') CMD_KO.sketchlist = '보낸 손그림'; Object.assign(KO_CMD, { 손그림: 'sketchlist', 보낸손그림: 'sketchlist', 손그림보내기: 'sketchlist' });
  window.MUCCASKETCH = { ask, mine, all, clean };
})();
