// 판금 전개 SM (테스트 서버) 합격 시험 — node scripts/qa/sm1220.mjs [url]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL = process.argv[2] || 'http://localhost:8765/cad-lab/?dev=1&new=1';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|jsdelivr/, r => r.abort());
await ctx.addInitScript(() => { try { sessionStorage.setItem('muccacad.news.seen', '1'); localStorage.removeItem('muccacad.sm2'); localStorage.removeItem('muccacad.smtable'); localStorage.setItem('muccacad.ui', JSON.stringify({})); } catch (_) {} });
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(URL); await pg.waitForTimeout(4500);
await pg.evaluate(() => { for (const id of ['mnWrap', 'guWrap']) { const m = document.getElementById(id); m && m.remove(); } document.querySelectorAll('.modal').forEach(m => m.remove()); });
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const near = (a, b, e = 1e-3) => Math.abs(a - b) <= e;
const R = await pg.evaluate(() => {
  const S = window.MUCCASM; if (!S) return null; const o = {};
  o.L = S.calc({ profile: '50 90 30', t: 2, r: 2, k: 0.33, ref: 'out' });
  o.Lin = S.calc({ profile: '48 90 28', t: 2, r: 2, k: 0.33, ref: 'in' });
  o.Lmid = S.calc({ profile: '49 90 29', t: 2, r: 2, k: 0.33, ref: 'mid' });
  o.sw = S.calc({ profile: '50 90 50', t: 1, r: 1, k: 0.5, ref: 'out' });
  o.hem = S.calc({ profile: '40 180 12', t: 1, r: 0.5, k: 0.33, ref: 'out' });
  o.Z = S.calc({ profile: '40 90 25 -90 30', t: 2, r: 2, k: 0.33 });
  o.tab = S.calc({ profile: '50 90 30', t: 2, r: 2, k: 0.33, ref: 'out', table: '2 2 90 3.6\n3 3 90 5.5' });
  o.ko = S.parse('50, 위90, 30, 아래 90, 20');
  try { S.parse('50 90'); o.bad = 'no error'; } catch (e) { o.bad = e.message; }
  try { S.calc({ profile: '50 90 30', t: 2, r: 2, k: 0.8 }); o.badk = 'no error'; } catch (e) { o.badk = e.message; }
  // 도면에서 고르기: 폴리선 Z
  const r1 = runBatch([{ cmd: 'polyline', points: [[0, 0], [40, 0], [40, 25], [70, 25]] }]); const id = r1.results[0].id;
  o.fromPoly = S.fromEntities([byId(id)]);
  // 선 3개, 순서 섞임 + 한 줄 이어진 선 2개
  const r2 = runBatch([{ cmd: 'line', from: [100, 30], to: [100, 0] }, { cmd: 'line', from: [150, 0], to: [130, 0] }, { cmd: 'line', from: [100, 0], to: [130, 0] }]);
  o.fromLines = S.fromEntities(r2.results.map(x => byId(x.id)));
  try { S.fromEntities([byId(r2.results[0].id), byId(r2.results[1].id)]); o.gap = 'no error'; } catch (e) { o.gap = e.message; }
  return o;
});
ok('모듈 있음', !!R);
ok('L 바깥 50/30 → 76.178', near(R.L.flat, 76.178) && near(R.L.bends[0].BD, 3.822) && near(R.L.bends[0].x, 48.089), `${R.L.flat}`);
ok('L 안쪽 48/28 → 같은 76.178', near(R.Lin.flat, 76.178), `${R.Lin.flat}`);
ok('L 가운데 49/29 → 같은 76.178', near(R.Lmid.flat, 76.178), `${R.Lmid.flat}`);
ok('t1 R1 K0.5 → BD 1.644', near(R.sw.bends[0].BD, 1.6438, 1e-3), `${R.sw.bends[0].BD}`);
ok('180° 헴 → SB=R+t, BD=2(R+t)−π(R+Kt)', near(R.hem.bends[0].SB, 1.5) && near(R.hem.bends[0].BD, 3 - Math.PI * 0.83), `${R.hem.bends[0].BD}`);
ok('Z 위·아래, 길이 87.356', R.Z.bends[0].dir === 1 && R.Z.bends[1].dir === -1 && near(R.Z.flat, 95 - 2 * 3.822), `${R.Z.flat}`);
ok('공제표가 K보다 먼저', near(R.tab.bends[0].BD, 3.6) && R.tab.bends[0].src === '공제표' && near(R.tab.flat, 76.4));
ok('한글 위/아래 읽기', JSON.stringify(R.ko.bends) === JSON.stringify([{ ang: 90, dir: 1 }, { ang: 90, dir: -1 }]) && R.ko.segs.join() === '50,30,20');
ok('잘못된 옆모습·K 막음', /차례/.test(R.bad) && /K계수/.test(R.badk));
ok('폴리선 Z 읽기', R.fromPoly.profile === '40 90 25 -90 30', R.fromPoly.profile);
ok('섞인 선 3개 → 50 90 30 계열', R.fromLines.segs.join() === '30,50' || R.fromLines.segs.join() === '50,30', R.fromLines.profile);
ok('끊긴 선 막음', /끊겨|이어지지/.test(R.gap), R.gap);
// 화면: 선택 → SM → 양식 → 그리기 → 위치
await pg.evaluate(() => { doc.entities.length = 0; const r = runBatch([{ cmd: 'polyline', points: [[0, 0], [50, 0], [50, 30]] }]); sel.clear(); sel.add(r.results[0].id); changed(); });
await pg.fill('#cmdIn', '판금전개'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(600);
const form = await pg.evaluate(() => { const m = document.querySelector('.modal'); return m ? { title: m.querySelector('header span').textContent, prof: m.querySelector('input').value, info: m.querySelector('.body').textContent } : null; });
ok('한글 명령으로 양식 열림 + 옆모습 채움', form && /판금 전개/.test(form.title) && form.prof === '50 90 30', form && form.prof);
ok('양식에 전개 길이 미리 보임 (기본 K 0.43 → 76.49)', form && /76\.49/.test(form.info));
await pg.evaluate(() => { const b = [...document.querySelectorAll('.modal .foot button')].find(x => /전개도 그리기/.test(x.textContent)); b.click(); });
const pr = await pg.evaluate(() => promptEl.textContent);
ok('위치 묻기', /놓을 위치/.test(pr), pr);
await pg.fill('#cmdIn', '200,0'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
const res = await pg.evaluate(() => {
  const cut = doc.entities.filter(e => e.layer === 'CUT'), bend = doc.entities.filter(e => e.layer === 'BEND');
  const xs = cut[0] ? cut[0].pts.map(p => p.x) : [];
  return { cut: cut.length, bend: bend.length, w: Math.max(...xs) - Math.min(...xs), bx: bend[0] && bend[0].a.x, lt: (layerOf('BEND') || {}).lt, tool: !!tool, txt: doc.entities.filter(e => e.type === 'text').map(e => e.s).join(' | ') };
});
ok('CUT 외형 1 · BEND 1 · 길이 76.493 (K 0.43)', res.cut === 1 && res.bend === 1 && near(res.w, 76.4925), JSON.stringify(res).slice(0, 160));
ok('절곡선 위치 200+48.246, 점선 도면층', near(res.bx, 248.246) && res.lt && res.lt !== 'continuous', `${res.bx} ${res.lt}`);
ok('명령 끝남 · 글자에 방향', !res.tool && /1 위 90°/.test(res.txt));
await pg.evaluate(() => zoomExtents && zoomExtents()); await pg.waitForTimeout(300);
await pg.screenshot({ path: '/home/claude/out/mb01/sm_ui.png' });
// 되돌리기
const undo = await pg.evaluate(() => { const n = doc.entities.length; undo(); return [n, doc.entities.length]; });
ok('Ctrl+Z 한 번에 전개도 지움', undo[1] === 1, undo.join('→'));
// AI 명령
const ai = await pg.evaluate(() => { const r = runBatch([{ cmd: 'sheetmetal', profile: [40, 90, 25, -90, 30], t: 2, r: 2, w: 60, at: [0, -200] }]); return r.ok ? r.results[0] : r.errors; });
ok('AI 명령 sheetmetal', ai && near(ai.flat, 87.985) && ai.bends.length === 2 && ai.bends[1].dir === '아래', JSON.stringify(ai).slice(0, 120));
// 영문 명령
await pg.evaluate(() => { sel.clear(); }); await pg.fill('#cmdIn', 'SM'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
const en = await pg.evaluate(() => !!document.querySelector('.modal') && tool && tool.name);
await pg.screenshot({ path: '/home/claude/out/mb01/sm_form.png' });
ok('SM 영문 명령', en === 'sm', String(en));
await pg.evaluate(() => document.querySelector('.modal [data-x]').click()); await pg.waitForTimeout(200);
ok('양식 닫으면 명령 끝', await pg.evaluate(() => !tool));
ok('페이지 오류 0', errs.length === 0, errs.slice(0, 2).join(' / '));
console.log(`\n${pass}/${pass + fail}`); await b.close(); process.exit(fail ? 1 : 0);
