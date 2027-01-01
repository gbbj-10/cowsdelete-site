// 판금 AI 채우기: 연결 프로그램이 1.0.9 미만이면 보내기 전에 알림 — node scripts/qa/smold0102.mjs [url]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const url = process.argv[2] || 'http://localhost:8765/cad-lab/?dev=1&new=1', b = await chromium.launch(), cx = await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
await cx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await cx.addInitScript(() => sessionStorage.setItem('muccacad.news.seen', '1'));
const p = await cx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); await p.goto(url); await p.waitForTimeout(4000);
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const go = async (ver, engine, state = 'on') => p.evaluate(async ([ver, engine, state]) => { document.querySelectorAll('.modal').forEach(m => m.remove()); AIREF.wrap(''); window.__n = 0; window.__o = 0; const g = document.getElementById('bAi'); g.onclick = null; g.replaceWith(g.cloneNode(true)); document.getElementById('bAi').addEventListener('click', e => { e.stopImmediatePropagation(); window.__n++; }); window.openAic = k => { window.__o = k; };
  Object.assign(__aic, { ver, engine, state, claude: true, busy: false }); const c = document.createElement('canvas'); c.width = c.height = 60; c.getContext('2d').fillRect(0, 0, 9, 9); const f = new File([await new Promise(r => c.toBlob(r))], 'a.png', { type: 'image/png' }); await MUCCASM.askAI([f]); await new Promise(r => setTimeout(r, 200));
  return { m: (document.querySelector('.smOld') || {}).textContent || '', n: window.__n, ta: document.getElementById('aiIn').value.length }; }, [ver, engine, state]);
let r = await go('1.0.8', 'claude'); ok('1.0.8 · Claude → 먼저 알림, 아직 안 보냄', /v1\.0\.8/.test(r.m) && r.n === 0 && r.ta > 50, JSON.stringify([r.n, r.ta])); if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
await p.click('.smOld .primary'); ok('[새 연결 파일 받기] → AI 연결 창', await p.evaluate(() => window.__o === 'claude' && window.__n === 0 && !document.querySelector('.smOld')));
await go('1.0.7', undefined); await p.click('.smOld .foot button:not(.primary)'); ok('[그래도 보내기] → 한 번 보냄', await p.evaluate(() => window.__n === 1 && !document.querySelector('.smOld')));
for (const [v, e] of [['1.0.9', 'claude'], ['1.0.10', 'claude'], ['1.1.0', 'claude'], ['1.0.8', 'codex'], ['1.0.8', 'gemini'], ['', 'claude']]) { r = await go(v, e); ok(`${v || '판 모름'} · ${e} → 알림 없이 바로 보냄`, !r.m && r.n === 1, String(r.n)); }
r = await go('1.0.8', 'claude', 'off'); ok('연결 안 됨 → 예전처럼 안내만', !r.m && r.n === 0);
ok('페이지 오류 0', !errs.length, errs.join(' | ')); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
