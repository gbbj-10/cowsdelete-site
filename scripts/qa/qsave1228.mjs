// 명령 Q → 저장 (AutoCAD 의 빠른 저장) · 한글 자판 ㅂ 도 — node scripts/qa/qsave1228.mjs [url]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0 = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1'; let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'BAD ') + n + (d ? ' — ' + d : '')); };
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 860 } }); await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|jsdelivr/, r => r.abort());
await ctx.addInitScript(() => sessionStorage.setItem('muccacad.news.seen', '1')); const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.goto(URL0); await pg.waitForTimeout(4000);
await pg.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.remove()); window.__S = 0; window.__U = []; document.getElementById('bSave').addEventListener('click', e => { __S++; e.stopImmediatePropagation(); e.preventDefault(); }, true); const o = window.__muccaEvt; window.__muccaEvt = (k, d) => { __U.push(d && d.cmd); return o && o(k, d); }; });
const type = async t => { await pg.evaluate(() => { __S = 0; __U.length = 0; }); await pg.fill('#cmdIn', t); await pg.press('#cmdIn', 'Enter'); await pg.waitForTimeout(300); return pg.evaluate(() => ({ s: __S, u: __U.slice() })); };
for (const t of ['Q', 'q', 'ㅂ', 'QSAVE', 'SAVE']) { const r = await type(t); ok(`${t} → 저장 한 번`, r.s === 1 && !r.u.includes('Q') && !r.u.includes('KO_Q'), JSON.stringify(r)); }
ok('다른 Q 명령은 그대로', await pg.evaluate(() => ALIAS.QC === 'na_quickcalc' && ALIAS.QNEW === 'newdwg' && ALIAS.QLEADER === 'leader')); ok('페이지 오류 0', !errs.length, errs.join());
console.log(`\n${pass}/${pass + fail}`); await b.close(); process.exit(fail ? 1 : 0);
