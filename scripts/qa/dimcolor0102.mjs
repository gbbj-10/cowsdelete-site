// 치수 스타일 색이 DXF·DWG 치수 그림에 들어가는지 · 사선 크기 (v1.10.77) — node scripts/qa/dimcolor0102.mjs [url] [저장 폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'; import fs from 'node:fs';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const url = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', b = await chromium.launch(), cx = await b.newContext(); await cx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
const p = await cx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160))); await p.goto(url); await p.waitForTimeout(2500);
const S = { '회사 표준': { txt: 7, asz: 4, scale: 2, arrow: 'oblique', pre: 'L=', suf: ' mm', clrd: 1, clre: 3, clrt: 5 }, PLAIN: { txt: 5, asz: 3 }, TOL: { txt: 5, arrow: 'dot', tolm: 'dev', tolu: 0.2, toll: 0.1, tfac: 0.7, clrd: 6, clrt: 2 } };
const r = await p.evaluate(async S => { doc = normDoc({ ...freshDoc(), dimStyles: S, dimStyleCur: '회사 표준' });
  const R = runBatch([{ cmd: 'dim_linear', p1: [0, 0], p2: [50, 0], at: [25, 30], style: '회사 표준' }, { cmd: 'dim_linear', p1: [100, 0], p2: [150, 0], at: [125, 30], style: 'PLAIN' }, { cmd: 'dim_linear', p1: [200, 0], p2: [250, 0], at: [225, 30], style: 'TOL' }, { cmd: 'dim_linear', p1: [300, 0], p2: [350, 0], at: [325, 30], style: 'PLAIN' }]);
  doc.entities.at(-1).color = 4; changed(); const dxf = exportDXF(), raw = exportDXF({ ellipse: true }); let dwg = null, e2 = ''; try { const u = await MuccaDWG.fromDxf(raw, 'AC1027'); dwg = [...new Uint8Array(u.buffer || u)]; } catch (e) { e2 = String(e).slice(0, 200); } return { ok: R.ok, err: R.error, dxf, dwg, e2 }; }, S);
ok('치수 4개 그림', r.ok, r.err || '');
const recs = t => { const L = t.split(/\r?\n/), R = []; for (let i = 0; i + 1 < L.length; i += 2) { if (L[i].trim() === '0') R.push([L[i + 1], []]); else if (R.length) R.at(-1)[1].push([+L[i], L[i + 1]]); } return R; };
const get = (x, c) => (x[1].find(q => q[0] === c) || [])[1];
const R = recs(r.dxf), blk = []; let cur = null; for (const x of R) { if (x[0] === 'BLOCK') blk.push(cur = { n: get(x, 2), e: [] }); else if (x[0] === 'ENDBLK') cur = null; else if (cur) cur.e.push([x[0], get(x, 62) ?? '-']); }
const c = (i, t) => blk[i].e.filter(x => x[0] === t).map(x => x[1]).sort().join(); ok('치수 그림 블록 4개', blk.length === 4, blk.map(x => x.n).join());
ok('회사 표준: 보조선 초록 2 · 치수선과 사선 빨강', c(0, 'LINE') === '1,1,1,3,3', c(0, 'LINE')); ok('회사 표준: 글자 파랑', c(0, 'TEXT') === '5', c(0, 'TEXT'));
ok('색 없는 스타일은 예전처럼 도면층 색', blk[1].e.every(x => x[1] === '-'), JSON.stringify(blk[1].e)); ok('공차 글자도 글자 색 · 점은 치수선 색', /^2(,2)+$/.test(c(2, 'TEXT')) && c(2, 'CIRCLE') === '6,6', c(2, 'TEXT') + ' / ' + c(2, 'CIRCLE')); ok('치수에 준 색은 그대로', blk[3].e.every(x => x[1] === '4'));
const D = R.filter(x => x[0] === 'DIMENSION'); ok('DIMENSION 자체 색은 그대로', D.map(x => get(x, 62) ?? '-').join() === '-,-,-,4', D.map(x => get(x, 62) ?? '-').join());
const st = R.filter(x => x[0] === 'DIMSTYLE'); ok('사선 크기 = 화살표의 절반', st.map(x => +get(x, 142)).join().startsWith('2,0,0'), st.map(x => get(x, 142)).join());
const back = async o => p.evaluate(async o => { doc = normDoc(freshDoc()); let t = o.dxf; if (o.dwg) { const q = await MuccaDWG.toDxf(new Uint8Array(o.dwg).buffer); t = q.dxf || q; } const r = importDXF(t); return { n: r.ents ? r.ents.filter(e => e.type === 'dim').length : (r.entities || r.list || []).filter(e => e.type === 'dim').length, s: r.dimStyles && r.dimStyles['회사 표준'], keys: Object.keys(r).join() }; }, o).catch(e => ({ e: String(e).slice(0, 200) }));
const x = await back({ dxf: r.dxf }); ok('DXF 다시 열면 치수 4개 · 색·화살표 그대로', x.n === 4 && x.s && x.s.clrd === 1 && x.s.clre === 3 && x.s.clrt === 5 && x.s.asz === 4 && x.s.arrow === 'oblique', JSON.stringify(x).slice(0, 300));
ok('DWG 만들어짐', r.dwg && r.dwg.length > 5000, r.e2 || String(r.dwg && r.dwg.length)); ok('페이지 오류 0', !errs.length, errs.join(' | '));
if (process.argv[3]) { fs.writeFileSync(process.argv[3] + '/c.dxf', r.dxf); if (r.dwg) fs.writeFileSync(process.argv[3] + '/c.dwg', Buffer.from(r.dwg)); }
console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
