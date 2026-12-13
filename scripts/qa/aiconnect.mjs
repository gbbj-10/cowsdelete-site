// AI 연결 창 받기 기록·대기 시간초과 기록·2번 안내·STRECH·휠 확대 시험 (v1.10.38)
// node scripts/qa/aiconnect.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1', SHOT=process.argv[3];
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:860},deviceScaleFactor:SHOT?2:1,acceptDownloads:true});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.__ev=[];window.__blobs=[];const _c=URL.createObjectURL;URL.createObjectURL=function(x){try{window.__blobs.push(x&&x.size)}catch(_){}return _c.apply(this,arguments)};const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const R=[];const ok=(n,c,x='')=>R.push((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));
const errs=[];const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
await pg.clock.install();
await pg.goto(URL0);await pg.clock.runFor(4000);
ok('1 판 v1.10.38 이상',await pg.evaluate(()=>typeof APP_VER!=='undefined'&&/^v1\.10\.(3[89]|[4-9]\d)/.test(APP_VER)));
await pg.evaluate(()=>openAic('claude'));await pg.clock.runFor(500);
const txt=await pg.textContent('body');
ok('2 Claude 2번에 "창이 안 뜨면 앱 켜져 있는지" 안내',/더블클릭해도 아무 창이 안 뜨면/.test(txt)&&/켜져 있는지/.test(txt));
if(SHOT){await pg.clock.runFor(300);const box=await pg.$('#aicMcpb');if(box)await box.scrollIntoViewIfNeeded();await pg.screenshot({path:SHOT+'/aic_claude.png'})}
const dlP=pg.waitForEvent('download',{timeout:5000}).catch(()=>null);
await pg.click('#aicMcpb');const dl=await dlP;
/* 파일 저장은 dl.save(저장 창) 경로라 머리 없는 브라우저에서는 끝나지 않음 — 받기 코드는 그대로이고 여기서는 기록만 확인 */
let ev=await pg.evaluate(()=>window.__ev.slice());
ok('4 기록 AI_MCPB_DL',ev.includes('AI_MCPB_DL'),ev.join(','));
ok('5 아직 시간초과 기록 없음',!ev.some(e=>/AI_WAIT_TIMEOUT/.test(e)));
await pg.clock.runFor(2*60*1000);ev=await pg.evaluate(()=>window.__ev.slice());
ok('6 2분: 시간초과 아직 없음',!ev.some(e=>/AI_WAIT_TIMEOUT/.test(e)));
await pg.clock.runFor(70*1000);ev=await pg.evaluate(()=>window.__ev.slice());
ok('7 3분 넘으면 AI_WAIT_TIMEOUT_CLAUDE 1번',ev.filter(e=>e==='AI_WAIT_TIMEOUT_CLAUDE').length===1,ev.filter(e=>/WAIT/.test(e)).join(','));
await pg.clock.runFor(5*60*1000);ev=await pg.evaluate(()=>window.__ev.slice());
ok('8 더 기다려도 1번만',ev.filter(e=>/AI_WAIT_TIMEOUT/.test(e)).length===1);
// GPT 탭 .js 받기
await pg.evaluate(()=>openAic('codex'));await pg.clock.runFor(500);
const dl2P=pg.waitForEvent('download',{timeout:5000}).catch(()=>null);
await pg.click('#aicJs');const dl2=await dl2P;
ev=await pg.evaluate(()=>window.__ev.slice());
ok('9 GPT 탭 연결 프로그램 받기 → AI_JS_DL',ev.includes('AI_JS_DL'));
await pg.clock.runFor(3*60*1000+5000);ev=await pg.evaluate(()=>window.__ev.slice());
ok('10 GPT 3분 → AI_WAIT_TIMEOUT_GPT',ev.includes('AI_WAIT_TIMEOUT_GPT'),ev.filter(e=>/WAIT/.test(e)).join(','));
await pg.keyboard.press('Escape');await pg.clock.runFor(300);
await pg.evaluate(()=>{document.querySelectorAll('.modal,.dlg').forEach(d=>{const x=d.querySelector('[data-x],.x,button');});});
// STRECH 별칭
ok('11 STRECH → stretch 별칭',await pg.evaluate(()=>ALIAS.STRECH==='stretch'));
// 휠 확대: 픽셀 단위 / 줄 단위 같은 속도
const z=await pg.evaluate(()=>{const cvs=document.querySelector('canvas');const r=cvs.getBoundingClientRect();
  const f=(dy,mode)=>{const s0=view.s;cvs.dispatchEvent(new WheelEvent('wheel',{deltaY:dy,deltaMode:mode,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));const k=view.s/s0;view.s=s0;return k};
  return {px:f(-100,0),line:f(-100/16,1),pinch:(()=>{const s0=view.s;cvs.dispatchEvent(new WheelEvent('wheel',{deltaY:-10,ctrlKey:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));const k=view.s/s0;view.s=s0;return k})()}});
ok('12 휠 확대: 줄 단위도 픽셀과 같은 배율',Math.abs(z.px-z.line)<1e-6&&z.px>1.1,JSON.stringify(z));
ok('13 핀치(ctrl+휠) 확대',z.pinch>1.05);
ok('14 페이지 오류 0',errs.length===0,errs.join(' | ').slice(0,300));
console.log(R.join('\n'));console.log(R.filter(r=>r.startsWith('PASS')).length+'/'+R.length);
await b.close();
