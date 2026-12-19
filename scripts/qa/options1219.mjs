import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const OUT=(process.argv[2]||'/tmp')+'/';
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:2});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1');localStorage.setItem('muccalab.v3mode','2d')}catch(_){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto('http://localhost:8765/cad/?dev=1&new=1');await pg.waitForTimeout(5000);
await pg.evaluate(()=>{for(const id of ['mnWrap','guWrap']){const m=document.getElementById(id);m&&m.remove()}document.querySelectorAll('.modal').forEach(m=>m.remove())});
const R={};const ok=(n,c,x='')=>{R[n]=c?'PASS':'FAIL '+x};
ok('0 연결없이도 문구 없음',!(await pg.content()).includes('연결 없이도'));
// gear
await pg.click('#tOpt');await pg.waitForTimeout(400);
let st=await pg.evaluate(()=>({t:[...document.querySelectorAll('.opTabs button')].map(b=>b.textContent),sel:document.querySelector('.opTabs [aria-selected=true]')?.textContent,title:document.querySelector('.opModal header span')?.textContent}));
ok('1 톱니 → 옵션 창 · 탭 5개',st.title==='옵션 (OPTIONS)'&&st.t.length===5&&st.sel==='화면표시',JSON.stringify(st));
await pg.screenshot({path:OUT+'opt_disp.png',clip:await pg.evaluate(()=>{const r=document.querySelector('.opModal .sheet').getBoundingClientRect();return {x:r.x-4,y:r.y-4,width:r.width+8,height:r.height+8}})});
// set cursor size 5
await pg.fill('.opPane:not([hidden]) input[type=number]','5');await pg.press('.opPane:not([hidden]) input[type=number]','Tab');
st=await pg.evaluate(()=>({v:window.__cursorSize,ls:localStorage.getItem('muccacad.cursorsize'),L:xhL()}));
ok('2 십자선 5% 저장·길이',st.v===5&&st.ls==='5'&&st.L<100,JSON.stringify(st));
// cancel reverts
await pg.click('.opModal .foot button:has-text("취소")');await pg.waitForTimeout(200);
st=await pg.evaluate(()=>({v:window.__cursorSize,m:!!document.querySelector('.opModal')}));
ok('3 취소 → 되돌림',st.v===100&&!st.m,JSON.stringify(st));
// OP command, set 5 then OK
await pg.focus('#cmd').catch(()=>{});
await pg.evaluate(()=>startTool('options'));await pg.waitForTimeout(300);
await pg.fill('.opPane:not([hidden]) input[type=number]','5');await pg.press('.opPane:not([hidden]) input[type=number]','Tab');
await pg.click('.opModal .foot button:has-text("확인")');
// draw cursor screenshot with line tool
await pg.evaluate(()=>startTool('line'));await pg.mouse.move(700,420);await pg.mouse.move(720,430);await pg.waitForTimeout(300);
await pg.screenshot({path:OUT+'cursor5.png',clip:{x:560,y:300,width:320,height:260}});
// reopen, other tabs
await pg.keyboard.press('Escape');await pg.evaluate(()=>startTool('options'));await pg.waitForTimeout(300);
for(const [k,f] of [['열기 및 저장','opt_save.png'],['제도','opt_draft.png'],['선택','opt_sel.png'],['사용자 기본 설정','opt_user.png']]){await pg.click(`.opTabs button:has-text("${k}")`);await pg.waitForTimeout(150);
  await pg.screenshot({path:OUT+f,clip:await pg.evaluate(()=>{const r=document.querySelector('.opModal .sheet').getBoundingClientRect();return {x:r.x-4,y:r.y-4,width:r.width+8,height:r.height+8}})})}
await pg.click('.opTabs button:has-text("열기 및 저장")');
await pg.fill('.opPane:not([hidden]) input[type=number]','10');await pg.press('.opPane:not([hidden]) input[type=number]','Tab');
st=await pg.evaluate(()=>({ls:localStorage.getItem('muccacad.autosaveMin'),txt:[...document.querySelectorAll('.status *')].map(e=>e.textContent).find(t=>/자동저장/.test(t))||''}));
ok('4 자동저장 10분',st.ls==='10'&&/10분/.test(st.txt),JSON.stringify(st));
await pg.click('.opTabs button:has-text("선택")');
await pg.evaluate(()=>{const ins=document.querySelectorAll('.opPane:not([hidden]) input[type=number]');ins[1].value='9';ins[1].dispatchEvent(new Event('change'))});
st=await pg.evaluate(()=>({g:window.__gripSize,h:gH()}));ok('5 그립 9',st.g===9&&st.h===8.5,JSON.stringify(st));
await pg.click('.opTabs button:has-text("제도")');
await pg.evaluate(()=>{const c=document.querySelector('.opPane:not([hidden]) input[type=checkbox]');c.checked=false;c.dispatchEvent(new Event('change'))});
st=await pg.evaluate(()=>window.__snapMark);ok('6 표식기 끔',st===false);
await pg.click('.opModal .foot button:has-text("무카 기본값으로")');
st=await pg.evaluate(()=>optGet());ok('7 무카 기본값',st.cursorSize===100&&st.gripSize===5&&st.snapMark===true&&st.asMin===5,JSON.stringify(st));
await pg.click('.opModal .foot button:has-text("확인")');
// command line CURSORSIZE
await pg.evaluate(()=>{handleCommandText('CURSORSIZE')});await pg.evaluate(()=>handleCommandText('25'));
st=await pg.evaluate(()=>window.__cursorSize);ok('8 CURSORSIZE 명령',st===25,String(st));
await pg.evaluate(()=>{handleCommandText('CURSORSIZE');handleCommandText('100')});
// gear position at far right
st=await pg.evaluate(()=>{const g=document.getElementById('tOpt').getBoundingClientRect(),bar=document.querySelector('.status').getBoundingClientRect();return bar.right-g.right});
ok('9 톱니 오른쪽 끝',st<20,String(st));
await pg.screenshot({path:OUT+'statusbar.png',clip:{x:900,y:830,width:540,height:30}});
ok('10 페이지 오류 0',errs.length===0,errs.join('|').slice(0,300));
console.log(JSON.stringify(R,null,1));await b.close();
