// v1.10.44 계정 정보 창 · 회원 탈퇴 · 강관비계 실패 기록 시험
// node scripts/qa/account.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0 = process.argv[2] || 'http://localhost:8765/cad/?dev=1', SHOT = process.argv[3];
const R = []; const ok = (n, c, x = '') => { console.error((c ? 'PASS ' : 'FAIL ') + n); R.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1 });
const calls = [];
const UID = '00000000-0000-4000-8000-000000000001';
await ctx.route(/coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|claude\.ai|kakaocdn/, r => r.abort());
await ctx.route(/supabase\.co/, async r => {
  const u = r.request().url();
  if (/\/rpc\/my_account_summary/.test(u)) { calls.push('summary'); return r.fulfill({ json: { joined: '2026-10-22T23:36:34Z', signup: '2026-10-22T23:35:56Z', last_login: '2026-12-13T10:00:00Z', provider: 'kakao', shares: 3, shares_block: 2, shares_drawing: 1, copied_by_others: 11, likes_got: 4, imports: 7, requests: 1, answers_won: 1, posts: 2, comments: 5, qna: 1, drawings: 3, attend_total: 6 } }); }
  if (/\/rpc\/my_wallet/.test(u)) return r.fulfill({ json: { credits: 3, pending: 0, points: 12, grade: 3, base: 3, tree_bonus: 0, next: 30, rank: 2, users: 3214, master_pct: 10, master_cut: 30, import_cost: 1, free_daily: 3, free_left: 3 } });
  if (/\/rpc\/delete_my_account/.test(u)) { calls.push('delete'); return r.fulfill({ json: { ok: true, kept_items: 3 } }); }
  if (/\/auth\/v1\/logout/.test(u)) { calls.push('logout'); return r.fulfill({ status: 204, body: '' }); }
  if (/\/auth\/v1\/user/.test(u)) return r.fulfill({ json: { id: UID, aud: 'authenticated', role: 'authenticated', user_metadata: {} } });
  if (/\/rest\/v1\/profiles/.test(u)) return r.fulfill({ json: [{ id: UID, nickname: '나의닉', grade: 3, created_at: '2026-10-22T23:36:34Z' }] });
  if (/\/rpc\/(attend_ranking|points_ranking)/.test(u)) return r.fulfill({ json: [] });
  if (/\/rest\/v1\/events/.test(u)) { try { const j = JSON.parse(r.request().postData() || '{}'); calls.push('evt:' + (j.payload && j.payload.cmd || j.kind)); } catch (_) { } return r.fulfill({ status: 201, body: '' }); }
  if (/\/rpc\//.test(u)) return r.fulfill({ json: null });
  return r.fulfill({ json: [] });
});
await ctx.addInitScript(UID => {
  try { sessionStorage.setItem('muccacad.news.seen', '1'); } catch (_) { }
  if (window === window.top) { try {
    const b64 = o => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    const exp = Math.floor(Date.now() / 1000) + 86400 * 3;
    const jwt = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, exp, role: 'authenticated', aud: 'authenticated' }) + '.sig';
    localStorage.setItem('sb-bsvefchazvkcqjslzwqy-auth-token', JSON.stringify({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 86400 * 3, expires_at: exp, user: { id: UID, aud: 'authenticated', role: 'authenticated', user_metadata: {} } }));
  } catch (_) { } }
  window.__ev = []; const t = setInterval(() => { if (window.__muccaEvt && !window.__muccaEvt.__w) { const o = window.__muccaEvt; const w = function (k, d) { window.__ev.push(d && d.cmd || k); return o.apply(this, arguments); }; Object.assign(w, o); w.__w = 1; window.__muccaEvt = w; clearInterval(t); } }, 30);
}, UID);
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(URL0); await pg.waitForTimeout(3500);
await pg.evaluate(() => { const w = document.getElementById('mnWrap'); if (w) w.remove(); const g = document.getElementById('guWrap'); if (g) g.remove(); });
ok('1 판 v1.10.44 이상', await pg.evaluate(() => /^v1\.10\.(4[4-9]|[5-9]\d)/.test(APP_VER)));
await pg.click('.acct .chip'); await pg.waitForTimeout(1500);
const t = await pg.evaluate(() => { const m = [...document.querySelectorAll('.modal')].pop(); return m ? m.textContent : ''; });
ok('2 프로필 누르면 "계정 정보" 창', /계정 정보/.test(t) && /나의닉/.test(t), t.slice(0, 80));
ok('3 가입일·로그인 방식', /카카오 로그인 · 2026-10-23 가입/.test(t) && /마지막 로그인 2026-12-13/.test(t), (t.match(/카카오[^·]*·[^·]*·?[^·]*/) || [''])[0]);
ok('4 등급·점수·크레딧', /기사 · 기여 12점/.test(t) && /크레딧 3/.test(t));
const tiles = await pg.evaluate(() => [...document.querySelectorAll('.ac-stats .ac-t')].map(x => x.querySelector('span').textContent + '=' + x.querySelector('b').textContent));
ok('5 내 활동 기록 12칸 (공유한 블록 2 · 가져간 수 11 · 갤러리 글 2 · 클라우드 3/300 · 출석 6일)', tiles.length === 12 && tiles.includes('공유한 블록=2') && tiles.includes('내 공유를 가져간 수=11') && tiles.includes('갤러리 글=2') && tiles.includes('클라우드 도면=3/300') && tiles.includes('누적 출석=6일'), tiles.join(','));
ok('6 [회원 탈퇴] 버튼', !!(await pg.$('.ac-del')));
if (SHOT) { const s = await pg.$('.modal .sheet'); if (s) await s.screenshot({ path: SHOT + '/account.png' }); }
await pg.click('.ac-del'); await pg.waitForTimeout(400);
const d = await pg.evaluate(() => { const m = [...document.querySelectorAll('.modal')].pop(); return m ? m.textContent : ''; });
ok('7 탈퇴 창: 지워지는 것 / 남는 것 ("탈퇴한 회원")', /회원 탈퇴/.test(d) && /지워지는 것/.test(d) && /클라우드에 저장한 도면/.test(d) && /남는 것/.test(d) && /탈퇴한 회원/.test(d) && /공유한 블록·도면/.test(d));
if (SHOT) { const s = [...await pg.$$('.modal .sheet')].pop(); if (s) await s.screenshot({ path: SHOT + '/withdraw.png' }); }
const inp = await pg.$$('.modal .cl-in'); const last = inp[inp.length - 1];
await last.fill('틀린닉'); await pg.click('.ac-go'); await pg.waitForTimeout(500);
ok('8 닉네임이 틀리면 탈퇴 안 함', !calls.includes('delete'));
/* v1.10.48: 떠나는 이유 (선택) */
const whyN = await pg.evaluate(() => document.querySelectorAll('.modal .ac-whyb').length);
await pg.click('.modal .ac-whyb[data-k="AICONN"]'); await pg.waitForTimeout(200);
const wh = await pg.evaluate(() => { const h = [...document.querySelectorAll('.modal .ac-whyhelp')].pop(); return h && !h.hidden ? h.textContent : ''; });
ok('14 떠나는 이유 5개 · "AI 연결이 어려워서" 고르면 문의 게시판 안내', whyN === 5 && /문의 게시판/.test(wh), whyN + ' ' + wh);
await pg.evaluate(() => { window.__waitStopped = false; const o = window.__aicStopWait; window.__aicStopWait = () => { window.__waitStopped = true; o && o(); }; });
await last.fill('나의닉'); await pg.click('.ac-go'); await pg.waitForTimeout(2500);
const after = await pg.evaluate(() => ({ toast: (document.getElementById('toast') || {}).textContent || '', login: !!document.querySelector('.acct .kakao') || !!document.querySelector('[class*=gate]'), ev: window.__ev.filter(e => /ACCOUNT/.test(e)) }));
ok('9 닉네임 맞으면 delete_my_account → 로그아웃 → 완료 안내', calls.includes('delete') && /탈퇴가 완료되었습니다/.test(after.toast + await pg.evaluate(() => document.body.innerText)) && after.ev.includes('ACCOUNT_DELETE') && after.ev.includes('ACCOUNT_OPEN'), JSON.stringify({ calls, after }));
{ const ev2 = await pg.evaluate(() => ({ ev: window.__ev.slice(), st: window.__waitStopped }));
  ok('15 탈퇴 끝난 뒤 ACCOUNT_WHY_AICONN 1번 · AI 기다리기 끔', ev2.ev.filter(e => e === 'ACCOUNT_WHY_AICONN').length === 1 && ev2.st === true, JSON.stringify(ev2)); }
/* v1.10.75: dev=1 은 기록을 보내지 않으므로 dev 를 뺀 주소에서 확인 */ await pg.goto(pg.url().replace(/([?&])dev=1&?/, '$1')); await pg.waitForTimeout(3000);
await pg.evaluate(() => window.__muccaEvt('unknown_cmd', { cmd: 'AUTOSAVE_FOLDER_FAIL_NOTALLOWED' })); await pg.waitForTimeout(800);
ok('16 24자 넘는 우리 기록(AUTOSAVE_FOLDER_FAIL_NOTALLOWED)도 보냄', calls.includes('evt:AUTOSAVE_FOLDER_FAIL_NOTALLOWED'), calls.filter(c => c.startsWith('evt:')).slice(-5).join(','));
/* 강관비계 한도 실패 기록 */
await pg.evaluate(() => { try { PARTFORMS.draw('scaffold', { L: 9000, H: 7200, span: 3000, lift: 1800, type: 'double', W: 900, gap: 300, deck: 'all', rail: true, dimscale: true }, { x: 0, y: 0 }); } catch (_) { } });
const sev = await pg.evaluate(() => window.__ev.filter(e => /^SCAF_/.test(e)));
ok('10 강관비계 기둥 간격 한도 넘김 → SCAF_FAIL_RANGE_SPAN_MAX (MM 아님)', sev.includes('SCAF_FAIL_RANGE_SPAN_MAX'), JSON.stringify(sev));
/* 12-14: 다른 페이지 프로필 → /cad/?account=1 → 계정 정보 창 바로 */
{ const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push(String(e)));
  await p2.goto(URL0.replace('?dev=1', '?dev=1&account=1')); await p2.waitForTimeout(4500);
  const r = await p2.evaluate(() => ({ open: [...document.querySelectorAll('.modal')].some(m => /계정 정보/.test(m.textContent)), url: location.search }));
  ok('12 /cad/?account=1 → 계정 정보 창 바로 열림 + 주소에서 account 지움', r.open && !/account/.test(r.url), JSON.stringify(r));
  const home = URL0.replace(/\/cad\/.*$/, '/');
  await p2.goto(home); await p2.waitForTimeout(3000);
  const href = await p2.evaluate(() => { const a = document.querySelector('[data-who] a.nick'); return a ? a.getAttribute('href') : null; });
  ok('13 홈 오른쪽 위 프로필 링크 = /cad/?account=1', href === '/cad/?account=1', String(href));
  await p2.close(); }
ok('11 페이지 오류 0', errs.length === 0, errs.join(' | ').slice(0, 300));
console.log(R.join('\n')); console.log(R.filter(r => r.startsWith('PASS')).length + '/' + R.length);
await b.close();
