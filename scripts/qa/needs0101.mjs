// v1.10.75 니즈 묶음(01-01): 별칭 COP·CIR · 되풀이 실패 안내 · AI별 대기 안내 · 시험 기록 분리 · 커뮤니티 검색 — node scripts/qa/needs0101.mjs [cad 주소] [그림 폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
let pass = 0, bad = 0; const ok = (n, c, d = '') => { c ? pass++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d !== '' ? ' — ' + d : '')); };
const url = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', out = process.argv[3], b = await chromium.launch(), cx = await b.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const posts = []; await cx.route(/^https?:\/\/(?!localhost)/, r => { if (/rest\/v1\/events/.test(r.request().url())) posts.push(r.request().postData()); return /supabase\.co\/rest/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }) : r.abort(); });
await cx.addInitScript(() => { const t0 = Date.now.bind(Date); window.__skew = 0; Date.now = () => t0() + window.__skew; });
const errs = []; const open = async (u = url) => { const p = await cx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 160))); await p.goto(u); await p.waitForTimeout(2500); return p; };
let p = await open();
// 1 별칭
for (const [k, t] of [['COP', 'copy'], ['cop', 'copy'], ['CIR', 'circle'], ['CO', 'copy'], ['C', 'circle']]) {
  const r = await p.evaluate(k => { const o = []; const s0 = startTool; startTool = x => { o.push(x); }; try { tool = null; handleCommandText(k); } catch (e) { o.push('ERR ' + e.message); } finally { startTool = s0; } return o.join(); }, k).catch(e => String(e).slice(0, 120)); ok(`명령 ${k} → ${t}`, r === t, r);
}
// 3·4 연결 안내
await p.waitForFunction(() => window.__muccaEvt);
const dlg = async k => { await p.evaluate(k => window.openAic(k), k); await p.waitForSelector('#aicDlg .aicTab'); await p.click(`#aicDlg .aicTab[data-e="${k}"]`); await p.waitForTimeout(200); };
const wait = () => p.evaluate(() => document.querySelector('#aicDlg .aicWait').innerText.replace(/\s+/g, ' '));
const skip = async min => { await p.evaluate(m => { window.__skew += m * 60000; }, min); await p.waitForTimeout(2600); };
const tries = () => p.evaluate(() => JSON.parse(localStorage.getItem('muccacad.aicTry') || '{}'));
await p.evaluate(() => { window.offer = () => {}; }); p.on('download', d => d.cancel().catch(() => {}));
for (const [k, btn, E, word] of [['claude', '#aicMcpb', 'CLAUDE', 'Claude 앱에서 [설치]'], ['codex', '#aicJs', 'GPT', 'GPT 연결을 기다리는 중'], ['gemini', '#aicJs', 'GEMINI', 'Gemini 연결을 기다리는 중']]) {
  await dlg(k); await p.click('#aicDlg ' + btn); await p.waitForTimeout(300); let w = await wait(); ok(`${k}: 기다리는 글`, w.includes(word) && !w.includes('여러 번'), w.slice(0, 90));
  await skip(4); w = await wait(); const own = { claude: 'mucca-cad.mcpb', codex: 'codex login', gemini: 'Gemini API 키' };
  ok(`${k}: 첫 시간 넘김은 보통 확인 목록`, w.includes('아직 연결되지') && w.includes(own[k]) && !w.includes('여러 번'), w.slice(0, 60)); ok(`${k}: 다른 AI 안내가 섞이지 않음`, k === 'claude' || !/Claude 데스크톱|\.mcpb/.test(w)); ok(`${k}: 셈 1`, (await tries())[E]?.to === 1);
  if (out && k !== 'claude') await p.screenshot({ path: `${out}/wait_${k}.png` });
  await p.click('#aicDlg ' + btn); await skip(4); w = await wait(); ok(`${k}: 두 번째 시간 넘김부터 다른 안내`, w.includes('여러 번 연결이') && w.includes('문의 게시판') && !w.includes('① '), w.slice(0, 60));
  await p.evaluate(() => document.querySelector('#aicDlg .aicAgain').scrollIntoView({ block: 'center' })); if (out) await p.screenshot({ path: `${out}/again_${k}.png` });
}
ok('되풀이 안내 기록', (await p.evaluate(() => (window.__muccaDevEvts || []).map(e => e.payload.cmd))).some(c => /^AI_AGAIN_HELP_/.test(c)));
await p.close(); p = await open(); await dlg('claude'); ok('다시 열어도 되풀이 안내가 바로 보임', (await wait()).includes('여러 번 연결이'));
await p.evaluate(() => window.__aicOnAfter()); ok('연결되면 셈을 지움', Object.keys(await tries()).length === 0);
// [다시 연결하기] 되풀이
await p.evaluate(() => localStorage.setItem('muccacad.aiPrev', JSON.stringify({ e: 'claude', t: Date.now() }))); await p.close(); p = await open(); await dlg('claude');
await p.click('#aicDlg .aicPrev button'); await p.waitForTimeout(200); ok('[다시 연결하기] 한 번은 그대로', !(await wait()).includes('여러 번')); await p.click('#aicDlg .aicPrev button'); await p.waitForTimeout(200); ok('[다시 연결하기] 두 번째부터 다른 안내', (await wait()).includes('여러 번'));
// 9 시험 기록
await p.evaluate(() => { __muccaEvt('unknown_cmd', { cmd: 'AI_TEST_A' }); __muccaEvt('error', { msg: 'x' }); __muccaEvtKeep('AI_TEST_B'); }); await p.waitForTimeout(500);
ok('localhost + dev=1 은 기록을 보내지 않음', posts.length === 0, String(posts.length)); ok('세는 것만 남음', (await p.evaluate(() => window.__muccaDevEvts.map(e => e.payload && e.payload.cmd))).includes('AI_TEST_B')); await p.close();
const u2 = new URL(url); u2.search = '?new=1'; p = await open(u2.href); await p.evaluate(() => __muccaEvt('unknown_cmd', { cmd: 'AI_TEST_C' })); await p.waitForTimeout(500); ok('dev=1 이 아니면 예전처럼 보냄', posts.some(x => /AI_TEST_C/.test(x)), String(posts.length)); await p.close();
// 6·7 커뮤니티 검색
p = await cx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 160))); const qs = []; p.on('request', r => { if (/shared_items/.test(r.url())) qs.push(decodeURIComponent(r.url())); });
await p.goto(new URL('/community/', url).href); await p.waitForTimeout(2000);
const find = async q => { qs.length = 0; await p.fill('#qIn', q); await p.press('#qIn', 'Enter'); await p.waitForTimeout(1200); return p.evaluate(() => document.body.innerText); };
for (const q of ['표재란', '표재', '표제란']) { await find(q); ok(`'${q}' 검색에 표제란 포함`, qs.some(u => /표제란/.test(u))); }
for (const [q, to] of [['신재생', '태양광'], ['솔라', '태양광'], ['DUCT', '덕트'], ['hood', '후드']]) { await find(q); ok(`'${q}' 검색에 ${to} 포함`, qs.some(u => u.includes(to))); }
for (const q of ['횡단면도', '종단면도']) { const t = await find(q); ok(`'${q}' 준비 중 안내`, /토목·구조\(.*횡단면도/.test(t)); } { const t = await find('단면도'); ok("'단면도' 는 토목 안내가 아님", !/토목·구조/.test(t)); }
ok('페이지 오류 0', !errs.length, errs.join(' | ')); console.log(`\n${pass}/${pass + bad}`); await b.close(); process.exit(bad ? 1 : 0);
