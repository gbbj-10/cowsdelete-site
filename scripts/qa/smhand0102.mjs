// 판금 AI 채우기: 손글씨면 모두 '확인' 칸 · 빈 구멍 줄 · AI 답 안 끊김 — node scripts/qa/smhand0102.mjs [url] [스크린샷]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const url = process.argv[2] || 'http://localhost:8765/cad-lab/?dev=1&new=1', b = await chromium.launch(), cx = await b.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
await cx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await cx.addInitScript(() => sessionStorage.setItem('muccacad.news.seen', '1'));
const p = await cx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); await p.goto(url); await p.waitForTimeout(4000);
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const F = { cmd: 'sheetmetal_form', profile: '90 90 160 90 200', t: 2, r: 2, w: 180, ref: 'out', src: { w: '측면도 180' }, flaps: [{ seg: 1, side: 'back', off: 0, wid: 70, len: 50, lenfrom: 'face', dir: 'down' }], flaps_total: 1, holes: [{ seg: 1, d: 20, w: 30, dia: 5 }, { dia: 5, unsure: true, src: '뒤판 φ5' }], holes_total: 2 };
const go = async o => p.evaluate(async c => { document.querySelectorAll('.modal').forEach(m => m.remove()); if (tool) endTool(); const r = runBatch([c]); await new Promise(r => setTimeout(r, 500)); const m = document.querySelector('.smForm'); return { err: (r.errors || [])[0], need: r.results && r.results[0] && r.results[0].need_check, m: m && [...m.querySelectorAll('.smMark')].map(x => x.className + '|' + x.textContent), btn: m && m.querySelector('.foot button').disabled, rows: m && m.textContent.includes('뒤판 φ5') }; }, { ...F, ...o });
let r = await go({ hand: true }); if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
ok('손글씨 → 초록 체크 없음', r.m && r.m.length > 4 && !r.m.some(x => /smMark read/.test(x)), JSON.stringify(r.m)); ok('"손글씨 — 맞는지 확인 · 측면도 180"', r.m.some(x => /손글씨 — 맞는지 확인 · 측면도 180/.test(x))); ok('확인 전에는 못 그림', r.btn === true);
ok('위치 모르는 구멍도 빈 줄로', r.rows && r.m.some(x => /miss.*빈 칸을 채우세요 · 뒤판 φ5/.test(x)));
r = await go({}); ok('hand 를 안 보내면 손글씨로 봄', !r.m.some(x => /smMark read/.test(x))); r = await go({ hand: false }); ok('인쇄 도면은 예전처럼 초록', r.m.some(x => /smMark read.*측면도 180/.test(x)));
const g = await p.evaluate(() => MUCCASM.GUIDE); ok('안내문: hand·벽 면부터·빈 구멍 줄', /hand = /.test(g) && /÷2 로 셈한 길이는 벽 바깥 면부터/.test(g) && /위치를 못 읽은 구멍도 빼지 말고/.test(g));
ok('페이지 오류 0', !errs.length, errs.join(' | ')); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
