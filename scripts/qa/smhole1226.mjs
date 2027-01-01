// 판금 전개 구멍 (테스트 서버) 합격 시험 — node scripts/qa/smhole1226.mjs [url]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const URL = process.argv[2] || 'http://localhost:8765/cad-lab/?dev=1&new=1', OUT = process.env.OUT || '/tmp/smhole'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|jsdelivr/, r => r.abort());
await ctx.addInitScript(() => { try { sessionStorage.setItem('muccacad.news.seen', '1'); for (const k of ['sm2', 'smtable', 'cutdxf']) localStorage.removeItem('muccacad.' + k); localStorage.setItem('muccacad.ui', '{}'); } catch (_) {} });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(URL); await pg.waitForTimeout(4500);
const clr = () => pg.evaluate(() => { for (const id of ['mnWrap', 'guWrap']) { const m = document.getElementById(id); m && m.remove(); } document.querySelectorAll('.modal').forEach(m => m.remove()); if (tool) endTool(); }); await clr();
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); }; const near = (a, b, e = 2e-3) => Math.abs(a - b) <= e;
const calc = s => pg.evaluate(s => { try { const C = MUCCASM.calc(s); return { H: C.holes, warn: C.warn, flat: C.flat }; } catch (e) { return { err: e.message }; } }, s);
const run = c => pg.evaluate(c => { let r; try { r = runBatch([c]); } catch (e) { return { err: e.message }; } const x = (r.results || [])[0] || {}; return { err: (r.errors || [])[0] || x.error || '', x }; }, c);
// 1) 위치: 다른 방법(곧은 부분 + 굽힘 여유를 차례로 더하기)으로 무작위 300개 비교
let bad = 0, n = 0; const rnd = (a, c) => a + Math.random() * (c - a);
for (let i = 0; i < 300; i++) {
  const k = 1 + (i % 4), t = [1, 1.2, 1.6, 2, 3][i % 5], r = [0.5, 1, 2, 3][i % 4], K = 0.43, ref = ['out', 'in', 'mid'][i % 3], segs = Array.from({ length: k + 1 }, () => rnd(40, 90)), bends = Array.from({ length: k }, () => ({ ang: rnd(20, 100), dir: Math.random() < .5 ? 1 : -1 })), W = 60, seg = 1 + Math.floor(Math.random() * (k + 1)), from = Math.random() < .5 ? 'end' : 'start', wfrom = Math.random() < .5 ? 'back' : 'front', d = rnd(18, 22), w = rnd(10, 50);
  const o = ref === 'out' ? r + t : ref === 'in' ? r : r + t / 2, SB = bends.map(q => o * Math.tan(q.ang * Math.PI / 360)), BA = bends.map(q => q.ang * Math.PI / 180 * (r + K * t)); let x = 0;
  for (let j = 0; j < seg - 1; j++) x += segs[j] - (j ? SB[j - 1] : 0) - SB[j] + BA[j]; const dd = from === 'end' ? segs[seg - 1] - d : d; x += dd - (seg > 1 ? SB[seg - 2] : 0);
  const q = await calc({ segs, bends, t, r, k: K, ref, w: W, holes: [{ seg, from, d, w, wfrom, dia: 3 }] }); n++; if (q.err || !near(q.H[0].x, x, 1e-6) || !near(q.H[0].y, wfrom === 'back' ? W - w : w, 1e-6)) { bad++; if (bad < 4) console.log(q, x); }
}
ok(`구멍 전개 위치 ${n}개 — 다른 계산법과 일치`, !bad, `틀림 ${bad}`);
const base = { profile: '30 90 60 90 30', t: 2, r: 2, k: 0.43, ref: 'out', w: 50 }, h = o => ({ seg: 2, d: 30, w: 25, dia: 6.5, ...o });
for (const [m, H, re] of [['없는 변 거절', [h({ seg: 4 })], /변 번호는 1~3/], ['변 길이 넘음 거절', [h({ d: 70 })], /벗어납니다/], ['판 밖 거절', [h({ w: 2 })], /판 밖/], ['겹침 거절', [h(), h({ d: 32 })], /겹칩니다/], ['빈 크기 거절', [h({ dia: '' })], /지름 값/], ['긴 구멍 길이<폭 거절', [{ seg: 2, d: 30, w: 25, len: 5, wid: 8 }], /폭보다/]]) { const q = await calc({ ...base, holes: H }); ok(m, re.test(q.err || ''), q.err); }
let q = await calc({ ...base, holes: [h({ d: 4 })] }); ok('굽힘에 걸리면 알림(막지는 않음)', q.H && q.warn.some(w => /접히는 부분/.test(w)), q.warn && q.warn.join('/'));
q = await calc({ ...base, holes: [h({ d: 10 })] }); ok('2t+R 안쪽이면 알림', q.warn.some(w => /절곡선에 가깝/.test(w)), q.warn.join('/')); q = await calc({ ...base, holes: [h({ d: 20 })] }); ok('떨어져 있으면 알림 없음', !q.warn.length);
q = await calc({ ...base, holes: [h({ w: 4 })] }); ok('판 끝 살이 얇으면 알림', q.warn.some(w => /판 끝/.test(w)));
// 2) 그리기 → 가공 DXF 까지
const D = await pg.evaluate(() => { doc.entities.length = 0; const r = runBatch([{ cmd: 'sheetmetal', profile: '30 90 60 90 30', t: 2, r: 2, k: 0.43, w: 50, holes: [{ seg: 1, d: 12, w: 12, dia: 6.5 }, { seg: 1, d: 12, w: 12, wfrom: 'back', dia: 6.5 }, { seg: 2, d: 30, w: 25, len: 20, wid: 8, dir: 'w' }, { seg: 3, from: 'end', d: 12, w: 25, a: 10, b: 6 }] }]); const B = MUCCACUT.build(doc.entities.slice(), { t: 2, r: 2 }), p = B.parts[0]; return { e: r.errors, x: r.results[0].holes, n: B.parts.length, holes: p.holes.map(h => [h.circle ? 'c' : 'l', h.A, (h.box[0] + h.box[2]) / 2, (h.box[1] + h.box[3]) / 2, h.box[2] - h.box[0]]), bends: p.bends.length, ok: B.ok, txt: MUCCACUT.dxf(p) }; });
ok('원2·긴 구멍·사각 → 가공 DXF 구멍 4', D.ok && D.n === 1 && D.holes.length === 4 && D.bends === 2, JSON.stringify(D.holes.map(a => a.map(x => +x.toFixed ? +x.toFixed(3) : x))));
const areas = D.holes.map(h => h[1]).sort((a, b) => b - a); ok('넓이 (긴 구멍 146.27 · 사각 60 · 원 33.18×2)', near(areas[0], 12 * 8 + Math.PI * 16, 0.3) && near(areas[1], 60) && near(areas[2], Math.PI * 3.25 ** 2) && near(areas[3], Math.PI * 3.25 ** 2), areas.map(x => x.toFixed(2)).join());
ok('위치가 계산값 그대로', D.x.every(a => D.holes.some(z => near(z[2], a.x) && near(z[3], a.y)))); fs.writeFileSync(OUT + '/hole.dxf', D.txt);
await pg.evaluate(() => { const B = MUCCACUT.build(doc.entities.slice(), {}).parts[0].box; zoomBox(B[0] - 10, B[1] - 45, B[2] + 25, B[3] + 15); }); await pg.waitForTimeout(400); await pg.screenshot({ path: OUT + '/flat.png' });
await pg.keyboard.press('Control+z'); ok('Ctrl+Z 한 번에 지워짐', await pg.evaluate(() => doc.entities.length) === 0 || await pg.evaluate(() => doc.entities.filter(e => e.layer === 'CUT').length) === 0);
// 3) 양식 — 손으로
await pg.fill('#cmdIn', '판금전개'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500); const btn = () => pg.evaluate(() => { const o = document.querySelector('.smForm .foot button'); return [o.textContent, o.disabled]; });
await pg.click('#smHoleAdd'); let B1 = await btn(); ok('빈 구멍이면 못 그림', B1[1]); await pg.fill('.smHr [data-f=d]', '15'); await pg.fill('.smHr [data-f=w]', '20'); await pg.fill('.smHr [data-f=size]', 'Ø6.5'); B1 = await btn(); ok('채우면 그리기 켜짐', !B1[1], B1.join());
await pg.click('#smHoleAdd'); const cp = await pg.evaluate(() => { const r = document.querySelectorAll('.smHr:not(.smHt)')[1]; return [...r.querySelectorAll('input')].map(i => i.value).join('|'); }); ok('추가하면 앞 줄 복사(폭 위치만 비움)', cp === '15||Ø6.5', cp);
await pg.locator('.smHr [data-f=w]').nth(1).fill('20'); await pg.locator('.smHr [data-f=wfrom]').nth(1).selectOption('back'); ok('미리보기에 구멍 2', await pg.evaluate(() => document.querySelectorAll('.smPv svg:nth-of-type(1) ')[1].querySelectorAll('rect').length) === 3);
await pg.click('.smForm .foot button'); await pg.fill('#cmdIn', '0,0'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400); ok('도면에 원 2개', await pg.evaluate(() => doc.entities.filter(e => e.type === 'circle' && e.layer === 'CUT').length) === 2);
await pg.fill('#cmdIn', '판금전개'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500); ok('새로 열면 앞 부품 구멍이 남지 않음', await pg.evaluate(() => document.querySelectorAll('.smHr').length) === 0); await clr();
// 4) AI 가 채움
let r = await run({ cmd: 'sheetmetal_form', hand: false, profile: '43 90 58 -90 67', t: 2.3, r: 2, w: 70, ref: 'out', holes_total: 3, holes: [{ seg: 1, d: 15, w: 20, dia: 6.5, src: '측면도 <i>' }, { seg: 1, d: 15, w: 20, wfrom: 'back', dia: 6.5, unsure: true }] }); await pg.waitForTimeout(500);
B1 = await btn(); ok('AI: 애매한 구멍 + 빠진 구멍 = 2칸 확인', !r.err && B1[1] && /2개 남음/.test(B1[0]), r.err + B1.join()); ok('글자 그대로(태그 안 됨)', await pg.evaluate(() => /<i>/.test(document.querySelector('[data-h="0"]').textContent)));
await pg.click('[data-h="1"]'); await pg.click('#smHoleMiss'); B1 = await btn(); ok('확인하면 그리기 켜짐', !B1[1], B1.join()); await clr();
r = await run({ cmd: 'sheetmetal_form', hand: false, profile: '43 90 58', t: 2, w: 70, holes: [{ seg: 1, dia: 6.5 }] }); await pg.waitForTimeout(400); B1 = await btn(); ok('위치 없는 구멍은 빈칸', !r.err && B1[1], B1.join()); await clr();
r = await run({ cmd: 'sheetmetal_form', hand: false, profile: '43 90 58', t: 2, w: 70, holes: [{ seg: 5, d: 10, w: 10, dia: 6 }] }); ok('틀린 변 번호는 AI 에게 오류로', /변 번호/.test(r.err), r.err);
r = await run({ cmd: 'sheetmetal_form', hand: false, profile: '43 90 58', t: 2, w: 70, holes: 2 }); await pg.waitForTimeout(400); ok('예전 방식(개수만)도 받음', !r.err && await pg.evaluate(() => !!document.getElementById('smHoleMiss')), r.err); await clr();
ok('페이지 오류 0', !errs.length, errs.join()); console.log(`\n${pass}/${pass + fail}`); await b.close(); process.exit(fail ? 1 : 0);
