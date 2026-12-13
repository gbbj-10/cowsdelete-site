// v1.10.40 출석부 시험 — 5분+명령 1번 출석 · 로그인 전에는 안 보냄 · 잔디(카우스 소거법 마크) · 랭킹 · 명령 · 30분 갱신
// node scripts/qa/attend.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0 = process.argv[2] || 'http://localhost:8765/cad/?dev=1', SHOT = process.argv[3];
const R = []; const ok = (n, c, x = '') => { console.error((c ? 'PASS ' : 'FAIL ') + n); R.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const b = await chromium.launch();
const kst = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const daysAgo = n => kst(Date.now() - n * 864e5);
async function page(logged, w = 1400, gu = false) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1 });
  const calls = [];
  await ctx.route(/coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|claude\.ai/, r => r.abort());
  await ctx.route(/supabase\.co/, async r => {
    const u = r.request().url();
    if (/\/rpc\/attend_mark/.test(u)) { const body = JSON.parse(r.request().postData() || '{}'); calls.push(['mark', body]); const n = calls.filter(c => c[0] === 'mark').length;
      return r.fulfill({ json: { ok: true, new: n === 1, streak: 4, best: 6, total: 12, month: 4, done: true, today: kst() } }); }
    if (/\/rpc\/attend_my/.test(u)) { calls.push(['my']); const marked = calls.some(c => c[0] === 'mark'); return r.fulfill({ json: { streak: marked ? 4 : 3, best: 6, total: marked ? 12 : 11, month: marked ? 4 : 3, done: marked, today: kst(), days: (marked ? [[kst(), 30]] : []).concat( [[daysAgo(1), 45], [daysAgo(2), 8], [daysAgo(3), 130], [daysAgo(10), 70], [daysAgo(40), 5], [daysAgo(41), 5]]) } }); }
    if (/\/rpc\/attend_ranking/.test(u)) { calls.push(['rank']); return r.fulfill({ json: [
      { rk: 1, nickname: '부지런소', grade: 4, streak: 21, total: 40, me: false },
      { rk: 2, nickname: '<img src=x onerror="window.__xss=1">', grade: 2, streak: 9, total: 15, me: false },
      { rk: 3, nickname: '도면장인', grade: 1, streak: 5, total: 5, me: false },
      { rk: 34, nickname: '나의닉', grade: 3, streak: 4, total: 12, me: true }] }); }
    if (/\/rpc\/points_ranking/.test(u)) { calls.push(['prank']); return r.fulfill({ json: [{ rk: 1, nickname: '점수왕', grade: 5, points: 40, me: false }, { rk: 2, nickname: '용접장인', grade: 3, points: 12, me: false }, { rk: 3, nickname: '셋째', grade: 2, points: 4, me: false }, { rk: 15, nickname: '나의닉', grade: 3, points: 3, me: true }] }); }
    if (/\/rpc\/grade_up_my/.test(u)) return r.fulfill({ json: gu ? { id: 7, old: 1, new: 2, points: 3, share: 1, copies: 0, answers: 0, attend: 12, tree_tier: 'pro', tree_bonus: 1 } : null });
    if (/\/rpc\/my_wallet/.test(u)) return r.fulfill({ json: { credits: 3, pending: 0, points: 0, grade: 2, base: 1, tree_bonus: 1, tree_tier: 'pro', tree_verified: true, next: 3, rank: 5, users: 3214, master_pct: 10, master_cut: 30, import_cost: 1, free_daily: 3, free_left: 3 } });
    if (/\/rpc\/(settle|recalc)/.test(u)) return r.fulfill({ json: null });
    if (/\/auth\/v1\/user/.test(u)) return r.fulfill({ json: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', user_metadata: {} } });
    if (/\/rest\/v1\/profiles/.test(u)) return r.fulfill({ json: [{ id: '00000000-0000-4000-8000-000000000001', nickname: '나의닉', grade: 3, points: 12 }] });
    return r.fulfill({ json: [] });
  });
  await ctx.addInitScript(logged => {
    try { sessionStorage.setItem('muccacad.news.seen', '1'); } catch (_) { }
    if (logged && window === window.top) { try {
      const b64 = o => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      const exp = Math.floor(Date.now() / 1000) + 86400 * 3;
      const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: '00000000-0000-4000-8000-000000000001', exp, role: 'authenticated', aud: 'authenticated' }) + '.sig';
      localStorage.setItem('sb-bsvefchazvkcqjslzwqy-auth-token', JSON.stringify({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 86400 * 3, expires_at: exp, user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', user_metadata: {} } }));
    } catch (_) { } }
    window.__ev = []; const t = setInterval(() => { if (window.__muccaEvt && !window.__muccaEvt.__w) { const o = window.__muccaEvt; const w = function (k, d) { window.__ev.push(d && d.cmd || k); return o.apply(this, arguments); }; Object.assign(w, o); w.__w = 1; window.__muccaEvt = w; clearInterval(t); } }, 30);
  }, logged);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.clock.install();
  await pg.goto(URL0); await pg.clock.runFor(3000);
  return { ctx, pg, calls, errs };
}
const minutes = async (pg, n) => { for (let i = 0; i < n; i++) { await pg.mouse.move(700, 600 + (i % 5)); await pg.evaluate(() => dispatchEvent(new Event('pointerdown'))); await pg.clock.fastForward(60000); await pg.clock.runFor(300); } };

/* A. 로그인 안 함 */
{
  const { ctx, pg, calls, errs } = await page(false);
  ok('A1 판 v1.10.43 이상', await pg.evaluate(() => /^v1\.10\.(4[3-9]|[5-9]\d)/.test(APP_VER)));
  const pos = await pg.evaluate(() => { const b = document.querySelector('.att-btn'); if (!b) return null; const n = b.nextElementSibling; return { next: n && n.textContent.trim(), title: b.title }; });
  ok('A2 상단 [출석] 버튼이 [문의] 앞에', pos && pos.next === '문의', JSON.stringify(pos));
  ok('A3 버튼 안내 0/5분 · 0/1번', pos && /0\/5분/.test(pos.title) && /0\/1번/.test(pos.title));
  await pg.evaluate(() => startTool('line')); await pg.keyboard.press('Escape');
  await minutes(pg, 6);
  ok('A4 로그인 안 하면 6분+명령이어도 서버에 안 보냄', !calls.some(c => c[0] === 'mark'), JSON.stringify(calls));
  const s = await pg.evaluate(() => window.__muccaAttend.state());
  ok('A5 오늘 사용 분·명령 수는 셈', s.m >= 6 && s.c >= 1, JSON.stringify(s));
  await pg.fill('#cmdIn', '출석부'); await pg.press('#cmdIn', 'Enter'); await pg.clock.runFor(1500);
  const t = await pg.evaluate(() => { const a = document.querySelector('.att'); return a ? a.textContent : ''; });
  ok('A6 명령 "출석부" → 창, 로그인 안내 + 랭킹', /로그인하면 오늘부터 출석이 기록됩니다/.test(t) && /연속 출석 랭킹/.test(t), t.slice(0, 80));
  ok('A7 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
/* B. 로그인 */
{
  const { ctx, pg, calls, errs } = await page(true);
  await pg.clock.runFor(2000);
  ok('B1 로그인하면 내 출석 불러옴 (attend_my)', calls.some(c => c[0] === 'my'));
  ok('B2 버튼에 연속 3일', await pg.evaluate(() => document.querySelector('.att-btn b').textContent === '3일'));
  await minutes(pg, 5);
  ok('B3 명령 없이 5분은 출석 안 함', !calls.some(c => c[0] === 'mark'));
  await pg.evaluate(() => startTool('circle')); await pg.keyboard.press('Escape'); await pg.clock.runFor(1500);
  const mk = calls.filter(c => c[0] === 'mark');
  ok('B4 명령 1번 → attend_mark (5분 이상·명령 1번)', mk.length === 1 && mk[0][1].p_minutes >= 5 && mk[0][1].p_cmds >= 1, JSON.stringify(mk));
  const ev = await pg.evaluate(() => window.__ev.slice());
  ok('B5 기록 ATTEND_MARK + 알림', ev.includes('ATTEND_MARK') && /오늘 출석 완료 · 연속 4일/.test(await pg.textContent('#toast')), ev.filter(e => /ATTEND/.test(e)).join(','));
  ok('B6 버튼 켜짐(마크 컬러) · 연속 4일', await pg.evaluate(() => { const b = document.querySelector('.att-btn'); return b.classList.contains('on') && b.querySelector('b').textContent === '4일'; }));
  await minutes(pg, 3);
  ok('B7 출석 뒤 30분 전에는 다시 안 보냄', calls.filter(c => c[0] === 'mark').length === 1);
  await minutes(pg, 23);
  ok('B8 30분 넘으면 분만 한 번 갱신', calls.filter(c => c[0] === 'mark').length === 2, String(calls.filter(c => c[0] === 'mark').map(c => c[1].p_minutes)));
  await pg.click('.att-btn'); await pg.clock.runFor(1500);
  const g = await pg.evaluate(() => { const a = document.querySelector('.att'); const cells = [...a.querySelectorAll('.grass .c')]; const y = cells.filter(c => c.classList.contains('y'));
    return { cells: cells.length, y: y.length, l4: y.filter(c => c.classList.contains('l4')).length, today: a.querySelector('.grass .c.t.y') ? 1 : 0, bg: y[0] ? getComputedStyle(y[0]).backgroundImage : '', stats: [...a.querySelectorAll('.stats b')].map(x => x.textContent), rows: [...a.querySelectorAll('tr.me')].length, txt: a.textContent, xss: window.__xss || 0, gap: [...a.querySelectorAll('td')].some(t => t.textContent === '…'), sl: a.querySelector('.grasswrap').scrollLeft }; });
  ok('B9 잔디 53주 칸 (371칸 안팎)', g.cells >= 365 && g.cells <= 371, g.cells);
  ok('B10 출석한 날 = 카우스 소거법 마크 (6일 + 오늘)', g.y === 7 && /attend-mark/.test(g.bg), g.y + ' ' + g.bg.slice(0, 60));
  ok('B11 120분 넘은 날 빛남(l4) 1칸 · 오늘 칸 테두리', g.l4 === 1 && g.today === 1);
  ok('B12 숫자 4칸 (연속·최고·누적·이번 달)', g.stats.length === 4 && g.stats[0] === '4일', g.stats.join(','));
  ok('B13 랭킹: 내 줄 강조(출석·점수 각 1줄) + 34위 앞 … 줄', g.rows === 2 && g.gap && /나의닉 \(나\)/.test(g.txt));
  ok('B14 닉네임은 글자로만 (XSS 없음)', g.xss === 0 && /<img src=x/.test(g.txt));
  ok('B15 오늘 출석 완료 줄', /✓ 오늘 출석 완료/.test(g.txt));
  const pt = await pg.evaluate(() => { const h = [...document.querySelectorAll('.att .rk2 h4')].map(x => x.textContent); const tables = document.querySelectorAll('.att .rk2 table'); return { h, n: tables.length, p: tables[1] ? tables[1].textContent : '' }; });
  ok('B15b 출석부: 연속 출석 랭킹 옆에 기여 점수 랭킹 (내 15위 … 줄)', pt.n === 2 && /기여 점수 랭킹/.test(pt.h[1]) && /점수왕/.test(pt.p) && /나의닉 \(나\)/.test(pt.p) && /…/.test(pt.p), JSON.stringify(pt).slice(0, 200));
  if (SHOT) { await pg.screenshot({ path: SHOT + '/attend_dlg.png' }); const box = await pg.$('.att'); if (box) await box.screenshot({ path: SHOT + '/attend_box.png' }); }
  await pg.click('.modal [data-x]'); await pg.clock.runFor(300);
  await pg.fill('#cmdIn', 'ATTEND'); await pg.press('#cmdIn', 'Enter'); await pg.clock.runFor(1200);
  ok('B16 ATTEND 명령 → 창 · ATTEND_OPEN', !!(await pg.$('.att')) && (await pg.evaluate(() => window.__ev.includes('ATTEND_OPEN'))));
  const rb = await pg.evaluate(() => { const b = document.getElementById('ribbonRank'); if (!b) return null; const r = b.getBoundingClientRect(); return { vis: !b.hidden && r.width > 0, title: b.querySelector('.h b').textContent, rows: [...b.querySelectorAll('.r')].map(x => x.textContent), right: Math.round(innerWidth - r.right), ad: !!document.getElementById('ribbonAd'), adsjs: [...document.scripts].some(x => /ads\.js/.test(x.src)), xss: window.__xss || 0 }; });
  const rb2 = await pg.evaluate(() => { const b = document.getElementById('ribbonRank'); return { ca: [...b.querySelectorAll('.ca .r')].map(x => x.textContent), cp: [...b.querySelectorAll('.cp .r')].map(x => x.textContent), cpVis: getComputedStyle(b.querySelector('.cp')).display !== 'none', w: Math.round(b.getBoundingClientRect().width) }; });
  ok('B18 리본 오른쪽 "🏆 명예의 전당" 출석 1~3위 (광고 자리 없음)', rb && rb.vis && rb.title === '🏆 명예의 전당' && rb2.ca.length === 3 && /부지런소/.test(rb2.ca[0]) && /21일/.test(rb2.ca[0]) && !rb.ad && !rb.adsjs && rb.right < 40 && rb.xss === 0, JSON.stringify(rb));
  ok('B18b 점수 1~3위도 들어 있음 (1400 폭에서는 출석만 보임)', rb2.cp.length === 3 && /점수왕/.test(rb2.cp[0]) && /40점/.test(rb2.cp[0]) && !rb2.cpVis, JSON.stringify(rb2));
  if (SHOT) await pg.screenshot({ path: SHOT + '/ribbon_rank.png', clip: { x: 700, y: 0, width: 700, height: 160 } });
  await pg.click('#ribbonRank'); await pg.clock.runFor(1200);
  ok('B19 명예의 전당 누르면 출석부', !!(await pg.$('.att')));
  await pg.click('.modal [data-x]'); await pg.clock.runFor(300);
  await pg.evaluate(() => { const c = document.querySelector('.acct .chip'); c && c.click(); }); await pg.clock.runFor(1500);
  const acc = await pg.evaluate(() => { const m = [...document.querySelectorAll('.modal')].pop(); return m ? m.textContent : ''; });
  ok('B20 내 정보: 무카트리 PRO +1단계 · 출석 5일마다 +1점 안내', /무카트리 PRO 회원 \+1단계/.test(acc) && /출석 5일마다 \+1점/.test(acc) && /기사까지 3점/.test(acc), acc.slice(0, 160));
  await pg.evaluate(() => document.querySelectorAll('.modal,.cl-sheet').forEach(x => x.remove()));
  ok('B17 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
/* C. 1280 폭에서 [AI 연결] 이 화면 안에 */
{
  const { ctx, pg, errs } = await page(true, 1280);
  await pg.clock.runFor(1500);
  const r = await pg.evaluate(() => { const a = [...document.querySelectorAll('button,a')].find(x => /AI 연결/.test(x.textContent)); const b = document.querySelector('.att-btn'); const ra = a && a.getBoundingClientRect(), rb = b && b.getBoundingClientRect(); return { ai: ra && [Math.round(ra.left), Math.round(ra.right)], att: rb && [Math.round(rb.left), Math.round(rb.right)], w: innerWidth, sw: document.documentElement.scrollWidth }; });
  ok('C1 1280 폭: [AI 연결]·[출석] 모두 화면 안, 가로 스크롤 없음', r.ai && r.ai[1] <= 1280 && r.att && r.att[1] <= 1280 && r.sw <= 1280, JSON.stringify(r));
  if (SHOT) await pg.screenshot({ path: SHOT + '/attend_top1280.png', clip: { x: 0, y: 0, width: 1280, height: 60 } });
  ok('C2 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
/* E. 1600 폭: 명예의 전당 출석 | 점수 두 줄 */
{
  const { ctx, pg, errs } = await page(true, 1600);
  await pg.clock.runFor(2500);
  const e = await pg.evaluate(() => { const b = document.getElementById('ribbonRank'); const r = b.getBoundingClientRect(); return { cp: getComputedStyle(b.querySelector('.cp')).display !== 'none', ca: getComputedStyle(b.querySelector('.ca')).display !== 'none', right: Math.round(innerWidth - r.right), sw: document.documentElement.scrollWidth, w: innerWidth }; });
  ok('E1 1600 폭: 명예의 전당에 출석·점수 두 줄 다 보임, 가로 스크롤 없음', e.cp && e.ca && e.right < 40 && e.sw <= e.w, JSON.stringify(e));
  if (SHOT) await pg.screenshot({ path: SHOT + '/ribbon_rank1600.png', clip: { x: 1000, y: 60, width: 600, height: 110 } });
  ok('E2 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
/* D. 등급 상승 팝업 */
const waitGU = async pg => { await pg.evaluate(() => { const w = document.getElementById('mnWrap'); if (w) w.remove(); }); for (let i = 0; i < 30 && !(await pg.$('#guWrap')); i++) { await pg.clock.runFor(300); await pg.waitForTimeout(100); } };
{
  const { ctx, pg, errs, calls } = await page(true, 1400, true);
  await pg.clock.runFor(3500); await waitGU(pg);
  let t = await pg.evaluate(() => { const c = document.getElementById('guCard'); return c ? c.textContent : ''; });
  ok('D1 등급 오르면 팝업: 기능사→산업기사 · 무카트리 PRO +1단계 · 출석 12일', /산업기사 달성/.test(t) && /무카트리 PRO 회원\+1단계/.test(t) && /출석 \(5일마다 1점\)12일 → 2점/.test(t) && /기능사에서 산업기사로 올랐어요/.test(t) && /오늘 보지 않기/.test(t), t.slice(0, 140) + ' calls=' + JSON.stringify(calls.map(c=>c[0])) + ' dbg=' + JSON.stringify(await pg.evaluate(() => [!!document.getElementById('mnWrap'), sessionStorage.getItem('muccacad.gradeup.seen'), localStorage.getItem('muccacad.local.gradeup.hide'), typeof window.__muccaGradeUp])));
  if (SHOT) { const c = await pg.$('#guCard'); if (c) await c.screenshot({ path: SHOT + '/gradeup.png' }); }
  ok('D1b "블록 공유를 해 보세요!" + 점수 안내 + [블록 공유하기]·[커뮤니티에 글 남기기]', /블록 공유를 해 보세요!/.test(t) && /\+1점/.test(t) && /블록 공유하기/.test(t) && /커뮤니티에 글 남기기/.test(t));
  await pg.click('#guCard .ok'); await pg.clock.runFor(300);
  ok('D2 [확인] → 닫힘, 같은 탭에서 다시 안 뜸', !(await pg.$('#guWrap')) && (await pg.evaluate(async () => { await window.__muccaGradeUp.check(); return !document.getElementById('guWrap'); })));
  await pg.evaluate(() => sessionStorage.removeItem('muccacad.gradeup.seen'));
  await pg.reload(); await pg.clock.runFor(3500); await waitGU(pg);
  ok('D3 새로 열면(2일 안) 다시 뜸', !!(await pg.$('#guWrap')));
  await pg.click('#guCard label input'); await pg.clock.runFor(300);
  const hid = await pg.evaluate(() => ({ gone: !document.getElementById('guWrap'), ls: localStorage.getItem('muccacad.local.gradeup.hide'), ev: window.__ev.filter(e => /GRADEUP/.test(e)) }));
  ok('D4 [오늘 보지 않기] 체크 → 바로 꺼짐 + 오늘 기억 + 기록', hid.gone && /:7$/.test(hid.ls || '') && hid.ev.includes('GRADEUP_HIDE'), JSON.stringify(hid));
  await pg.evaluate(() => sessionStorage.removeItem('muccacad.gradeup.seen'));
  await pg.reload(); await pg.clock.runFor(3500); await waitGU(pg);
  ok('D5 오늘은 다시 안 뜸', !(await pg.$('#guWrap')));
  ok('D6 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
  await ctx.close();
}
console.log(R.join('\n')); console.log(R.filter(r => r.startsWith('PASS')).length + '/' + R.length);
await b.close();
