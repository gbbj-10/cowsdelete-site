// v1.10.65 — Connection closed 두 번 끊김: 연결 프로그램 1.0.9 미만이면 [새 연결 파일 받기], 1.0.9 이면 예전 안내 · 받는 파일이 1.0.9
// node scripts/qa/lost1228.mjs [주소] [스크린샷폴더]   (17337 포트를 쓰므로 다른 가짜 연결 시험과 동시에 돌리지 않음)
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'; import http from 'http';
const URL0 = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', OUT = process.argv[3];
let ver = '1.0.8', sse = null, prompts = 0; const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' };
const LOST = '무카 CAD 연결(mucca MCP 서버)이 "Connection closed" 오류로 끊어졌습니다.', ev = d => sse && sse.write('event: ai\ndata: ' + JSON.stringify(d) + '\n\n');
const srv = http.createServer((q, r) => { const u = q.url; if (q.method === 'OPTIONS') { r.writeHead(204, H); return r.end(); }
  if (u.includes('/events')) { r.writeHead(200, { ...H, 'content-type': 'text/event-stream' }); sse = r; r.write('event: hello\ndata: ' + JSON.stringify({ claudeCode: true, version: ver }) + '\n\n'); return; }
  q.resume(); q.on('end', () => { r.writeHead(200, { ...H, 'content-type': 'application/json' }); r.end(JSON.stringify(u.includes('/status') ? { app: 'mucca-mcp', version: ver, claudeCode: true } : { ok: true, auth: { loggedIn: true } }));
    if (u.includes('/prompt')) { prompts++; ev({ kind: 'start' }); setTimeout(() => ev({ kind: 'done', ok: true, text: LOST }), 150); } }); });
await new Promise(r => srv.listen(17337, '127.0.0.1', r));
let bad = 0, n = 0; const ok = (t, c, d = '') => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ args: ['--disable-web-security', '--disable-features=PrivateNetworkAccessChecks,LocalNetworkAccessChecks'] });
for (ver of ['1.0.8', '1.0.9']) {
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2, acceptDownloads: true }); await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|jsdelivr/, r => r.abort());
  await ctx.addInitScript(() => { sessionStorage.setItem('muccacad.news.seen', '1'); localStorage.setItem('muccacad.ai.code', '123456');
    /* 저장 창은 머리 없는 브라우저에서 끝나지 않으므로 만들어진 파일 내용만 가로채 확인 */ window.__bl = []; const c = URL.createObjectURL; URL.createObjectURL = function (x) { __bl.push(x); return c.apply(this, arguments); }; window.showSaveFilePicker = async o => ({ name: o && o.suggestedName, createWritable: async () => ({ write: async x => { __bl.push(x); }, close: async () => {} }) }); });
  const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.goto(URL0); await pg.waitForTimeout(5000);
  await pg.evaluate(() => { for (const i of ['mnWrap', 'guWrap']) document.getElementById(i)?.remove(); document.querySelectorAll('.modal').forEach(m => m.remove()); window.__E = []; const o = window.__muccaEvt; window.__muccaEvt = (k, d) => { __E.push(d && d.cmd); return o && o(k, d); }; });
  prompts = 0; await pg.fill('#aiIn', '사각형 그려줘'); await pg.click('#bAi'); await pg.waitForTimeout(4500);
  const s = await pg.evaluate(() => { const v = e => !!e && e.getClientRects().length > 0; return { upd: v(document.getElementById('aiUpdBtn')), old: v(document.getElementById('aiPlanHelp')), txt: document.querySelector('.sec.ai').innerText, ev: __E }; });
  ok(ver + ' 한 번 재시도 뒤 멈춤', prompts === 2, String(prompts));
  if (OUT) await pg.screenshot({ path: OUT + '/lost_' + ver + '.png' });
  if (ver === '1.0.8') {
    ok('1.0.8 → [새 연결 파일 받기] 보임', s.upd && !s.old); ok('1.0.8 → v1.0.9 에서 고친 문제라고 안내', /v1\.0\.9 에서 고친 문제입니다 \(지금 v1\.0\.8\)/.test(s.txt)); ok('기록 LOST2·LOST_UPD', s.ev.includes('AI_TOOL_LOST2_CLAUDE') && s.ev.includes('AI_TOOL_LOST_UPD'));
    await pg.click('#aiUpdBtn'); await pg.waitForTimeout(2500);
    const f = await pg.evaluate(async () => { for (const x of __bl.reverse()) { if (!(x instanceof Blob) || x.size < 20000) continue; const u = new Uint8Array(await x.arrayBuffer()); if (u[0] === 80 && u[1] === 75) return { n: x.size, s: new TextDecoder().decode(u) }; } return null; });
    ok('받은 연결 파일(.mcpb) 안의 프로그램이 v1.0.9', !!f && /"version":\s*"1\.0\.9"/.test(f.s) && f.s.includes('연결 프로그램  v1.0.9'), f ? f.n + ' bytes' : '파일 없음');
  } else ok('1.0.9 → 받기 단추 없이 예전 안내(완전히 종료)', !s.upd && s.old && /완전히 종료/.test(s.txt));
  ok(ver + ' 페이지 오류 0', !errs.length, errs.join()); await ctx.close();
}
console.log(`${n - bad}/${n}`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
