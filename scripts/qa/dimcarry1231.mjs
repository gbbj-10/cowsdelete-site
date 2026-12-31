// 마지막에 쓴 치수 스타일을 [새 도면]에서 이어 쓰기 — node scripts/qa/dimcarry1231.mjs [url] [스크린샷]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'BAD ') + n + (d !== '' ? ' — ' + d : '')); };
const url = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', b = await chromium.launch(), cx = await b.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 }), errs = [];
await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1:8)/, r => r.abort());
const open = async () => { const p = await cx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 120))); await p.goto(url); await p.waitForTimeout(3500); return p; };
let pg = await open();
const ev = (f, a) => pg.evaluate(f, a), cur = () => ev(() => { DSS(); return [doc.dimStyleCur, doc.dimStyles[doc.dimStyleCur].txt, Object.keys(doc.dimStyles).join('/')].join(); });
const neu = () => ev(() => document.getElementById('bNew').click()), wipe = () => ev(() => localStorage.removeItem('muccacad.dimstyle.last'));
const pick = n => ev(n => { const s = document.getElementById('dsCombo'); renderDsCombo(); s.value = n; s.onchange(); }, n);
const mk = (n, txt) => ev(([n, txt]) => runBatch({ cmd: 'dimstyle', name: n, from: 'ISO-25', txt }).ok, [n, txt]);
const file = (name, text) => ev(async ([name, text]) => { await openFile(new File([text], name)); await new Promise(r => setTimeout(r, 300)); }, [name, text]);
const dimTxt = () => ev(() => { const e = doc.entities.find(e => e.type === 'dim'); return e ? e.st + ',' + DS(e).txt : 'none'; });
const edit = (name, txt) => ev(([name, txt]) => { openDimStyleEdit(name); const i = document.getElementById('dse_txt'); i.value = txt; i.dispatchEvent(new Event('input', { bubbles: true })); [...i.closest('.sheet').querySelectorAll('button')].find(b => b.textContent === '확인').click(); }, [name, txt]);

// 1) 처음 쓰는 사람은 예전과 같음, AI·명령으로 만든 것은 직접 고르기 전에는 안 따라옴
await wipe(); await neu(); ok('기억이 없으면 ISO-25 만', await cur() === 'ISO-25,2.5,ISO-25', await cur());
await mk('회사표준', 7); await ev(() => runBatch({ cmd: 'dimstyle', name: '회사표준', current: true })); await neu(); ok('직접 고르지 않은 스타일은 안 따라옴', await cur() === 'ISO-25,2.5,ISO-25', await cur());
// 2) 콤보로 고르면 이어짐
await mk('회사표준', 7); await pick('회사표준'); await neu(); ok('고른 스타일이 새 도면에 이어짐', await cur() === '회사표준,7,ISO-25/회사표준', await cur());
ok('새 치수가 그 스타일로 그려짐', await ev(() => { runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, 20] }); const e = doc.entities.find(e => e.type === 'dim'); return e && e.st + ',' + DS(e).txt; }) === '회사표준,7', await dimTxt());
if (process.argv[3]) await pg.screenshot({ path: process.argv[3] });
await neu(); ok('새 도면을 또 눌러도 이어짐', (await cur()).startsWith('회사표준,7'), await cur());
// 3) 되돌리기
await ev(() => { undo(); }); ok('Ctrl+Z 로 앞 도면이 돌아옴', await dimTxt() === '회사표준,7', await dimTxt());
// 4) 다시 접속해도 이어짐 (+ 자동 저장과 섞이지 않게 새 페이지)
await pg.close(); pg = await open(); await neu(); ok('다시 접속한 뒤 새 도면', (await cur()).startsWith('회사표준,7'), await cur());
// 5) 남의 도면(JSON)을 열면 그 도면 스타일이 먼저, 새 도면에는 안 따라옴
const other = JSON.stringify({ version: 2, layers: [{ name: '0', aci: 7, lt: 'continuous', visible: true }], entities: [], nextId: 1, current: '0', dimStyles: { '남의것': { txt: 9 } }, dimStyleCur: '남의것' });
await file('a.json', other); ok('JSON 을 열면 그 도면 스타일', await cur() === '남의것,9,남의것', await cur());
await neu(); ok('남의 도면 스타일은 안 딸려 옴', (await cur()).startsWith('회사표준,7'), await cur());
// 6) DXF: 같은 이름 스타일이 있어도 파일 것이 이김
const dxf = await ev(() => { doc = normDoc({ ...freshDoc(), dimStyles: { 'ISO-25': { txt: 4 }, '회사표준': { txt: 3 } }, dimStyleCur: '회사표준' }); runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [100, 0], at: [50, 20] }); const t = exportDXF().replace(/\r\n/g, '\n'), k = '\nTABLES\n', row = (n, h) => `0\nDIMSTYLE\n2\n${n}\n140\n${h}\n`;
  return t.includes(k) ? t.replace(k, k + row('ISO-25', 4) + row('회사표준', 3)) : 'NO TABLES'; });   // 우리 DXF 저장은 스타일 표를 안 쓰므로 AutoCAD 파일처럼 표를 넣음
ok('시험 DXF 에 스타일 표가 있음', dxf.includes('DIMSTYLE'));
await neu(); await file('b.dxf', dxf); ok('DXF: 이름이 같아도 파일 스타일이 먼저', await dimTxt() === '회사표준,3', await dimTxt());
ok('DXF: 이어 쓴 스타일이 현재로 남지 않음', (await cur()).startsWith('ISO-25,2.5'), await cur());   // v1.10.69 와 같은 결과. 파일의 ISO-25 값(4)이 빈 도면의 기본 ISO-25 에 밀리는 것은 예전부터 있던 별개 문제
await ev(() => undo()); ok('DXF 연 것을 되돌리면 빈 새 도면', await ev(() => doc.entities.length) === 0 && (await cur()).startsWith('회사표준,7'), await cur());
// 이미 그리던 도면에 DXF 를 더하면 예전처럼 지금 도면 스타일이 유지됨
await ev(() => runBatch({ cmd: 'dim_linear', p1: [0, 0], p2: [50, 0], at: [25, 20] })); await file('b.dxf', dxf); ok('그리던 도면에 DXF 추가는 예전 그대로', (await cur()).startsWith('회사표준,7'), await cur());
// 7) ISO-25 자체를 고친 경우
await wipe(); await neu(); await edit('ISO-25', 5); await neu(); ok('고친 ISO-25 도 이어짐', await cur() === 'ISO-25,5,ISO-25', await cur());
await file('b.dxf', dxf); ok('고친 ISO-25(5)가 연 DXF 에 섞이지 않음 (예전과 같은 2.5)', await ev(() => doc.dimStyles['ISO-25'].txt) === 2.5, await cur());
await neu(); await edit('ISO-25', 2.5); await neu(); ok('처음 값으로 돌리면 기억이 지워짐', await cur() === 'ISO-25,2.5,ISO-25' && await ev(() => localStorage.getItem('muccacad.dimstyle.last')) === null, await cur());
// 8) ISO-25 를 고르면 기본으로
await mk('회사표준', 7); await pick('회사표준'); await neu(); await pick('ISO-25'); await neu(); ok('ISO-25 를 고르면 기본으로 돌아감', await cur() === 'ISO-25,2.5,ISO-25', await cur());
// 9) 관리자 창 [현재로 설정]
await mk('창에서', 6); await ev(() => { openDimStyle(); const w = [...document.querySelectorAll('.dsm')].pop(); [...w.querySelectorAll('.dsm-it')].find(x => x.textContent.includes('창에서')).click(); w.querySelector('[data-a=set]').click(); w.closest('.sheet').querySelector('.tbtn.primary').click(); }); await neu(); ok('관리자 창에서 정한 스타일', (await cur()).startsWith('창에서,6'), await cur());
// 10) 저장값이 깨져도 새 도면은 됨
for (const v of ['{', '{"n":"x"}', '{"n":"x","st":{"txt":"큰","arrow":"??","clrd":"a"}}']) { await ev(v => localStorage.setItem('muccacad.dimstyle.last', v), v); await neu(); ok('깨진 저장값: ' + v.slice(0, 12), /^(ISO-25|x),2\.5/.test(await cur()), await cur()); }
await wipe(); ok('페이지 오류 0', !errs.length, errs.join()); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
