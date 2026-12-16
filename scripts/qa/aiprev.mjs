// v1.10.46 AI 연결 창 — 예전에 연결됐던 브라우저에 "무엇만 다시 하면 되는지" 한 줄 (문의 60)
// node scripts/qa/aiprev.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1', SHOT=process.argv[3];
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900},deviceScaleFactor:SHOT?2:1});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337|claude\.ai/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x&&!c?' — '+x:''));R.push(c)};
const errs=[];const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(URL0);await pg.waitForTimeout(2500);
await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove()});
const prev=()=>pg.evaluate(()=>{const p=document.querySelector('#aicDlg .aicPrev');return p&&!p.hidden?p.textContent:''});
const close=async()=>{await pg.click('#aicDlg [data-x]');await pg.waitForTimeout(200)};
ok('1 판 v1.10.46 이상',await pg.evaluate(()=>/^v1\.10\.(4[6-9]|[5-9]\d)/.test(APP_VER)));
await pg.evaluate(()=>{localStorage.removeItem('muccacad.aiPrev');openAic('codex')});await pg.waitForTimeout(300);
ok('2 기록 없으면 안내 없음',(await prev())==='');
await close();
await pg.evaluate(()=>{localStorage.setItem('muccacad.aiPrev',JSON.stringify({e:'codex',t:new Date(2026,11,13,22,26).getTime()}));openAic('codex')});await pg.waitForTimeout(300);
let t=await prev();
ok('3 GPT 로 연결했던 브라우저 → "예전에(12월 13일) GPT 로 연결" + ③ 한 줄',/예전에\(12월 13일\) GPT 로 연결/.test(t)&&/GPT 탭 ③의 명령 한 줄/.test(t),t);
if(SHOT)await pg.locator('#aicDlg').screenshot({path:SHOT+'/aiprev_gpt.png'});
ok('4 안내는 상태 줄 바로 아래',await pg.evaluate(()=>document.querySelector('#aicDlg .aicStat').nextElementSibling.classList.contains('aicPrev')));
await pg.evaluate(()=>{const b=[...document.querySelectorAll('#aicDlg .aicTab')].find(x=>x.dataset.e==='claude');b&&b.click()});await pg.waitForTimeout(300);
ok('5 다른 탭으로 바꿔도 안내 한 줄만',await pg.evaluate(()=>document.querySelectorAll('#aicDlg .aicPrev').length)===1&&/GPT 로 연결/.test(await prev()));
ok('6 기록 AI_PREV_HINT_GPT 한 번',(await pg.evaluate(()=>window.__ev)).filter(e=>e==='AI_PREV_HINT_GPT').length===1,JSON.stringify(await pg.evaluate(()=>window.__ev)));
await close();
await pg.evaluate(()=>{localStorage.setItem('muccacad.aiPrev',JSON.stringify({e:'claude',t:Date.now()}));openAic('claude')});await pg.waitForTimeout(300);
t=await prev();ok('7 Claude 로 연결했던 브라우저 → [다시 연결하기] (v1.10.48)',/Claude(\(클로드\))? 로 연결(하셨어요|돼 있었어요)/.test(t)&&/다시 연결하기/.test(t),t);
await close();
await pg.evaluate(()=>{localStorage.setItem('muccacad.aiPrev','{망가진값');openAic('codex')});await pg.waitForTimeout(300);
ok('8 망가진 기록이어도 오류 없이 안내 없음',(await prev())==='');
ok('9 페이지 오류 0',errs.length===0,errs.join(' | '));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();process.exit(R.every(Boolean)?0:1);
