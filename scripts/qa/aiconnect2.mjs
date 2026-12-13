// v1.10.39 AI 연결 — 3분 뒤에도 계속 기다리기·확인할 것 안내·늦은 연결 기록·창 닫은 단계 기록·0번 먼저 (요청서 mcpb설치단계멈춤 12-12)
// node scripts/qa/aiconnect2.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1', SHOT=process.argv[3];
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900},deviceScaleFactor:SHOT?2:1});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|claude\.ai/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n);R.push((c?'PASS ':'FAIL ')+n+(x?' — '+x:''))};
const errs=[];const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
await pg.clock.install();
await pg.goto(URL0);await pg.clock.runFor(4000);
/* 긴 시간은 1분씩 건너뛰기 (runFor 는 화면 그리기까지 모두 돌려 느림) */
const skip=async ms=>{for(let t=0;t<ms;t+=60000){await pg.clock.fastForward(Math.min(60000,ms-t));await pg.clock.runFor(2100)}};
const ev=()=>pg.evaluate(()=>window.__ev.slice());
const waitTxt=()=>pg.evaluate(()=>{const w=document.querySelector('#aicDlg .aicWait');return w?w.textContent:''});
const ls=()=>pg.evaluate(()=>{try{return JSON.parse(localStorage.getItem('muccacad.aicdl')||'null')}catch(_){return 'x'}});
ok('1 판 v1.10.39 이상',await pg.evaluate(()=>/^v1\.10\.(39|[4-9]\d)/.test(APP_VER)));
ok('2 창 닫기 기록 함수 __muccaEvtKeep 있음',await pg.evaluate(()=>typeof window.__muccaEvtKeep==='function'));
// 3) 아무것도 안 누르고 닫기
await pg.evaluate(()=>openAic('claude'));await pg.clock.runFor(300);
ok('3 1번에 "0번을 먼저" 안내',/0번\(앱 설치·로그인\)을 먼저/.test(await pg.textContent('#aicDlg')));
await pg.evaluate(()=>openAic('claude'));await pg.clock.runFor(300);
ok('4 창 다시 열기는 닫기로 안 셈',!(await ev()).some(e=>/AI_DLG_CLOSE/.test(e)));
await pg.click('#aicDlg [data-x]');await pg.clock.runFor(300);
ok('5 아무것도 안 누르고 닫기 → AI_DLG_CLOSE_NONE',(await ev()).includes('AI_DLG_CLOSE_NONE'),(await ev()).filter(e=>/CLOSE/.test(e)).join(','));
// 6) 앱 받기 → 연결 파일 받기 (E·I 모양)
await pg.evaluate(()=>openAic('claude'));await pg.clock.runFor(300);
await pg.evaluate(()=>{const a=[...document.querySelectorAll('#aicDlg a')].find(x=>/데스크톱 앱 받기/.test(x.textContent));a.addEventListener('click',e=>e.preventDefault(),{once:true});a.click()});
await pg.click('#aicMcpb');await pg.clock.runFor(2500);
ok('6 앱을 막 받았으면 "앱 설치·로그인을 먼저 끝내세요"',/앱 설치·로그인을 먼저 끝내세요/.test(await waitTxt()),await waitTxt());
let v=await ls();ok('7 받은 시각 기억 (to=0)',v&&v.to===0&&v.e==='CLAUDE',JSON.stringify(v));
if(SHOT){await pg.locator('#aicDlg .aicWait').scrollIntoViewIfNeeded();await pg.screenshot({path:SHOT+'/aic_appfirst.png'})}
// 8) 3분 지남
await skip(3*60*1000);
let wt=await waitTxt();
ok('8 3분: "아직 연결되지 않았어요 — 그대로 두세요" + 확인할 것 ①~④',/아직 연결되지 않았어요/.test(wt)&&/그대로 두세요/.test(wt)&&/완전히 껐다/.test(wt)&&/\[설치\]/.test(wt),wt.slice(0,80));
ok('9 AI_WAIT_TIMEOUT_CLAUDE 1번',(await ev()).filter(e=>e==='AI_WAIT_TIMEOUT_CLAUDE').length===1);
v=await ls();ok('10 기억에 시간초과 표시 (to=1)',v&&v.to===1);
if(SHOT){await pg.locator('#aicDlg .aicWait').scrollIntoViewIfNeeded();await pg.screenshot({path:SHOT+'/aic_timeout.png'})}
// 11) 20분: 계속 기다림 (예전엔 15분에 멈춤)
await skip(17*60*1000);
ok('11 20분에도 계속 기다림',await pg.evaluate(()=>!!window.__aic.waiting));
// 12) 31분: 멈추고 [다시 기다리기]
await skip(11*60*1000);
wt=await waitTxt();
ok('12 30분 넘으면 멈춤 + [다시 기다리기]',await pg.evaluate(()=>!window.__aic.waiting&&!!document.querySelector('#aicDlg [data-rewait]')),wt.slice(0,60));
await pg.click('#aicDlg [data-rewait]');await pg.clock.runFor(2500);
ok('13 [다시 기다리기] → 다시 기다림, 시간초과 기록은 그대로 1번',await pg.evaluate(()=>!!window.__aic.waiting)&&(await ev()).filter(e=>/AI_WAIT_TIMEOUT/.test(e)).length===1);
// 14) 늦게 연결됨 → 받은 뒤 걸린 분
ok('14 setState(on) 이 늦은 연결 기록을 부름',await pg.evaluate(()=>/__aicOnAfter/.test(document.documentElement.innerHTML)));
await pg.evaluate(()=>window.__aicOnAfter());
const late=(await ev()).find(e=>/^AI_ON_AFTER_TIMEOUT_/.test(e));
ok('15 AI_ON_AFTER_TIMEOUT_<분> (약 31분)',!!late&&+late.split('_').pop()>=30&&+late.split('_').pop()<=33,late);
ok('16 기록 뒤 기억 지움 (두 번 안 셈)',(await ls())===null);
// 17) 3분 지난 뒤 창 닫기
await pg.click('#aicDlg [data-x]');await pg.clock.runFor(300);
ok('17 시간초과 뒤 닫기 → AI_DLG_CLOSE_TIMEOUT',(await ev()).includes('AI_DLG_CLOSE_TIMEOUT'),(await ev()).filter(e=>/CLOSE/.test(e)).join(','));
// 18) 3분 안에 연결된 사람은 늦은 연결 기록 없음
await pg.evaluate(()=>{localStorage.setItem('muccacad.aicdl',JSON.stringify({t:Date.now()-60000,to:0,e:'CLAUDE'}));window.__ev=window.__ev.filter(e=>!/AFTER/.test(e));window.__aicOnAfter()});
ok('18 3분 안 연결은 기록 안 함',!(await ev()).some(e=>/AFTER/.test(e))&&(await ls())===null);
// 19) GPT 받고 기다리는 중 탭 닫기 → AI_PAGE_CLOSE_JS (keepalive)
await pg.evaluate(()=>{window.__keep=[];window.__muccaEvtKeep=c=>window.__keep.push(c)});
await pg.evaluate(()=>openAic('codex'));await pg.clock.runFor(300);
await pg.click('#aicJs');await pg.clock.runFor(2500);
await pg.evaluate(()=>dispatchEvent(new Event('pagehide')));
ok('19 받고 기다리다 탭 닫기 → AI_PAGE_CLOSE_JS',(await pg.evaluate(()=>window.__keep)).includes('AI_PAGE_CLOSE_JS'),JSON.stringify(await pg.evaluate(()=>window.__keep)));
await pg.evaluate(()=>{document.visibilityState;window.__keep=[]});
// 20) GPT 3분 → GPT용 확인할 것
await skip(3*60*1000+2000);wt=await waitTxt();
ok('20 GPT 3분: 검은 창 확인할 것',/아직 연결되지 않았어요/.test(wt)&&/검은 창/.test(wt)&&/node -v/.test(wt),wt.slice(0,60));
ok('21 페이지 오류 0',errs.length===0,errs.join(' | ').slice(0,300));
console.log(R.join('\n'));console.log(R.filter(r=>r.startsWith('PASS')).length+'/'+R.length);
await b.close();
