/* 무카 CAD — 자동저장 (2026-12-10, 조미료님: "자동저장 / 간격 5분 / 상태 줄에 작은 글씨 / 어디에 자동 저장됐는지 사용자가 알 수 있게")
   - 도면이 바뀌면 5분마다 이 브라우저 안(IndexedDB 'muccacad-autosave')에 저장. 최근 작업 3개(창·탭 단위)만 남김.
   - [선택] 내 PC 폴더도: 크롬·엣지에서 폴더를 고르면 그 폴더 안 「<도면 이름>_자동저장.json」을 같이 덮어씀(같은 이름 1개).
   - 상태 줄 오른쪽 작은 글씨 "자동저장 01:35 · 이 브라우저" → 누르면 저장 위치·최근 목록·복구 창.
   - 다음에 빈 도면으로 열면 "저장하지 않은 도면이 있습니다 [복구]" 줄. 탭을 닫을 때 아직 자동저장 안 된 변경이 있으면 한 번 더 저장 + 브라우저 경고.
   - 명령: 자동저장 · 복구 · AUTOSAVE
   - 기록(events unknown_cmd): AUTOSAVE_OFFER · AUTOSAVE_RESTORE · AUTOSAVE_PANEL · AUTOSAVE_FOLDER_ON · AUTOSAVE_SKIP_BIG_STR(문자열로 못 바꿀 만큼 큼)·AUTOSAVE_SKIP_BIG_M<MB>(200MB 넘음) · AUTOSAVE_FAIL_<원인>(v1.10.59 부터 DOMException 이름·메서드: QUOTA·INVSTATE_TRANSAC·CLONE_PUT …) · AUTOSAVE_REOPEN(닫힌 연결 새로 열어 다시) · AUTOSAVE_FAIL_NOTICE(두 번 이어 실패 → 안내)
   - 12-14 조미료님 "시작할 때 뜨는 축(예제 샤프트) 없애고, 처음 시작할 때 마지막 저장 도면이 뜨게 · 자동저장되고 꺼졌을 때도": 빈 화면으로 시작 → 이 브라우저의 가장 최근 도면(자동저장·파일 저장·클라우드 저장 때 남긴 것)을 바로 열고 윗줄 안내 [새 도면] — 기록 AUTOSAVE_AUTOOPEN · AUTOSAVE_AUTOOPEN_NEW
   - 12-11: 너무 큰 도면은 한 번 눈에 띄는 안내 줄 + 같은 도면은 다시 시도하지 않음(1분마다 큰 변환 막기), 복구 줄 [닫기] 한 작업은 다시 안 띄움 */
(() => {
  if (window.claude || window.MUCCA_AUTOSAVE) return;
  if (typeof doc === 'undefined' || typeof normDoc !== 'function') return;
  /* v1.10.53: 간격은 옵션(OP) › 열기 및 저장 › 자동 저장 간격 (SAVETIME, 1~120분, 기본 5) */
  const MIN = () => { try { const v = +localStorage.getItem('muccacad.autosaveMin'); return v >= 1 && v <= 120 ? Math.round(v) : 5; } catch (_) { return 5; } };
  const KEEP = 3, MAXLEN = 200e6;
  const SID = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const CAN_DIR = typeof window.showDirectoryPicker === 'function';
  const evt = cmd => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: String(cmd).slice(0, 40) }); } catch (_) { } };
  const once = new Set(), evt1 = c => { if (!once.has(c)) { once.add(c); evt(c); } };
  const code = e => { try { return typeof failCode === 'function' ? failCode(e) : 'OTHER'; } catch (_) { return 'OTHER'; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stem = () => String(window.__muccaStem || '').replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 60);
  const p2 = n => String(n).padStart(2, '0');
  const fmtT = t => { const d = new Date(t), n = new Date(), hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
    return d.toDateString() === n.toDateString() ? hm : `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${hm}`; };
  const fmtB = n => n > 1e6 ? (n / 1e6).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1e3)) + 'KB';

  /* ---------- IndexedDB: meta(목록용 작은 정보) · data(도면 JSON) · cfg(폴더) ---------- */
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('muccacad-autosave', 1);
    r.onupgradeneeded = () => { const d = r.result; for (const s of ['meta', 'data', 'cfg']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
    /* v1.10.59: 브라우저가 연결을 닫으면(저장 공간 정리·다른 탭 업그레이드) 다음 저장 때 새로 엶 — 'connection is closing' 으로 계속 실패하던 것 */
    r.onsuccess = () => { const d = r.result; try { d.onclose = () => { dbp = null; }; d.onversionchange = () => { try { d.close(); } catch (_) { } dbp = null; }; } catch (_) { } res(d); };
    r.onerror = () => { dbp = null; rej(r.error); }; r.onblocked = () => { dbp = null; rej(new Error('blocked')); }; }));
  const tx = async (stores, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(stores, mode); let out; Promise.resolve(fn(t)).then(v => out = v);
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort')); }); };
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const allMeta = async () => { try { return (await tx(['meta'], 'readonly', t => req(t.objectStore('meta').getAll()))).sort((a, b) => b.t - a.t); } catch (_) { return []; } };
  const getData = sid => tx(['data'], 'readonly', t => req(t.objectStore('data').get(sid)));
  const cfgGet = async k => { try { return await tx(['cfg'], 'readonly', t => req(t.objectStore('cfg').get(k))); } catch (_) { return null; } };
  const cfgSet = (k, v) => tx(['cfg'], 'readwrite', t => { v == null ? t.objectStore('cfg').delete(k) : t.objectStore('cfg').put(v, k); }).catch(() => { });

  /* ---------- 상태 ---------- */
  let savedVer = -1, savedDoc = null, lastT = 0, lastMeta = null, busy = false, dirH = null, dirOK = false, fileSavedVer = -1;
  const ver = () => (typeof geomVer === 'number' ? geomVer : 0);
  /* 첫 화면 예제 도면(손대지 않은 상태, SAMPLE_GV)은 저장하지 않음 */
  const isSample = () => { try { return typeof SAMPLE_GV === 'number' && SAMPLE_GV >= 0 && ver() === SAMPLE_GV; } catch (_) { return false; } };
  const has = () => !!(doc && doc.entities && doc.entities.length > 0) && !isSample();
  const pending = () => has() && (ver() !== savedVer || doc !== savedDoc) && !(ver() === fileSavedVer && doc === savedDoc);

  async function checkDir(ask) {
    dirOK = false; if (!dirH) return false;
    try { const o = { mode: 'readwrite' }; if (await dirH.queryPermission(o) === 'granted') dirOK = true; else if (ask) dirOK = await dirH.requestPermission(o) === 'granted'; } catch (_) { }
    return dirOK;
  }
  const dname = () => (dirH && dirH.name) || '고른 폴더';
  const fileName = () => (stem() || '새 도면') + '_자동저장.json';

  /* 너무 큰 도면: 원인별 기록 + 도면마다 한 번 눈에 띄는 안내 */
  let bigDoc = null, bigN = 0;
  function tooBig(d, why, mb) {
    bigDoc = d; bigN = d.entities.length; evt1('AUTOSAVE_SKIP_BIG_' + why);
    status('안 됨 · 도면이 너무 큼');
    const msg = `이 도면은 너무 커서${mb ? ` (약 ${mb}MB)` : ''} 자동저장되지 않습니다. [저장 ▾]로 파일(DWG·DXF·JSON) 저장을 자주 해 주세요.`;
    try { log(msg, 'err'); } catch (_) { }
    const v = document.getElementById('view'); if (!v || document.getElementById('asBig')) return;
    const b = document.createElement('div'); b.id = 'asBig'; b.setAttribute('role', 'alert');
    b.innerHTML = `<span><b>자동저장 안 됨</b> <span class="d">· ${esc(msg)}</span></span>`;
    const x = document.createElement('button'); x.className = 'tbtn'; x.textContent = '확인'; x.onclick = () => b.remove(); b.append(x);
    v.appendChild(b);
  }
  /* v1.10.59: 이 브라우저 저장이 두 번 이어 실패하면 한 번 눈에 띄게 알림 (저장 상태 '실패'만 보이던 것) */
  let failN = 0, failShown = false;
  function failed(e) {
    const c = code(e); evt1('AUTOSAVE_FAIL_' + c); status('실패'); failN++;
    if (failN < 2 || failShown) return; failShown = true; evt1('AUTOSAVE_FAIL_NOTICE');
    const why = /QUOTA/.test(c) ? '이 브라우저의 저장 공간이 부족합니다' : '이 브라우저 저장 공간에 쓰지 못했습니다';
    const msg = `자동저장이 되지 않고 있습니다 — ${why}. [저장 ▾]로 파일(DWG·DXF·JSON) 저장을 해 두세요.`;
    try { log(msg, 'err'); } catch (_) { }
    const v = document.getElementById('view'); if (!v || document.getElementById('asBig')) return;
    const b = document.createElement('div'); b.id = 'asBig'; b.setAttribute('role', 'alert');
    b.innerHTML = `<span><b>자동저장 실패</b> <span class="d">· ${esc(msg)}</span></span>`;
    const x = document.createElement('button'); x.className = 'tbtn'; x.textContent = '확인'; x.onclick = () => b.remove(); b.append(x);
    v.appendChild(b);
  }
  const closing = e => /InvalidStateError|TransactionInactiveError/.test(String(e && e.name)) || /closing|closed/i.test(String(e && e.message));
  async function save(why) {
    if (busy || !has()) return false;
    busy = true; const v = ver(), d = doc;
    try {
      if (bigDoc === doc && doc.entities.length >= bigN * 0.8) return false; /* 이미 너무 커서 건너뛴 도면 — 크게 줄기 전엔 다시 안 함 */
      let json; try { json = JSON.stringify(doc); } catch (e) { tooBig(d, 'STR', 0); return false; }
      if (json.length > MAXLEN) { const mb = Math.round(json.length / 1e6); json = null; tooBig(d, 'M' + mb, mb); return false; }
      const meta = { sid: SID, t: Date.now(), name: stem(), n: doc.entities.length, size: json.length, saved: false, folder: null };
      if (dirH && (dirOK || await checkDir(false))) {
        try { const fh = await dirH.getFileHandle(fileName(), { create: true }); const w = await fh.createWritable(); await w.write(new Blob([json], { type: 'application/json' })); await w.close(); meta.folder = dname() + ' / ' + fh.name; }
        catch (e) { dirOK = false; evt1('AUTOSAVE_FOLDER_FAIL_' + code(e)); }
      }
      const put = () => tx(['meta', 'data'], 'readwrite', t => { t.objectStore('meta').put(meta, SID); t.objectStore('data').put(json, SID); });
      try { await put(); } catch (e) { if (!closing(e)) throw e; dbp = null; evt1('AUTOSAVE_REOPEN'); await put(); } /* 연결이 닫혀 있었으면 한 번 새로 열어 다시 */
      json = null; failN = 0;
      const list = await allMeta(), old = list.slice(KEEP).map(m => m.sid);
      if (old.length) await tx(['meta', 'data'], 'readwrite', t => { for (const s of old) { t.objectStore('meta').delete(s); t.objectStore('data').delete(s); } });
      savedVer = v; savedDoc = d; lastT = meta.t; lastMeta = meta; status();
      return true;
    } catch (e) { failed(e); return false; }
    finally { busy = false; }
  }
  /* 1분마다 확인: 바뀐 것이 있고 마지막 저장 뒤 5분이 지났으면 저장 */
  let firstDirtyAt = 0;
  setInterval(() => { if (!pending()) { firstDirtyAt = 0; return; } if (!firstDirtyAt) firstDirtyAt = Date.now();
    if (Date.now() - firstDirtyAt >= MIN() * 60e3 - 5e3) save('timer'); }, 60e3); /* 처음 바뀐 뒤 5분 → 저장 → 다음 변경부터 다시 5분 */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending() && Date.now() - lastT > 60e3) save('hidden'); });
  addEventListener('pagehide', () => { if (pending()) save('close'); });
  addEventListener('beforeunload', e => { if (!pending()) return; save('close'); e.preventDefault(); e.returnValue = ''; });

  /* 12-14: 클라우드 저장 때도 지금 도면을 남겨 두기 (다음에 열 때 마지막 도면으로) */
  async function markSaved() { const v = ver(), d = doc;
    if (lastMeta && savedVer === v && savedDoc === d) { lastMeta.saved = true; tx(['meta'], 'readwrite', t => t.objectStore('meta').put(lastMeta, SID)).catch(() => { }); fileSavedVer = v; return; }
    if (await save('cloud') && lastMeta) { lastMeta.saved = true; fileSavedVer = v; tx(['meta'], 'readwrite', t => t.objectStore('meta').put(lastMeta, SID)).catch(() => { }); } }
  /* 파일 저장(저장·DXF·DWG)을 하면 '저장됨' 표시 — 다음에 열 때 복구 줄을 띄우지 않음 */
  try {
    if (typeof dl !== 'undefined' && dl && typeof dl.save === 'function') {
      const o = dl.save.bind(dl);
      dl.save = async function (a) { const v = ver(), d = doc, r = await o(a);
        try { if (a && /\.(json|dxf|dwg)$/i.test(a.filename || '') && r !== null && d === doc && v === ver()) { fileSavedVer = v;
          if (lastMeta && savedVer === v && savedDoc === d) { lastMeta.saved = true; tx(['meta'], 'readwrite', t => t.objectStore('meta').put(lastMeta, SID)).catch(() => { }); } else save('file').then(ok => { if (ok && lastMeta) { lastMeta.saved = true; tx(['meta'], 'readwrite', t => t.objectStore('meta').put(lastMeta, SID)).catch(() => { }); } }); } } catch (_) { }
        return r; };
    }
  } catch (_) { }

  /* ---------- 상태 줄 작은 글씨 ---------- */
  const css = document.createElement('style');
  css.textContent = `#asSt{margin-left:auto;padding:0 6px;font-size:10.5px;color:var(--ink-dim);background:none;border:0;cursor:pointer;white-space:nowrap;font-family:inherit}
#asSt:hover{color:var(--ink,#ddd);text-decoration:underline}
#asSt.bad{color:#ff9f0a}
#asBar{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:6;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:calc(100% - 24px);background:var(--panel,#1e2329);color:var(--ink,#eee);border:1px solid #0a84ff;border-radius:10px;padding:8px 10px 8px 14px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.45)}
#asBar b{font-weight:600}#asBar .d{opacity:.75}
#asBig{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:6;display:flex;gap:8px;align-items:center;max-width:calc(100% - 24px);background:var(--panel,#1e2329);color:var(--ink,#eee);border:1px solid #ff9f0a;border-radius:10px;padding:8px 10px 8px 14px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.45)}#asBig b{color:#ff9f0a}#asBig .d{opacity:.85}#asBig .tbtn,#asBar .tbtn{white-space:nowrap;flex:none}
.asBox{font-size:13px;line-height:1.6;max-width:560px}.asBox h4{margin:12px 0 4px;font-size:13px}.asBox .loc{border:1px solid var(--rule,#333);border-radius:8px;padding:8px 10px;margin:4px 0}
.asBox .loc code{font-size:12px}.asBox .dim{opacity:.7;font-size:12px}.asBox table{width:100%;border-collapse:collapse;font-size:12px}.asBox td{padding:4px 4px;border-top:1px solid var(--rule,#333)}
.asBox .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}`;
  document.head.appendChild(css);
  const st = document.createElement('button'); st.id = 'asSt'; st.type = 'button';
  const bar0 = document.querySelector('.status'); if (bar0) { const g = document.getElementById('tOpt'); if (g && g.parentNode === bar0) bar0.insertBefore(st, g); else bar0.appendChild(st); }
  st.onclick = () => openPanel();
  function where() { return dirH ? (dirOK ? `이 브라우저 + 폴더 '${dname()}'` : `이 브라우저 (폴더 '${dname()}' 권한 필요)`) : '이 브라우저'; }
  function status(msg) {
    st.classList.toggle('bad', !!msg || (dirH && !dirOK));
    st.textContent = msg ? `자동저장 ${msg}` : lastT ? `자동저장 ${fmtT(lastT)} · ${where()}` : `자동저장 ${MIN()}분마다 · ${where()}`;
    st.title = `자동저장: 도면이 바뀌면 ${MIN()}분마다 저장합니다.\n저장 위치: ${lastMeta && lastMeta.folder ? '이 브라우저 안 + 내 PC 폴더 ' + lastMeta.folder : dirH ? '이 브라우저 안 + 내 PC 폴더 \'' + dname() + '\' / ' + fileName() : '이 브라우저 안 (cowsdelete.com 사이트 데이터)'}\n누르면 저장 위치·복구 목록을 봅니다.`;
  }

  /* ---------- 복구 ---------- */
  async function restore(m, auto) {
    try {
      const json = await getData(m.sid); if (!json) { if (!auto) log('자동저장 데이터를 찾지 못했습니다', 'err'); return false; }
      if (!auto && has() && !confirm(`지금 화면의 도면을 자동저장 도면(${fmtT(m.t)} · 객체 ${m.n}개)으로 바꿉니다.\nCtrl+Z 로 되돌릴 수 있습니다. 바꿀까요?`)) return false;
      pushUndo(true); doc = normDoc(JSON.parse(json)); sel.clear(); changed(); zoomExtents();
      if (m.name) { window.__muccaStem = m.name; }
      savedVer = ver(); savedDoc = doc; dirty = true;
      if (auto) { try { SAMPLE_GV = ver(); } catch (_) { } /* 손대지 않은 채 DXF·DWG 를 열면 섞이지 않게 비우고 엶(첫 화면 예제와 같은 처리) */
        log(`마지막 도면을 열었습니다 — ${m.name ? '「' + m.name + '」 · ' : ''}${fmtT(m.t)} 저장 · 객체 ${m.n}개 (이 브라우저에 남은 마지막 작업)`, 'ok'); evt('AUTOSAVE_AUTOOPEN'); return true; }
      log(`자동저장 도면을 복구했습니다 — ${fmtT(m.t)}${m.name ? ' · 「' + m.name + '」' : ''} · 객체 ${m.n}개. 파일로도 저장해 두세요 ([저장 ▾]).`, 'ok');
      evt('AUTOSAVE_RESTORE'); return true;
    } catch (e) { log('자동저장 복구 실패: ' + (e && e.message || e), 'err'); evt1('AUTOSAVE_FAIL_' + code(e)); return false; }
  }
  async function download(m) {
    try { const json = await getData(m.sid); if (!json) return;
      const fn = (m.name || '새 도면') + '_자동저장_' + fmtT(m.t).replace(/[: ]/g, '') + '.json';
      if (typeof dl !== 'undefined' && dl && dl.save) await dl.save({ filename: fn, data: json });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = fn; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); }
      evt('AUTOSAVE_DL');
    } catch (e) { if (!(e && e.code === 'declined')) log('파일로 받기 실패: ' + (e && e.message || e), 'err'); }
  }

  /* 12-14: 시작할 때 이 브라우저의 마지막 도면을 바로 엶 (예전: '저장하지 않은 도면이 있습니다 [복구]' 줄) */
  async function offer() {
    if (document.getElementById('asBar') || has()) return; /* 빈 화면일 때만 */
    try { const q = new URLSearchParams(location.search); if (q.get('import') || q.get('ai') || q.get('new') === '1') return; } catch (_) { } /* 커뮤니티 가져오기·AI 시작·새 도면 주소는 그대로 */
    const list = (await allMeta()).filter(m => m.sid !== SID && m.n > 0 && Date.now() - m.t < 180 * 864e5);
    if (!list.length || has()) return;
    const m = list[0], v = document.getElementById('view'); if (!v) return;
    if (!(await restore(m, true))) return;
    const b = document.createElement('div'); b.id = 'asBar'; b.setAttribute('role', 'status');
    b.innerHTML = `<span><b>마지막 도면을 열었습니다</b> <span class="d">· ${m.name ? '「' + esc(m.name) + '」 · ' : ''}${esc(fmtT(m.t))} 저장 · 객체 ${m.n}개</span></span>`;
    const mk = (t, cls, fn) => { const x = document.createElement('button'); x.className = 'tbtn ' + (cls || ''); x.textContent = t; x.onclick = fn; return x; };
    b.append(mk('새 도면', '', () => { b.remove(); evt1('AUTOSAVE_AUTOOPEN_NEW'); try { pushUndo(); doc.entities.length = 0; sel.clear(); window.__muccaStem = ''; changed(); savedVer = ver(); savedDoc = doc; dirty = true; log('새 도면으로 시작합니다 (Ctrl+Z 로 마지막 도면 되돌리기)', 'ok'); } catch (_) { } }),
      mk('목록·위치', '', () => { b.remove(); openPanel(); }), mk('닫기', 'primary', () => b.remove()));
    v.appendChild(b);
    setTimeout(() => { if (b.isConnected) b.remove(); }, 15000);
  }

  /* ---------- 자동저장 창: 저장 위치 · 최근 목록 ---------- */
  async function openPanel() {
    evt1('AUTOSAVE_PANEL');
    const old = document.querySelector('.modal.asM'); if (old) old.remove();
    await checkDir(false);
    const list = await allMeta();
    const box = document.createElement('div'); box.className = 'asBox';
    const brw = /Edg\//.test(navigator.userAgent) ? '엣지' : /Chrome\//.test(navigator.userAgent) ? '크롬' : /Firefox\//.test(navigator.userAgent) ? '파이어폭스' : /Safari\//.test(navigator.userAgent) ? '사파리' : '브라우저';
    box.innerHTML = `<div>도면이 바뀌면 <b>${MIN()}분마다</b> 자동으로 저장합니다. 마지막 자동저장: <b>${lastT ? esc(fmtT(lastT)) : '아직 없음'}</b>${pending() ? ' <span class="dim">(그 뒤 바뀐 내용 있음 — ${MIN()}분 안에 저장)</span>' : ''}</div>
<h4>어디에 저장되나요</h4>
<div class="loc">① <b>이 브라우저 안</b> — ${esc(brw)}의 cowsdelete.com 사이트 데이터 (IndexedDB <code>muccacad-autosave</code>)<br><span class="dim">이 PC·이 ${esc(brw)}에서만 복구됩니다. 시크릿 창이거나, 인터넷 사용 기록의 '쿠키 및 사이트 데이터'를 지우면 함께 지워집니다. 최근 작업 ${KEEP}개까지 남습니다.</span></div>
<div class="loc" id="asDir"></div>
<h4>최근 자동저장</h4>`;
    const dirBox = box.querySelector('#asDir');
    const btn = (t, cls, fn) => { const x = document.createElement('button'); x.className = 'tbtn ' + (cls || ''); x.textContent = t; x.onclick = fn; return x; };
    const drawDir = () => {
      dirBox.textContent = '';
      if (!CAN_DIR) { dirBox.innerHTML = `② <b>내 PC 폴더</b> — <span class="dim">이 브라우저는 폴더 저장을 지원하지 않습니다 (크롬·엣지에서 됩니다). 대신 아래 [파일로 받기]로 내려받을 수 있습니다.</span>`; return; }
      if (!dirH) { dirBox.innerHTML = `② <b>내 PC 폴더</b> (선택) — 지금은 꺼져 있습니다.<br><span class="dim">폴더를 고르면 그 폴더 안 「도면이름_자동저장.json」 파일 하나를 ${MIN()}분마다 덮어써서 같이 저장합니다. 이 파일은 무카 CAD [열기]로 열 수 있습니다.</span>`;
        const r = document.createElement('div'); r.className = 'row'; r.append(btn('폴더 고르기', 'primary', pickDir)); dirBox.append(r); return; }
      dirBox.innerHTML = `② <b>내 PC 폴더 '${esc(dname())}'</b> 안 <code>${esc(fileName())}</code> ${dirOK ? '<span style="color:#30d158">● 저장 중</span>' : '<span style="color:#ff9f0a">● 권한 필요</span>'}<br><span class="dim">브라우저 보안 때문에 폴더 이름만 보이고 전체 경로(C:\\…)는 보이지 않습니다. 새로고침하면 브라우저가 권한을 다시 물을 수 있어 [권한 허용]을 한 번 눌러 주세요.</span>`;
      const r = document.createElement('div'); r.className = 'row';
      if (!dirOK) r.append(btn('권한 허용', 'primary', async () => { await checkDir(true); status(); drawDir(); if (dirOK && pending()) save('perm'); }));
      r.append(btn('폴더 바꾸기', '', pickDir), btn('폴더 저장 끄기', '', async () => { dirH = null; dirOK = false; await cfgSet('dir', null); status(); drawDir(); }));
      dirBox.append(r);
    };
    async function pickDir() {
      try { const h = await window.showDirectoryPicker({ id: 'muccacad-autosave', mode: 'readwrite' }); dirH = h; await cfgSet('dir', h); await checkDir(true); evt('AUTOSAVE_FOLDER_ON'); status(); drawDir(); if (dirOK && has()) { await save('folder'); drawList(); } }
      catch (e) { if (!(e && e.name === 'AbortError')) log('폴더를 고르지 못했습니다: ' + (e && e.message || e), 'err'); }
    }
    drawDir();
    const tbl = document.createElement('div'); box.append(tbl);
    const drawList = async () => {
      const L = await allMeta(); tbl.textContent = '';
      if (!L.length) { tbl.innerHTML = `<div class="dim">아직 자동저장된 도면이 없습니다. 도형을 그리면 ${MIN()}분 안에 저장됩니다.</div>`; return; }
      const t = document.createElement('table');
      for (const m of L) { const tr = document.createElement('tr');
        tr.innerHTML = `<td>${esc(fmtT(m.t))}${m.sid === SID ? ' <span class="dim">(지금 창)</span>' : ''}</td><td>${m.name ? '「' + esc(m.name) + '」' : '<span class="dim">이름 없음</span>'}</td><td>객체 ${m.n}개 · ${fmtB(m.size)}${m.saved ? ' <span class="dim">· 파일로 저장함</span>' : ''}${m.folder ? '<br><span class="dim">+ 폴더 ' + esc(m.folder) + '</span>' : ''}</td>`;
        const td = document.createElement('td'); td.style.whiteSpace = 'nowrap';
        if (m.sid !== SID) td.append(btn('복구', 'primary', async () => { if (await restore(m)) M.remove(); }), ' ');
        td.append(btn('파일로 받기', '', () => download(m))); tr.append(td); t.append(tr); }
      tbl.append(t);
    };
    await drawList();
    const now = btn('지금 자동저장', '', async () => { if (!has()) { log('저장할 도형이 없습니다', 'err'); return; } await save('manual'); M.remove(); openPanel(); });
    const M = modal('자동저장 — 저장 위치·복구', [box], [now]); M.classList.add('asM');
    const sh = M.querySelector('.sheet'); if (sh) sh.style.width = 'min(640px,100%)';
    const bd = M.querySelector('.body'); if (bd) { bd.style.maxHeight = 'min(64vh,560px)'; bd.style.overflow = 'auto'; }
  }

  /* ---------- 명령 ---------- */
  try {
    TOOLS.autosave = () => { openPanel(); return null; };
    if (typeof CMD_KO === 'object') CMD_KO.autosave = '자동저장';
    if (typeof KO_CMD === 'object') for (const k of ['자동저장', '자동저장위치', '자동저장목록', '복구', '도면복구', '자동복구', '자동저장복구']) KO_CMD[k] = 'autosave';
    if (typeof ALIAS === 'object') Object.assign(ALIAS, { AUTOSAVE: 'autosave', SAVETIME: 'autosave', RECOVER: 'autosave', DRAWINGRECOVERY: 'autosave' });
  } catch (_) { }

  /* ---------- 시작 ---------- */
  cfgGet('dir').then(async h => { if (h && CAN_DIR) { dirH = h; await checkDir(false); } status(); });
  status();
  /* 로그인 화면(.cl-gate)이 닫히고 빈 도면이면 복구 줄 */
  let tries = 0; const wait = setInterval(() => { tries++; if (tries > 600) return clearInterval(wait);
    if (document.querySelector('.cl-gate') || !document.getElementById('view')) return; clearInterval(wait);
    setTimeout(() => offer().catch(() => { }), 600); }, 500);
  window.MUCCA_AUTOSAVE = { save: () => save('api'), markSaved, open: openPanel, refresh: () => { try { status(); } catch (_) { } }, list: allMeta, pending, sid: SID, _offer: offer };
})();
