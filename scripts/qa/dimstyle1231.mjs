// 연 도면의 치수 스타일이 기본 + 저장해도 이름·값 유지 (v1.10.71) — node scripts/qa/dimstyle1231.mjs [url] [스크린샷]
// 저장한 파일은 매번 새 브라우저에서 다시 열어 비교한다. SAVE=폴더 를 주면 저장한 파일을 남긴다.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs'; import http from 'node:http';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const url = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', b = await chromium.launch(), errs = [];
const open = async () => { const cx = await b.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 }); await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1:8)/, r => r.abort());
  const p = await cx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 160))); await p.goto(url); await p.waitForTimeout(2500); return p; };
const load = (p, name, b64) => p.evaluate(async ([name, b64]) => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); await openFile(new File([u], name)); await new Promise(r => setTimeout(r, 300)); }, [name, b64]);
const B = s => Buffer.from(s, 'utf8').toString('base64');
const info = p => p.evaluate(() => { DSS(); return { cur: doc.dimStyleCur, sty: doc.dimStyles, dims: doc.entities.filter(e => e.type === 'dim').map(e => e.st), blk: Object.keys(BL()), n: doc.entities.length }; });
const draw = p => p.evaluate(() => { runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, 40] }); return doc.entities.filter(e => e.type === 'dim').pop().st; });
const saveDxf = p => p.evaluate(() => exportDXF());
const saveDwg = (p, v) => p.evaluate(async v => { const u = await MuccaDWG.fromDxf(exportDXF({ ellipse: true }), v); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, v);
const fresh = async (name, b64) => { const p = await open(); await load(p, name, b64); const r = await info(p); return { p, r }; };
const keep = (n, b64) => { if (process.env.SAVE) fs.writeFileSync(process.env.SAVE + '/' + n, Buffer.from(b64, 'base64')); };
/* AutoCAD 식 DXF: 머리말 $DIMSTYLE + DIMSTYLE 표 + DIMENSION(3=스타일) */
const row = (n, t, a) => `0\nDIMSTYLE\n2\n${n}\n70\n0\n41\n${a}\n140\n${t}\n`, dim = (st, y) => `0\nDIMENSION\n8\n0\n3\n${st}\n10\n100\n20\n${y}\n70\n32\n13\n0\n23\n0\n14\n100\n24\n0\n`;
const dxf = (cur, rows, dims) => B(`0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1021\n${cur ? `9\n$DIMSTYLE\n2\n${cur}\n` : ''}0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nDIMSTYLE\n${rows}0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${dims}0\nENDSEC\n0\nEOF\n`);

const T1 = async () => { // 열기
  let { p, r } = await fresh('a.dxf', dxf('COMPANY', row('Standard', 2.5, 2.5) + row('ISO-25', 4, 3) + row('COMPANY', 7, 4), dim('COMPANY', 20)));
  ok('연 도면의 현재 스타일', r.cur === 'COMPANY' && r.sty.COMPANY.txt === 7 && r.sty.COMPANY.asz === 4, r.cur);
  ok('새 치수가 그 스타일', await draw(p) === 'COMPANY');
  ok('파일의 ISO-25 값도 파일 것', r.sty['ISO-25'].txt === 4, String(r.sty['ISO-25'].txt));
  // AutoCAD 식 화살촉 번호 참조 (342 → BLOCK_RECORD)
  { const f = B(Buffer.from(dxf('TICK', row('TICK', 3, 3).replace(/$/, '342\n1F\n173\n0\n'), dim('TICK', 20)), 'base64').toString().replace('0\nENDTAB\n', '0\nENDTAB\n0\nTABLE\n2\nBLOCK_RECORD\n0\nBLOCK_RECORD\n5\n01F\n2\n_ArchTick\n0\nENDTAB\n'));
    const q = await fresh('t.dxf', f); ok('화살촉 번호 참조를 읽음', q.r.sty.TICK.arrow === 'oblique', q.r.sty.TICK.arrow); await q.p.context().close(); }
  { let q = await fresh('o.dxf', dxf('Standard', row('Standard', 0.18, 0.18), dim('Standard', 20))); ok('예전 무카 DWG(Standard 하나, 0.18)는 2.5 로', q.r.cur === 'Standard' && q.r.sty.Standard.txt === 2.5); await q.p.context().close();
    q = await fresh('m.dxf', dxf('ISO-25', row('ISO-25', 2.5, 2.5) + row('Standard', 0.18, 0.18), dim('ISO-25', 20))); ok('AutoCAD 도면의 Standard 0.18 은 파일 값 그대로', q.r.sty.Standard.txt === 0.18); await q.p.context().close(); }
  // 그리던 도면에 더하면 지금 도면 것 유지
  await load(p, 'b.dxf', dxf('OTHER', row('OTHER', 9, 9) + row('COMPANY', 1, 1), dim('OTHER', 60))); r = await info(p);
  ok('그리던 도면에 더하면 현재·값 유지', r.cur === 'COMPANY' && r.sty.COMPANY.txt === 7 && r.sty.OTHER.txt === 9, r.cur);
  await p.evaluate(() => { undo(); undo(); undo(); });
  await p.context().close();
  for (const [n, f, want] of [['$DIMSTYLE 없음 → 가장 많이 쓴 스타일', dxf('', row('A', 3, 3) + row('B', 5, 5), dim('A', 20) + dim('B', 30) + dim('B', 40)), 'B'],
    ['$DIMSTYLE 이 목록에 없음 → 가장 많이 쓴 스타일', dxf('NOPE', row('A', 3, 3) + row('B', 5, 5), dim('A', 20)), 'A'], ['대소문자만 다름', dxf('company', row('COMPANY', 7, 4), ''), 'COMPANY'],
    ['스타일도 치수도 없음 → ISO-25', B('0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n5\n21\n5\n0\nENDSEC\n0\nEOF\n'), 'ISO-25']]) { const q = await fresh('c.dxf', f); ok(n, q.r.cur === want, q.r.cur); await q.p.context().close(); }
};
/* 저장 → 새 브라우저에서 다시 열기 */
const SRC = { dimStyles: { '회사 표준': { txt: 7, asz: 4, exo: 1, exe: 2, dli: 8, gap: 1.5, dec: 1, adec: 2, scale: 2, lfac: 0.5, arrow: 'oblique', tad: 'center', tih: true, dsep: '.', pre: 'L=', suf: ' mm', zin: false, clrd: 1, clre: 3, clrt: 5 },
  COMPANY: { txt: 3.5, asz: 3, arrow: 'dot', tolm: 'dev', tolu: 0.2, toll: 0.1, tdec: 1, tfac: 0.7 }, SYM: { txt: 5, tolm: 'sym', tolu: 0.3, toll: 0.3, arrow: 'open' }, LIM: { txt: 4, tolm: 'lim', tolu: 0.2, toll: 0.1, arrow: 'none' }, BAS: { txt: 6, tolm: 'basic' }, Standard: { txt: 3, asz: 2 } }, dimStyleCur: '회사 표준' };
const make = async () => { const p = await open(); await p.evaluate(S => { doc = normDoc({ ...freshDoc(), ...S }); let y = 20; for (const n of Object.keys(S.dimStyles)) { runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, y], style: n }); y += 20; } runBatch({ cmd: 'circle', center: [200, 0], r: 20 }); changed(); }, SRC); return p; };
const same = (tag, want, r, names = Object.keys(want.sty)) => { const diff = [], tf = v => v.tolm === 'none' ? { ...v, tolu: 0, toll: 0, tdec: 2, tfac: 1 } : v;
  for (const n of names) { const a = tf(want.sty[n]), c = r.sty[n] && tf(r.sty[n]); if (!c) { diff.push(n + ' 없음'); continue; } for (const k of Object.keys(a)) if (typeof a[k] === 'number' ? Math.abs(a[k] - c[k]) > 1e-9 : a[k] !== c[k]) diff.push(`${n}.${k} ${a[k]}→${c[k]}`); }
  ok(tag + ' 스타일 이름·값', !diff.length, diff.slice(0, 6).join(' / ')); ok(tag + ' 현재 스타일', r.cur === want.cur, r.cur); ok(tag + ' 치수마다 스타일', r.dims.join() === want.dims.join(), r.dims.join()); };
const T2 = async () => {
  const p = await make(), want = await info(p), t = await saveDxf(p); keep('r12.dxf', B(t)); if (process.argv[3]) { await p.evaluate(() => zoomExtents()); await p.waitForTimeout(400); await p.screenshot({ path: process.argv[3] }); }
  ok('DXF 에 표준 표·머리말·치수 스타일 이름', /\$DIMSTYLE\r\n2\r\n/.test(t) && (t.match(/\r\n0\r\nDIMSTYLE\r\n/g) || []).length === 6 && /\r\n0\r\nDIMENSION\r\n8\r\n[^\r]+\r\n2\r\n\*D1\r\n3\r\n/.test(t)); ok('쓰지 않는 기본 ISO-25 를 파일에 더하지 않음', !/ISO-25/.test(t));
  let q = await fresh('r.dxf', B(t)); same('DXF', want, q.r); const t2 = await saveDxf(q.p); q.p.context().close(); q = await fresh('r2.dxf', B(t2)); same('DXF 두 번', want, q.r); await q.p.context().close();
  // 무카 주석을 뺀 것(다른 캐드가 다시 저장한 경우)도 이름·글자 크기는 표에서 살아남음
  q = await fresh('n.dxf', B(t.replace(/^(999\r\n[^\r]*\r\n)+/, ''))); ok('주석 없이도 글자·화살표 크기 (이름은 공백만 _)', q.r.cur === '회사_표준' && q.r.sty['회사_표준'].txt === 7 && q.r.sty['회사_표준'].asz === 4 && q.r.dims.join() === want.dims.join().replace('회사 표준', '회사_표준'), q.r.cur + ' ' + q.r.dims);
  { const L = t.split('\r\n'), names = []; for (let i = 0; i + 1 < L.length; i += 2) if (L[i] === '0' && L[i + 1] === 'DIMSTYLE' && L[i + 2] === '2') names.push(L[i + 3]); names.push(L[L.indexOf('$DIMSTYLE') + 2]);
    const dec = names.map(x => x.replace(/\\U\+([0-9A-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))); ok('DXF(R12) 스타일 이름에 AutoCAD 가 못 여는 글자 없음', dec.length === 7 && dec.every(x => /^[\p{L}\p{N}$_-]{1,31}$/u.test(x)), dec.join('/')); } await q.p.context().close(); await p.context().close();
};
const hdrBlk = (p, d) => p.evaluate(async d => { const A = await import(new URL('/cad/vendor/acad-ts-3.6.0-m1.min.js?v=2', location.href).href), h = A.DwgReader.readFromStream(Uint8Array.from(atob(d), c => c.charCodeAt(0)).buffer, () => {}).header; return h.currentDimensionStyleName + '|' + h.dimensionBlockName; }, d);
const T3 = async vs => { for (const v of vs) { const p = await make(), want = await info(p), d = await saveDwg(p, v); keep(v + '.dwg', d); await p.context().close();
  let q = await fresh('r.dwg', d); same('DWG ' + v, want, q.r); ok('DWG ' + v + ' 화살촉 블록이 목록에 안 보임', !q.r.blk.length, q.r.blk.join()); { const h = await hdrBlk(q.p, d); ok('DWG ' + v + ' 머리말의 현재 화살촉 = 스타일 화살촉', h.endsWith('|_Oblique'), h); } ok('DWG ' + v + ' 새 치수', await draw(q.p) === '회사 표준');
  if (v === 'AC1027') { await q.p.evaluate(() => undo()); const d2 = await saveDwg(q.p, v); await q.p.context().close(); q = await fresh('r2.dwg', d2); same('DWG 두 번', want, q.r); ok('DWG 두 번: 블록이 늘지 않음', !q.r.blk.length, q.r.blk.join()); }
  await q.p.context().close(); } };
const T4 = async () => { // 못 쓰는 글자·긴 이름·기본만 쓰는 도면·JSON
  const p = await open(), S = { dimStyles: { 'A/B:1': { txt: 6 }, 'A_B_1': { txt: 8 }, 'ISO-25': {} }, dimStyleCur: 'A/B:1' };
  await p.evaluate(S => { doc = normDoc({ ...freshDoc(), ...S }); for (const n of Object.keys(S.dimStyles)) runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, 20], style: n }); }, S);
  const want = await info(p), t = await saveDxf(p), d = await saveDwg(p, 'AC1027'), j = await p.evaluate(() => JSON.stringify(doc));
  let q = await fresh('x.dxf', B(t)); same('특수 글자 이름 DXF', want, q.r); await q.p.context().close();
  q = await fresh('x.dwg', d); ok('특수 글자 이름 DWG (못 쓰는 글자만 _)', q.r.cur === 'A_B_1' && q.r.sty.A_B_1.txt === 6 && q.r.sty.A_B_1_2.txt === 8 && q.r.dims.join() === 'A_B_1,A_B_1_2,ISO-25', q.r.cur + ' ' + q.r.dims); await q.p.context().close();
  q = await fresh('x.json', B(j)); same('JSON', want, q.r); await q.p.context().close(); await p.context().close();
  const p2 = await open(); await draw(p2); const w2 = await info(p2), t2 = await saveDxf(p2), d2 = await saveDwg(p2, 'AC1027'); ok('기본만 쓰는 도면도 저장됨', w2.cur === 'ISO-25'); { const h = await hdrBlk(p2, d2); ok('닫고 채움이면 머리말 화살촉은 빈 값', h === 'ISO-25|', h); }
  q = await fresh('y.dxf', B(t2)); same('기본 ISO-25 DXF', w2, q.r); await q.p.context().close(); q = await fresh('y.dwg', d2); same('기본 ISO-25 DWG', w2, q.r); await q.p.context().close(); await p2.context().close();
};
const T5 = async () => { // AI: 연결 프로그램이 부르는 도구로 그리면 연 도면의 스타일로 들어감 (연결 프로그램은 흉내)
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' }, wait = new Map(); let sse = null, id = 0;
  const srv = http.createServer((q, r) => { if (q.method === 'OPTIONS') { r.writeHead(204, H); return r.end(); } if (q.url.includes('/events')) { r.writeHead(200, { ...H, 'content-type': 'text/event-stream' }); sse = r; r.write('event: hello\ndata: {"claudeCode":true,"version":"1.0.9"}\n\n'); return; }
    let t = ''; q.on('data', d => t += d); q.on('end', () => { if (q.url.includes('/reply')) { const j = JSON.parse(t); wait.get(j.id)?.(j); } r.writeHead(200, { ...H, 'content-type': 'application/json' }); r.end(JSON.stringify({ app: 'mucca-mcp', version: '1.0.9', claudeCode: true, ok: true, auth: { loggedIn: true }, claude: '2' })); }); });
  await new Promise(r => srv.listen(17337, '127.0.0.1', r)); const b2 = await chromium.launch({ args: ['--disable-web-security', '--disable-features=PrivateNetworkAccessChecks,LocalNetworkAccessChecks'] }), cx = await b2.newContext();
  await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()); await cx.addInitScript(() => localStorage.setItem('muccacad.ai.code', '123456')); const p = await cx.newPage(); await p.goto(url); for (let i = 0; i < 40 && !sse; i++) await p.waitForTimeout(250);
  const call = (tool, args = {}) => new Promise(r => { const k = 'c' + (++id); wait.set(k, r); sse.write('event: call\ndata: ' + JSON.stringify({ id: k, tool, args }) + '\n\n'); setTimeout(() => r({ ok: false, error: '응답 없음' }), 15000); });
  if (!sse) ok('AI 연결 흉내', false); else { await load(p, 'a.dxf', dxf('COMPANY', row('ISO-25', 4, 3) + row('COMPANY', 7, 4) + row('B', 5, 5), dim('COMPANY', 20)));
    const s = await call('mucca_state'); ok('AI 요약에 현재 스타일·목록', s.ok && s.result.dimStyle === 'COMPANY' && s.result.dimStyles.includes('B'), JSON.stringify(s.result && s.result.dimStyle));
    const g = await call('mucca_guide'); ok('AI 규칙에 치수 스타일 안내', g.ok && /치수 스타일은 지금 도면의 현재 스타일/.test(g.result) && /"dimStyle":"COMPANY"/.test(g.result));
    const d = await call('mucca_draw', { live: false, commands: [{ cmd: 'dim_linear', p1: [0, 0], p2: [50, 0], at: [25, 60] }, { cmd: 'dim_linear', p1: [0, 0], p2: [50, 0], at: [25, 80], style: 'B' }] }); const r = await info(p); ok('AI 치수: 말 없으면 도면 스타일, 말하면 그 스타일', d.ok && r.dims.join() === 'COMPANY,COMPANY,B', r.dims.join()); }
  await b2.close(); srv.closeAllConnections(); srv.close(); };
await Promise.all([T1(), T5(), T2(), T3(['AC1027', 'AC1032']), T3(['AC1018', 'AC1015']), T4()]);
ok('페이지 오류 0', !errs.length, [...new Set(errs)].join(' | ')); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
