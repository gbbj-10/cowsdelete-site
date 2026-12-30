// 아주 큰 도면(글자로 약 5억 자 이상): 되돌리기 사본을 못 만들어도 편집은 되는지 — node scripts/qa/undobig1230.mjs [url] [스크린샷]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d ? ' — ' + d : '')); };
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 }), errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 120)));
await pg.route(/^https?:\/\/(?!localhost|127\.0\.0\.1:8)/, r => r.abort());
await pg.goto(process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1'); await pg.waitForTimeout(4000);
// 실제 RangeError 를 내는 큰 도면: 같은 1억 자 글자를 6번 가리키게 해 메모리는 적게 씀. set(false) = 보통 도면
const R = await pg.evaluate(() => {
  const big = 'x'.repeat(1e8), set = on => { if (on) doc.__big = Array(6).fill(big); else delete doc.__big; }, O = {};
  const T = (k, f) => { try { O[k] = f(); } catch (e) { O[k] = 'ERR ' + e; } }, L = (x1, y1, x2, y2) => ({ cmd: 'line', from: [x1, y1], to: [x2, y2] });
  const line = (a, b) => newEnt({ type: 'line', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] } }, { layer: '0' }), J = () => JSON.stringify(doc.entities), clear = () => { set(false); doc.entities.length = 0; undoStack = []; redoStack = []; changed(); };
  // 보통 도면: 예전과 같음
  clear(); T('n1', () => { runBatch({ cmd: 'circle', center: [0, 0], r: 5 }); const n = doc.entities.length, u = undoStack.length; undo(); const n0 = doc.entities.length; redo(); return [n, u, n0, doc.entities.length].join(); });
  // 큰 도면 편집
  clear(); line([0, 0], [100, 0]); set(true); T('real', () => { try { JSON.stringify(doc); return 'no'; } catch (e) { return e.name; } });
  T('edit', () => { const r = runBatch({ cmd: 'circle', center: [0, 0], r: 5 }); return r.ok + ',' + doc.entities.length; }); T('stack', () => undoStack.length);
  T('move', () => { const id = doc.entities[0].id; runBatch({ cmd: 'move', ids: [id], dx: 10, dy: 0 }); return doc.entities[0].a.x; });
  // 새 도면 → Ctrl+Z 로 큰 도면이 돌아오는지, 다시 실행도
  T('new', () => { const n = doc.entities.length; document.getElementById('bNew').onclick(); const m = doc.entities.length; undo(); const back = doc.entities.length, bg = !!doc.__big; redo(); const again = doc.entities.length; undo(); return [n, m, back, bg, again, doc.entities.length].join(); });
  // 작은 도면에 큰 자료가 들어온 뒤 되돌리기
  clear(); line([0, 0], [1, 1]); pushUndo(); set(true); line([2, 2], [3, 3]); T('undoIn', () => { undo(); return doc.entities.length + ',' + !!doc.__big; });
  // 필렛 실패(평행선) → 건드린 객체가 그대로인지, 성공도
  clear(); const a = line([0, 0], [100, 0]), c = line([0, 50], [100, 50]), d = line([0, 0], [0, 80]); set(true); const ids = doc.entities.map(e => e.id);
  T('filBad', () => { const s = J(); const r = doFillet({ id: ids[0], p: { x: 100, y: 0 } }, { id: ids[0], p: { x: 90, y: 0 } }, 5); return r + ',' + (J() === s); });
  T('filOk', () => { const r = doFillet({ id: ids[0], p: { x: 50, y: 0 } }, { id: ids[2], p: { x: 0, y: 40 } }, 5); return r + ',' + doc.entities.length; });
  T('back', () => { const s = J(), f = docBack([ids[1]]); const e = byId(ids[1]); e.a.x = 999; doc.entities.pop(); f(); return J() === s; });
  O.log = document.body.innerText.includes('되돌리기(Ctrl+Z)를 쓸 수 없습니다'); return O;
});
ok('보통 도면 되돌리기·다시 실행 그대로', R.n1 === '1,1,0,1', R.n1); ok('시험 도면이 실제로 한도를 넘음', R.real === 'RangeError', R.real);
ok('큰 도면에서 그리기', R.edit === 'true,2', R.edit); ok('못 만든 사본은 쌓지 않음', R.stack === 0, String(R.stack)); ok('큰 도면에서 이동', R.move === 10, String(R.move));
ok('새 도면 → Ctrl+Z → Ctrl+Y → Ctrl+Z', R.new === '2,0,2,true,0,2', R.new); ok('큰 자료가 들어온 뒤 Ctrl+Z', R.undoIn === '1,false', R.undoIn);
ok('실패한 필렛은 원래대로', R.filBad === 'false,true', R.filBad); ok('필렛 성공', R.filOk === 'true,4', R.filOk); ok('건드린 객체만 되돌리기', R.back === true, String(R.back)); ok('안내 표시', R.log === true);
if (process.argv[3]) await pg.screenshot({ path: process.argv[3] });
ok('페이지 오류 0', !errs.length, errs.join()); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
