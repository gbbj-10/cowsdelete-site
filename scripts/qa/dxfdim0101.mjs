// DXF(R12) 점 화살촉·앞뒤 글자가 AutoCAD 에서 사라지던 것 (v1.10.74) — node scripts/qa/dxfdim0101.mjs [url]
// AutoCAD 2024 확인: 0→360 호는 길이 0 이 됨 · DIMSTYLE 의 그룹 3 은 맨 뒤에 있어야 남음
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const url = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', b = await chromium.launch(), cx = await b.newContext(); await cx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
const p = await cx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160))); await p.goto(url); await p.waitForTimeout(2500);
const make = (ents, sty) => p.evaluate(([E, S]) => { doc = normDoc({ ...freshDoc(), dimStyles: S, dimStyleCur: Object.keys(S)[0] }); runBatch(E); changed(); return exportDXF(); }, [ents, sty]);
const recs = t => { const L = t.split('\r\n'), R = []; for (let i = 0; i + 1 < L.length; i += 2) { if (L[i] === '0') R.push([L[i + 1], []]); else if (R.length) R.at(-1)[1].push([+L[i], L[i + 1]]); } return R; };
const S = { A: { pre: 'L=', suf: ' mm', arrow: 'dot', asz: 3 }, B: { suf: '°', arrow: 'dot' }, C: {} };
const t = await make([...Object.keys(S).map((n, i) => ({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, 20 + i * 20], style: n })), { cmd: 'circle', center: [200, 0], r: 20 }], S), R = recs(t);
const st = R.filter(r => r[0] === 'DIMSTYLE' && r[1].some(x => x[0] === 2 && S[x[1]])); ok('스타일 3개', st.length === 3, String(st.length));
ok('그룹 3 은 맨 뒤에 한 번', st.every(r => r[1].at(-1)[0] === 3 && r[1].filter(x => x[0] === 3).length === 1)); ok('앞뒤 글자 값', st[0][1].at(-1)[1] === 'L=<> mm' && st[2][1].at(-1)[1] === '', st.map(r => r[1].at(-1)[1]).join(' / '));
const num = (r, c) => +(r[1].find(x => x[0] === c) || [])[1]; ok('한 바퀴 호 없음', !R.some(r => r[0] === 'ARC' && Math.abs(num(r, 51) - num(r, 50)) % 360 === 0)); ok('점은 원으로 (치수 2개 × 2 + 원 1)', R.filter(r => r[0] === 'CIRCLE').length === 5, String(R.filter(r => r[0] === 'CIRCLE').length));
// 도형으로 그린 한 바퀴 호 / 보통 호
const q = await p.evaluate(() => { doc = normDoc(freshDoc()); for (const [a0, a1] of [[0, 360], [90, 450], [0, 90], [270, 90], [350, 10]]) newEnt({ type: 'arc', c: { x: 0, y: 0 }, r: 10, a0, a1 }); return exportDXF(); }), Q = recs(q);
ok('한 바퀴 호 2개는 원, 나머지 3개는 호 그대로', Q.filter(r => r[0] === 'CIRCLE').length === 2 && Q.filter(r => r[0] === 'ARC').map(r => num(r, 50) + '~' + num(r, 51)).join() === '0~90,270~90,350~10', Q.filter(r => r[0] === 'ARC').map(r => num(r, 50) + '~' + num(r, 51)).join());
ok('페이지 오류 0', !errs.length, errs.join(' | ')); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
