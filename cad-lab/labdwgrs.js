/* 무카 CAD — DWG 열기 새 변환기 (2026-11-03 테스트 서버 시험 → v1.10.8 본체)
   DWG 열기를 acadrust(MPL-2.0, Rust → WebAssembly)로 먼저 하고, 실패하면 지금 엔진(acad-ts)으로 다시 엶.
   - 공개·시험 DWG 137개: 두 엔진으로 연 화면 결과(도형 수·종류·범위·글자)가 모두 같음. 3·10·15MB 도면 열기 2~3배 빠름(변환만 약 4배), 메모리 약 1/3
   - 처음 한 번 변환기(약 1.5MB 압축 전송)를 받음. 파일은 서버로 올라가지 않음
   - 엔진 고정(시험용): localStorage 'mucca.dwgEngine' = 'ts' 면 acad-ts 만, 'rs' 면 acadrust 만(실패해도 다시 안 함)
   - 저장(DWG로 저장)은 그대로 acad-ts (AutoCAD 2024 에서 AUDIT 0 확인된 경로) */
(function () {
  'use strict';
  const D = window.MuccaDWG; if (!D || D.__rs) return;
  const WORKER = new URL('dwgrs-worker.js?v=4', (document.currentScript && document.currentScript.src) || location.href).href;
  const orig = D.toDxf.bind(D), origCancel = D.cancel.bind(D);
  let cur = null, rsUsed = false;
  const engine = () => { try { return localStorage.getItem('mucca.dwgEngine') || window.__dwgEngine || 'auto'; } catch (_) { return window.__dwgEngine || 'auto'; } };
  /* v1.10.58 (12-20 조미료님 "본서버로 넘겨주고 버그는 고쳐 나가자"): 압축 형식(MDC1)이 기본. 끄기 localStorage 'mucca.dwgFast'='0'
     압축 형식이 실패하면 예전 글자 DXF 방식 → 그래도 안 되면 acad-ts 순서로 다시 엶 */
  let fastFail = false;
  const fast = () => { if (fastFail) return false; try { if (localStorage.getItem('mucca.dwgFast') === '0') return false; } catch (_) {} return window.__dwgFast !== false; };
  /* ---- C. 같은 DWG 다시 열기 즉시 (12-20): 한 번 연 DWG 의 압축 형식을 이 브라우저(IndexedDB)에 보관 → 같은 파일(이름·크기·수정 시각)이면 변환 생략
     2MB 이상 DWG 만 · 최근 4개 · 합계 600MB 까지 · 저장 공간이 모자라면 오래된 것부터 지움 · 파일은 서버로 가지 않음 */
  const CDB = 'muccacad-dwgcache', CST = 'mdc', CVER = 'mdc1-0.6.8';
  const ev = c => { try { window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: c }); } catch (_) {} };
  const ckey = f => [CVER, f.name || '', f.size || 0, f.lastModified || 0].join('|');
  function cdb() { return new Promise((ok, no) => { let rq; try { rq = indexedDB.open(CDB, 1); } catch (e) { return no(e); } rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains(CST)) db.createObjectStore(CST, { keyPath: 'k' }); }; rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error); }); }
  const tx = (db, mode, fn) => new Promise((ok, no) => { const t = db.transaction(CST, mode), st = t.objectStore(CST); let out; try { out = fn(st); } catch (e) { return no(e); } t.oncomplete = () => ok(out && out.result !== undefined ? out.result : out); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });
  async function cacheGet(f) { if (!fast() || !(f && f.size >= 2 * 1048576)) return null; let db; try { db = await cdb(); const r = await tx(db, 'readonly', st => st.get(ckey(f))); if (!r || !(r.mdc instanceof ArrayBuffer)) return null;
      tx(db, 'readwrite', st => st.put(Object.assign(r, { at: Date.now() }))).catch(() => {}); return r; } catch (_) { return null; } finally { try { db && setTimeout(() => db.close(), 1000); } catch (_) {} } }
  async function cachePut(f, r) { if (!(f && f.size >= 2 * 1048576) || !(r && r.mdc instanceof ArrayBuffer)) return; let db; try { db = await cdb();
      const list = await tx(db, 'readonly', st => st.getAll()); const keep = [], LIM = 600 * 1048576; let tot = r.mdc.byteLength;
      for (const x of list.filter(x => x.k !== ckey(f)).sort((a, b) => b.at - a.at)) { if (keep.length < 3 && tot + (x.n || 0) <= LIM) { keep.push(x.k); tot += x.n || 0; } }
      await tx(db, 'readwrite', st => { for (const x of list) if (x.k !== ckey(f) && !keep.includes(x.k)) st.delete(x.k); });
      await tx(db, 'readwrite', st => st.put({ k: ckey(f), mdc: r.mdc, ver: r.ver, count: r.count, n: r.mdc.byteLength, at: Date.now() })); ev('DWG_CACHE_SAVE');
    } catch (e) { ev('DWG_CACHE_FAIL_' + (/quota/i.test(String(e && (e.name || e.message))) ? 'QUOTA' : 'OTHER')); } finally { try { db && db.close(); } catch (_) {} } }
  D.cacheClear = async () => { try { indexedDB.deleteDatabase(CDB); return true; } catch (_) { return false; } };
  /* MDC1 → importDXF 가 쓰는 번호 배열(PC)·값 배열(PV). 글자 DXF 를 줄 단위로 자른 것과 같은 값(숫자는 숫자로, 문자열·핸들은 글자로) */
  D.decodeMdc = function (buf) {
    const H = new Uint32Array(buf, 4, 7), np = H[0], nn = H[1], ns = H[2], nt = H[3], tb = H[4];
    if (new TextDecoder().decode(new Uint8Array(buf, 0, 4)) !== 'MDC1') throw new Error('압축 형식이 아닙니다');
    let off = 32; const nums = new Float64Array(buf, off, nn); off += nn * 8; const srefs = new Uint32Array(buf, off, ns); off += ns * 4;
    const PC = new Int16Array(buf.slice(off, off + np * 2)); off += np * 2; const kinds = new Uint8Array(buf, off, np); off += np; off = (off + 3) & ~3;
    const lens = new Uint32Array(buf, off, nt); off += nt * 4; const bytes = new Uint8Array(buf, off, tb);
    const td = new TextDecoder('utf-8'), tab = new Array(nt); let q = 0;
    for (let i = 0; i < nt; i++) { const L = lens[i]; let s = ''; let ascii = L < 64; if (ascii) for (let k = 0; k < L; k++) if (bytes[q + k] > 127) { ascii = false; break; }
      if (ascii) { for (let k = 0; k < L; k++) s += String.fromCharCode(bytes[q + k]); } else s = td.decode(bytes.subarray(q, q + L));
      tab[i] = s.replace(/\s+$/, ''); q += L; }
    const PV = new Array(np); let ni = 0, si = 0;
    for (let i = 0; i < np; i++) { const k = kinds[i]; if (k === 1) PV[i] = tab[srefs[si++]]; else if (k === 0) PV[i] = nums[ni++]; else PV[i] = nums[ni++].toString(16).toUpperCase(); }
    return { PC, PV, pre: true };
  };
  function runRs(file, onProgress, useFast) {
    return new Promise(async (ok, no) => {
      let buf; try { buf = await (window.muccaFileBuf ? window.muccaFileBuf(file, 'DWGRS') : file.arrayBuffer()); } catch (e) { return no(e); }   /* v1.10.59: 실패가 새어 나오지 않게 */
      let w; try { w = new Worker(WORKER); } catch (e) { return no(new Error('이 브라우저에서는 새 변환기를 쓸 수 없습니다')); }
      const mb = file.size / 1048576, expect = (2 + mb * 0.6) * (useFast ? 0.5 : 1), t0 = performance.now();
      /* acadrust 는 진행 알림이 없어서 경과 시간으로 막대를 채움 (끝나기 전엔 75% 를 넘지 않음) */
      const tick = setInterval(() => { try { onProgress && onProgress({ st: 'dxf', k: Math.min(0.95, (performance.now() - t0) / 1000 / expect), n: 1 }); } catch (_) {} }, 250);
      const end = () => { clearInterval(tick); try { w.terminate(); } catch (_) {} if (cur && cur.w === w) cur = null; };
      const lim = setTimeout(() => { end(); no(new Error('시간이 너무 오래 걸립니다')); }, Math.min(900000, 120000 + mb * 10000));
      cur = { w, stop: () => { clearTimeout(lim); end(); no(Object.assign(new Error('취소했습니다'), { cancel: true })); } };
      w.onmessage = e => {
        const d = e.data || {};
        if (d.progress) { if (d.st === 'load') try { onProgress && onProgress({ st: 'open', k: 0, n: 1 }); } catch (_) {} return; }
        clearTimeout(lim); end(); d.ok ? ok(d) : no(new Error(d.error || '변환 실패'));
      };
      w.onerror = e => { clearTimeout(lim); end(); no(new Error(e.message || '새 변환기를 불러오지 못했습니다')); };
      w.postMessage({ op: useFast ? 'mdc' : 'read', data: buf }, [buf]);
    });
  }
  D.__rs = true;
  D.toDxf = async function (file, onProgress) {
    const eng = engine();
    /* v1.10.48: [그래도 열어 보기] 를 누른 경우 — 기존 변환기(acad-ts)로 바로 */
    if (eng === 'ts' || window.__dwgForceTs) { window.__dwgForceTs = false; try { window.__dwgStage && window.__dwgStage('TS'); } catch (_) {} const r = await orig(file, onProgress); r.engine = 'acad-ts'; D.lastEngine = r.engine; return r; }
    const t0 = performance.now();
    /* C: 같은 파일이면 보관한 압축 형식으로 바로 */
    const hit = await cacheGet(file);
    if (hit) { ev('DWG_CACHE_HIT'); try { onProgress && onProgress({ st: 'send', k: 1, n: 1 }); } catch (_) {} D.lastEngine = 'acadrust'; return { ok: true, mdc: hit.mdc, ver: hit.ver, count: hit.count, engine: 'acadrust', cached: true, ms: Math.round(performance.now() - t0) }; }
    try {
      let r;
      if (fast()) {
        try { r = await runRs(file, onProgress, true); }
        catch (e1) { if (e1 && e1.cancel) throw e1; fastFail = true; const m1 = String(e1 && e1.message || e1 || ''); ev('DWG_MDC_FAIL_' + (/memory|메모리|allocat|RangeError|out of bounds|outside the bounds|Invalid typed array|buffer allocation/i.test(m1) ? 'MEM' : /오래 걸|time/i.test(m1) ? 'TIME' : /압축 형식이 없|load|fetch|불러오지/i.test(m1) ? 'LOAD' : 'OTHER' + (typeof failCode === 'function' ? (c => c && c !== 'OTHER' ? '_' + c : '')(failCode(e1)) : ''))); /* v1.10.59: OTHER 뒤에 원인 이름 */
          /* 압축 형식 변환이 실패하면 예전 방식(글자 DXF)으로 한 번 더 — 이 화면에서는 다시 압축 형식을 쓰지 않음 */
          r = await runRs(file, onProgress, false); }
        if (r && r.mdc) cachePut(file, { mdc: r.mdc.slice(0), ver: r.ver, count: r.count });
      } else r = await runRs(file, onProgress, false);
      rsUsed = true;
      r.engine = 'acadrust'; r.ms = Math.round(performance.now() - t0); D.lastEngine = r.engine;
      window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'DWG_RS_OK' });
      return r;
    } catch (e) {
      if (e && e.cancel) throw e;
      window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'DWG_RS_FAIL' });
      /* v1.10.48 (12-16 요청): 실패 원인 종류 + 크기 (파일 이름·내용은 안 보냄) */
      const mb = (file && file.size || 0) / 1048576, MB = mb < 1 ? 'M1' : mb < 3 ? 'M3' : mb < 5 ? 'M5' : mb < 10 ? 'M10' : mb < 15 ? 'M15' : mb < 20 ? 'M20' : mb < 30 ? 'M30' : mb < 50 ? 'M50' : 'M99';
      const msg = String(e && e.message || e || '');
      const why = /memory|메모리|allocat|RangeError|out of bounds|outside the bounds|Invalid typed array|buffer allocation|OOM/i.test(msg) ? 'MEM' : /오래 걸|timeout|time/i.test(msg) ? 'TIME' : /불러오지 못|load|fetch|import/i.test(msg) ? 'LOAD' : /pars|invalid|unsupport|corrupt|변환 실패|unexpected/i.test(msg) ? 'PARSE' : 'OTHER';
      window.__muccaEvt && window.__muccaEvt('unknown_cmd', { cmd: 'DWG_RS_WHY_' + why + '_' + MB });
      if (eng === 'rs') throw e;
      /* 50MB 넘는 파일은 기존 변환기(메모리 약 3배)로 다시 열면 탭이 멈출 수 있어 — 바로 넘기지 않고 묻기 */
      if (mb >= 50) throw Object.assign(new Error('큰 도면이라 새 변환기로 열지 못했습니다'), { bigStop: true, mb });
      try { window.__dwgStage && window.__dwgStage('TS'); } catch (_) {}
      try { (window.log || console.log)(`새 변환기(acadrust)로 못 열어서 기존 변환기로 다시 엽니다 (${String(e && e.message || e).slice(0, 80)})`, ''); } catch (_) {}
      const r = await orig(file, onProgress); r.engine = 'acad-ts'; r.fallback = String(e && e.message || e); D.lastEngine = r.engine; return r;
    }
  };
  D.cancel = function () { if (cur) cur.stop(); else origCancel(); };
  D.rsLicense = 'acadrust 0.6.8 (MPL-2.0) · https://github.com/hakanaktt/acadrust';
  D.fastOn = fast;
  D.fastOff = () => { fastFail = true; };
})();
