// 12-22 요청서 확인 시험 — 실패 원인 이름·자동저장 다시 열기/안내·DWG 넣기 단계·멈춤 안내 (node scripts/qa/req1222.mjs [base])
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const BASE = process.argv[2] || 'http://localhost:8765/cad/';
const DWG = '/home/claude/out/dwgperf/test_44000.dwg';
const b = await chromium.launch(); let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
async function page(init) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|jsdelivr/, r => r.abort());
  await ctx.addInitScript(init || (() => { }));
  await ctx.addInitScript(() => { try { sessionStorage.setItem('muccacad.news.seen', '1'); } catch (_) { } window.__ev = [];
    let f, inC = false; const w = (k, p) => { if (inC) return f && f(k, p); inC = true; window.__ev.push(p && p.cmd); try { return f && f(k, p); } catch (_) { } finally { inC = false; } };
    Object.defineProperty(window, '__muccaEvt', { configurable: true, get() { return w; }, set(v) { f = v; } }); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(BASE + '?dev=1&new=1'); await pg.waitForTimeout(4000);
  await pg.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove()));
  return { pg, ctx, errs };
}
{ // 1. failCode
  const { pg, ctx, errs } = await page();
  const r = await pg.evaluate(() => { const D = (m, n) => new DOMException(m, n);
    return [failCode(D("Failed to execute 'put' on 'IDBObjectStore': An object could not be cloned.", 'DataCloneError')), failCode(D("Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing.", 'InvalidStateError')),
      failCode(D('The quota has been exceeded.', 'QuotaExceededError')), failCode(new TypeError("Cannot read properties of undefined (reading 'info')")), failCode(new TypeError("Failed to execute 'getFile' on 'FileSystemFileHandle': x")), failCode('x y'), failCode(null)]; });
  ok('원인 이름: CLONE_PUT·INVSTATE_TRANSAC·QUOTA·INFO·GETFILE_FILEH·X_Y·OTHER', r.join() === 'CLONE_PUT,INVSTATE_TRANSAC,QUOTA,INFO,GETFILE_FILEH,X_Y,OTHER', r.join());
  // 2. 자동저장: 연결이 닫혀 있으면 한 번 새로 열어 저장
  const a = await pg.evaluate(async () => { runBatch([{ cmd: 'line', from: [0, 0], to: [10, 0] }]);
    const P = IDBDatabase.prototype, o = P.transaction; let n = 0;
    P.transaction = function () { if (n++ === 0) throw new DOMException("Failed to execute 'transaction' on 'IDBDatabase': The database connection is closing.", 'InvalidStateError'); return o.apply(this, arguments); };
    const r = await MUCCA_AUTOSAVE.save(); P.transaction = o; return { r, ev: __ev.filter(x => /AUTOSAVE/.test(x)) }; });
  ok('닫힌 연결 → AUTOSAVE_REOPEN 뒤 저장 성공', a.r === true && a.ev.includes('AUTOSAVE_REOPEN') && !a.ev.some(x => /FAIL/.test(x)), JSON.stringify(a));
  // 3. 두 번 이어 실패 → 안내
  const q = await pg.evaluate(async () => { runBatch([{ cmd: 'line', from: [0, 5], to: [10, 5] }]);
    const P = IDBDatabase.prototype, o = P.transaction; P.transaction = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); };
    const r1 = await MUCCA_AUTOSAVE.save(); const b1 = !!document.getElementById('asBig'); runBatch([{ cmd: 'line', from: [0, 9], to: [10, 9] }]); const r2 = await MUCCA_AUTOSAVE.save(); P.transaction = o;
    const el = document.getElementById('asBig'); return { r1, r2, b1, txt: el && el.textContent, ev: __ev.filter(x => /AUTOSAVE_FAIL/.test(x)) }; });
  ok('1번 실패는 안내 없음, 2번 이어 실패하면 안내 + 저장 공간 부족', q.r1 === false && q.r2 === false && !q.b1 && /저장 공간이 부족/.test(q.txt || ''), (q.txt || '').slice(0, 60));
  ok('기록 AUTOSAVE_FAIL_QUOTA · AUTOSAVE_FAIL_NOTICE', q.ev.includes('AUTOSAVE_FAIL_QUOTA') && q.ev.includes('AUTOSAVE_FAIL_NOTICE'), q.ev.join(','));
  ok('페이지 오류 0 (1)', errs.length === 0, errs.join(' / '));
  await ctx.close();
}
{ // 4. 큰 DWG 열기: 단계 기록·안내·시간 구간
  const { pg, ctx, errs } = await page(() => { window.__stg = []; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'muccacad.dwgOpening') window.__stg.push(JSON.parse(v).st); return o.apply(this, arguments); }; });
  await pg.setInputFiles('#fileIn', DWG);
  await pg.waitForFunction(() => /도형 [\d,]+개 가져옴/.test(histEl.textContent), null, { timeout: 300000 });
  const r = await pg.evaluate(() => ({ stg: window.__stg, ev: __ev.filter(x => /^DWG_/.test(x)), hint: /창을 닫지 마세요/.test(histEl.textContent), left: localStorage.getItem('muccacad.dwgOpening') }));
  ok('단계 RS → IMPORT → PARSE → ADD → DRAW', r.stg.join('>') === 'RS>IMPORT>PARSE>ADD>DRAW', r.stg.join('>'));
  ok('10MB 넘는 DWG: 기다리라는 안내 줄', r.hint);
  ok('끝나면 단계 지움 + DWG_IMPSEC_S·DWG_OK 기록', r.left === null && r.ev.some(x => /^DWG_IMPSEC_S\d+_M10$/.test(x)) && r.ev.includes('DWG_OK_M15'), r.ev.join(','));
  ok('페이지 오류 0 (2)', errs.length === 0, errs.join(' / '));
  await ctx.close();
}
{ // 5. 넣는 단계에서 멈췄던 흔적 → 다음에 열 때 기록·안내
  const { pg, ctx, errs } = await page(() => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('muccacad.dwgOpening', JSON.stringify({ t: Date.now(), mb: 52, MB: 'M99', st: 'ADD' })); } } catch (_) { } });
  await pg.waitForTimeout(1000);
  const r = await pg.evaluate(() => ({ ev: __ev.filter(x => /STUCK/.test(x)), log: /넣는 단계에서 화면이 새로 열렸습니다/.test(histEl.textContent) }));
  ok('DWG_STUCK_ADD_M99 + 넣는 단계 안내', r.ev.includes('DWG_STUCK_ADD_M99') && r.log, r.ev.join(','));
  ok('페이지 오류 0 (3)', errs.length === 0, errs.join(' / '));
  await ctx.close();
}
{ // 6. 'file.arrayBuffer is not a function' — 옛 브라우저(arrayBuffer 없음)·File 아닌 값
  const { pg, ctx, errs } = await page(); const rej = [];
  await pg.exposeFunction('__rej', m => rej.push(m)); await pg.evaluate(() => addEventListener('unhandledrejection', e => window.__rej(String(e.reason && e.reason.message || e.reason))));
  const r = await pg.evaluate(async () => {
    const f = new File([new Uint8Array([65, 67, 49, 48, 51, 50])], 'old.dwg'); Object.defineProperty(f, 'arrayBuffer', { value: undefined });
    const a = await muccaFileBuf(f, 'DWGRS'); let e2 = ''; try { await muccaFileBuf({ name: 'x.dwg', size: 3 }, 'DWGRS'); } catch (e) { e2 = e.message; }
    await openFile({ name: 'x.dwg', size: 5 }); await new Promise(r => setTimeout(r, 1500));
    return { n: a.byteLength, e2, ev: __ev.filter(x => /^FILE_|DWG_FAIL/.test(x)), hist: histEl.textContent.slice(-200) }; });
  ok('옛 브라우저 File → FileReader 로 읽음 + FILE_OLDBLOB_DWGRS', r.n === 6 && r.ev.includes('FILE_OLDBLOB_DWGRS'), JSON.stringify(r.ev));
  ok('File 아닌 값 → 안내 오류 + FILE_NOTBLOB_DWGRS_OBJECT', /다시 골라/.test(r.e2) && r.ev.some(x => /^FILE_NOTBLOB_DWGRS_OBJECT/.test(x)), r.e2);
  ok('열기 경로에서 새어 나오는 오류 없음 (unhandledrejection 0) + 실패 안내', rej.length === 0 && /변환 실패|열지 못했/.test(r.hist), rej.join(' / ') + ' | ' + r.hist.slice(-80));
  ok('페이지 오류 0 (4)', errs.length === 0, errs.join(' / '));
  await ctx.close();
}
console.log(`\n${pass}/${pass + fail}`); await b.close(); process.exit(fail ? 1 : 0);
