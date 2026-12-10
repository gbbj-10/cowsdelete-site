// 자동저장(cad/autosave.js) 시험: node scripts/qa/autosave.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0=process.argv[2]||'http://localhost:8765/cad-lab/?dev=1', SHOT=process.argv[3];
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:820},deviceScaleFactor:SHOT?2:1});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.showDirectoryPicker=async()=>navigator.storage.getDirectory();
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const R=[];const ok=(n,c,x='')=>{R.push((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));};
const errs=[];
let pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(URL0);await pg.waitForTimeout(4000);
let st=await pg.textContent('#asSt').catch(()=>null);
ok('1 상태 줄 처음',st&&/자동저장 5분마다 · 이 브라우저/.test(st),st);
ok('2 첫 화면(예제)은 복구 줄 없음·저장 대기 없음',!(await pg.$('#asBar'))&&!(await pg.evaluate(()=>MUCCA_AUTOSAVE.pending())));
await pg.evaluate(()=>cad.run([{cmd:'line',from:[0,0],to:[100,0]},{cmd:'line',from:[100,0],to:[100,60]},{cmd:'line',from:[100,60],to:[0,0]}]));
ok('3 그린 뒤 저장 대기',await pg.evaluate(()=>MUCCA_AUTOSAVE.pending()));
await pg.evaluate(()=>MUCCA_AUTOSAVE.save());st=await pg.textContent('#asSt');
ok('4 저장 뒤 상태 줄 시각',/자동저장 \d\d:\d\d · 이 브라우저/.test(st),st);
ok('5 저장 뒤 대기 없음',!(await pg.evaluate(()=>MUCCA_AUTOSAVE.pending())));
let L=await pg.evaluate(()=>MUCCA_AUTOSAVE.list());ok('6 목록 1개·객체 29(예제 26+3)',L.length===1&&L[0].n===29,JSON.stringify(L.map(m=>[m.n,m.size])));
await pg.fill('#cmdIn','자동저장');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(600);
let mt=await pg.textContent('.modal.asM').catch(()=>'');
ok('7 명령 자동저장 → 창',/이 브라우저 안/.test(mt)&&/muccacad-autosave/.test(mt)&&/객체 29개/.test(mt));
// 폴더 고르기(시험은 브라우저 내부 폴더로 흉내)
await pg.click('.modal.asM >> text=폴더 고르기');await pg.waitForTimeout(800);
const f=await pg.evaluate(async()=>{const r=await navigator.storage.getDirectory();const out=[];for await(const [n,h] of r.entries())out.push(n);return out});
ok('8 폴더에 _자동저장.json',f.some(n=>/_자동저장\.json$/.test(n)),JSON.stringify(f));
st=await pg.textContent('#asSt');ok('9 상태 줄에 폴더 표시',/이 브라우저 \+ 폴더/.test(st),st);
mt=await pg.textContent('.modal.asM').catch(()=>'');ok('10 창에 폴더 파일 이름',/_자동저장\.json/.test(mt)&&/저장 중/.test(mt));
if(SHOT)await pg.screenshot({path:SHOT+'/as_panel.png'});
await pg.click('.modal.asM [data-x]');
// 첫 탭 닫기 전 하나 더 그림 → 닫을 때 저장
await pg.evaluate(()=>cad.run([{cmd:'line',from:[0,0],to:[0,80]}]));
await pg.close({runBeforeUnload:true});await new Promise(r=>setTimeout(r,1500));
// 새 탭: 빈 도면 → 복구 줄
pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(URL0);await pg.waitForTimeout(6500);
const bar=await pg.textContent('#asBar').catch(()=>null);
ok('11 새 탭 복구 줄',bar&&/저장하지 않은 도면이 있습니다/.test(bar),bar||JSON.stringify(await pg.evaluate(async()=>({n:doc.entities.length,gate:!!document.querySelector('.cl-gate'),L:(await MUCCA_AUTOSAVE.list()).map(m=>[m.sid===MUCCA_AUTOSAVE.sid,m.n,m.saved])}))));
if(!bar){console.log(R.join('\n'));await b.close();process.exit(1)}
if(SHOT)await pg.screenshot({path:SHOT+'/as_bar.png'});
await pg.click('#asBar >> text=복구');await pg.waitForTimeout(500);
const n=await pg.evaluate(()=>doc.entities.length);ok('12 복구 → 객체 수',n===30||n===29,'n='+n+(n===30?' (닫을 때 저장 포함)':' (닫을 때 저장 못 함)'));
ok('13 복구 뒤 줄 사라짐',!(await pg.$('#asBar')));
const ev=await pg.evaluate(()=>window.__ev);ok('14 기록 AUTOSAVE_OFFER·RESTORE',ev.includes('AUTOSAVE_OFFER')&&ev.includes('AUTOSAVE_RESTORE'),JSON.stringify(ev.filter(x=>/AUTO/.test(x))));
await pg.evaluate(()=>cad.undo());ok('15 Ctrl+Z 로 되돌림(예제 26)',await pg.evaluate(()=>doc.entities.length===26));
// 명령 별칭
await pg.fill('#cmdIn','AUTOSAVE');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(500);ok('16 AUTOSAVE 명령',!!(await pg.$('.modal.asM')));
if(SHOT){await pg.click('.modal.asM [data-x]');await pg.evaluate(()=>cad.run([{cmd:'line',from:[0,0],to:[50,50]}]));await pg.evaluate(()=>MUCCA_AUTOSAVE.save());await pg.screenshot({path:SHOT+'/as_status.png',clip:{x:700,y:780,width:700,height:40}})}
// 12-11: 너무 큰 도면 — 원인별 기록·안내 줄·다시 시도 안 함
await pg.evaluate(()=>cad.run([{cmd:'line',from:[0,0],to:[10,90]}]));
await pg.evaluate(()=>{window.__sc=0;const o=JSON.stringify;window.__os=o;JSON.stringify=function(x){if(x===doc){window.__sc++;throw new RangeError('Invalid string length')}return o.apply(this,arguments)}});await pg.evaluate(()=>MUCCA_AUTOSAVE.save());await pg.waitForTimeout(300);
const big=await pg.textContent('#asBig').catch(()=>null);ok('18 큰 도면 안내 줄',big&&/자동저장 안 됨/.test(big),big);
await pg.evaluate(()=>MUCCA_AUTOSAVE.save());const sc=await pg.evaluate(()=>window.__sc);ok('19 같은 도면 다시 변환 안 함',sc===1,'stringify '+sc+'회');
const ev2=await pg.evaluate(()=>window.__ev);ok('20 기록 AUTOSAVE_SKIP_BIG_STR',ev2.includes('AUTOSAVE_SKIP_BIG_STR'),JSON.stringify(ev2.filter(x=>/SKIP/.test(x))));
if(SHOT)await pg.screenshot({path:SHOT+'/as_big.png'});
await pg.evaluate(()=>{JSON.stringify=window.__os});
// 복구 줄 [닫기] 하면 다시 안 뜸
{const p3=await ctx.newPage();p3.on('pageerror',e=>errs.push(String(e)));await p3.goto(URL0);await p3.waitForTimeout(6500);
 const had=!!(await p3.$('#asBar'));if(had)await p3.click('#asBar >> text=닫기');await p3.waitForTimeout(400);await p3.close();
 const p4=await ctx.newPage();p4.on('pageerror',e=>errs.push(String(e)));await p4.goto(URL0);await p4.waitForTimeout(6500);
 ok('21 [닫기] 한 작업은 다시 안 뜸',had&&!(await p4.$('#asBar')),'처음 줄 '+had);await p4.close();}
ok('17 페이지 오류 0',errs.length===0,errs.join(' | ').slice(0,300));
console.log(R.join('\n'));await b.close();
