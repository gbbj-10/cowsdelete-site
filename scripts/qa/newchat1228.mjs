// 결과 카드의 '새 대화' 버튼 이름 — 입력칸 옆 [새 대화](비우고 새로)와 달리 같은 요청을 바로 다시 보내므로 이름이 겹치면 안 됨 — node scripts/qa/newchat1228.mjs [url]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'; import http from 'http'; import fs from 'fs';
const URL0 = process.argv[2] || 'http://localhost:8765/cad/?dev=1&new=1', OUT = process.env.OUT || '/tmp/newchat1228'; fs.mkdirSync(OUT, { recursive: true });
let sse = null, prompts = [], newchat = 0, plan = []; const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' };
const ev = d => sse && sse.write('event: ai\ndata: ' + JSON.stringify(d) + '\n\n');
const srv = http.createServer((q, r) => { const u = q.url; if (q.method === 'OPTIONS') { r.writeHead(204, H); return r.end(); }
  if (u.includes('/events')) { r.writeHead(200, { ...H, 'content-type': 'text/event-stream' }); sse = r; r.write('event: hello\ndata: {"claudeCode":true,"version":"1.0.9"}\n\n'); return; }
  let b = ''; q.on('data', d => b += d); q.on('end', () => { const J = o => { r.writeHead(200, { ...H, 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (u.includes('/status')) return J({ app: 'mucca-mcp', version: '1.0.9', claudeCode: true }); if (u.includes('/newchat')) newchat++;
    if (u.includes('/prompt')) { prompts.push(JSON.parse(b || '{}')); J({ ok: true }); const p = plan.shift() || []; ev({ kind: 'start' }); p.forEach((d, i) => setTimeout(() => ev(d), 150 * (i + 1))); return; } J({ ok: true, auth: { loggedIn: true }, claude: '2' }); }); });
await new Promise(r => srv.listen(17337, '127.0.0.1', r));
const b = await chromium.launch({ args: ['--disable-web-security', '--disable-features=PrivateNetworkAccessChecks,LocalNetworkAccessChecks'] }); const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 }); await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|jsdelivr/, r => r.abort());
await ctx.addInitScript(() => { sessionStorage.setItem('muccacad.news.seen', '1'); localStorage.setItem('muccacad.ai.code', '123456'); });
const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.goto(URL0); await pg.waitForTimeout(6000);
await pg.evaluate(() => { for (const i of ['mnWrap', 'guWrap']) document.getElementById(i)?.remove(); document.querySelectorAll('.modal').forEach(m => m.remove()); window.__E = []; const o = window.__muccaEvt; window.__muccaEvt = (k, d) => { __E.push(d && d.cmd); return o && o(k, d); }; });
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const lay = () => pg.evaluate(() => { const R = q => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, s = R('#aiSteps'), i = R('#aiIn'), l = R('#aiLog'), b = R('.sec.ai'); return { above: !!s && s.bottom <= i.top + 1, inView: !!s && s.top >= b.top && i.bottom <= b.bottom + 1, card: s && Math.round(s.height), log: Math.round(l.height), sec: Math.round(b.height) }; });
const count = t => pg.evaluate(t => { let n = 0; const w = document.createTreeWalker(document.querySelector('.sec.ai'), 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (w.currentNode.data.includes(t) && e.getClientRects().length) n++; } return n; }, t);
const send = async t => { await pg.fill('#aiIn', t); await pg.click('#bAi'); };
ok('연결됨', await pg.evaluate(() => window.__aic && __aic.state) === 'on');
plan = [[{ kind: 'tool', name: 'mucca_draw' }, { kind: 'done', ok: true, text: '그렸습니다.' }]]; await send('사각형 그려줘'); await pg.waitForTimeout(900);
const bt = await pg.$$eval('#aiSteps .bt button', x => x.map(e => e.textContent)); ok('결과 카드 버튼 이름', bt.join('|') === '고치기|다시 보내기|새로 보내기', bt.join('|'));
const same = await pg.evaluate(() => { const n = document.getElementById('aiNew'), a = [n.textContent, n.title, n.getAttribute('aria-label')].map(s => String(s || '').split('—')[0].trim()).filter(Boolean); return [...document.querySelectorAll('#aiSteps .bt button')].some(e => a.includes(e.textContent.trim())); }); ok('입력칸 옆 [새 대화]와 이름이 겹치지 않음', !same);
const one = await pg.$$eval('#aiSteps .bt button', x => new Set(x.map(e => Math.round(e.getBoundingClientRect().top))).size); ok('버튼이 한 줄', one === 1, one + '줄'); const L1 = await lay(); ok('카드가 입력칸 위 · 80px 이하', L1.above && L1.inView && L1.card <= 80, JSON.stringify(L1));
await pg.locator('.sec.ai').screenshot({ path: OUT + '/card.png' });
prompts = []; newchat = 0; plan = [[{ kind: 'done', ok: true, text: '다시 그렸습니다.' }]]; await pg.locator('#aiSteps .bt button').nth(2).click(); await pg.waitForTimeout(900); ok('카드 버튼 → 앞 대화 잊고 같은 요청 한 번', prompts.length === 1 && newchat === 1 && /사각형 그려줘/.test(prompts[0].text), prompts.length + '/' + newchat);
prompts = []; newchat = 0; await pg.click('#aiNew'); await pg.waitForTimeout(500); ok('입력칸 옆 [새 대화] → 보내지 않고 비우기만', prompts.length === 0 && newchat === 1, prompts.length + '/' + newchat);
ok('페이지 오류 0', !errs.length, errs.join()); console.log(`\n${pass}/${pass + fail}`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
