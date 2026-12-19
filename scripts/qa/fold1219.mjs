import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const OUT=(process.argv[2]||'/tmp')+'/';const URL0=process.argv[3]||'http://localhost:8765/cad/?dev=1&new=1';
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1600,height:900},deviceScaleFactor:2});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1');if(!localStorage.getItem('muccalab.v3mode'))localStorage.setItem('muccalab.v3mode','2d')}catch(_){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
const clean=()=>pg.evaluate(()=>{for(const id of ['mnWrap','guWrap']){const m=document.getElementById(id);m&&m.remove()}document.querySelectorAll('.modal').forEach(m=>m.remove())});
await pg.goto(URL0);await pg.waitForTimeout(5000);await clean();
const R={};const ok=(n,c,x='')=>{R[n]=c?'PASS':'FAIL '+x};
const geo=()=>pg.evaluate(()=>{const r=e=>{const x=document.querySelector(e);if(!x)return null;const b=x.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)}};return {view:r('#view'),side:r('#side'),hist:r('#hist'),rg:r('#rg-home'),fr:r('#foldRibbon'),ai:r('#bAiFocus'),fh:r('#foldHist'),cmdIn:r('#cmdIn'),fs:r('#foldSide'),title:r('.aiTitle'),cvw:document.getElementById('cv').width}});
let g0=await geo();
ok('1 화살표 3개 있음',g0.fr&&g0.fh&&g0.fs,JSON.stringify(g0));
ok('2 리본 화살표가 AI 연결 아래',g0.fr&&g0.ai&&g0.fr.y>g0.ai.y+g0.ai.h-2&&Math.abs((g0.fr.x+g0.fr.w)-(g0.ai.x+g0.ai.w))<30,JSON.stringify([g0.fr,g0.ai]));
ok('3 명령행 화살표 오른쪽 끝',g0.fh.x>g0.cmdIn.x+g0.cmdIn.w-2,JSON.stringify([g0.fh,g0.cmdIn]));
ok('4 AI 화살표가 제목 왼쪽',g0.fs.x<=g0.title.x+4,JSON.stringify([g0.fs,g0.title]));
await pg.click('#foldRibbon');await pg.click('#foldHist');await pg.click('#foldSide');await pg.waitForTimeout(400);
let g1=await geo();
ok('5 리본 접힘',!g1.rg||g1.rg.h===0,JSON.stringify(g1.rg));
ok('6 명령 기록 접힘',!g1.hist||g1.hist.h===0,JSON.stringify(g1.hist));
ok('7 AI 칸 30px 세로 탭',g1.side.w<=32&&await pg.isVisible('#sideTab'),JSON.stringify(g1.side));
ok('8 도면 넓어짐',g1.view.w>g0.view.w+200&&g1.view.h>g0.view.h+100&&g1.cvw>g0.cvw,JSON.stringify([g0.view,g1.view]));
await pg.screenshot({path:OUT+'fold_all.png'});
await pg.screenshot({path:OUT+'fold_tab.png',clip:{x:1480,y:40,width:120,height:420}});
// reload → remembered
await pg.reload();await pg.waitForTimeout(5000);await clean();
let g2=await geo();
ok('9 다시 열어도 접힌 채',(!g2.rg||g2.rg.h===0)&&(!g2.hist||g2.hist.h===0)&&g2.side.w<=32,JSON.stringify(g2));
// unfold
await pg.click('#sideTab');await pg.click('#foldHist');await pg.click('#foldRibbon');await pg.waitForTimeout(400);
let g3=await geo();
ok('10 다시 펼침',g3.side.w>200&&g3.hist.h>30&&g3.rg.h>50,JSON.stringify(g3));
ok('11 저장값 모두 0',await pg.evaluate(()=>{const s=JSON.parse(localStorage.getItem('muccacad.ui'));return !s.ribbon&&!s.hist&&!s.side}));
// tab click expands ribbon; top AI button expands side
await pg.click('#foldRibbon');await pg.click('.rtab >> nth=1');await pg.waitForTimeout(200);
ok('12 접힌 리본에서 탭 누르면 펼침',(await geo()).fr&&await pg.evaluate(()=>!document.querySelector('.ribbon').classList.contains('uiMin')));
await pg.click('#foldSide');await pg.click('#bAiFocus');await pg.waitForTimeout(300);await clean();
ok('13 상단 AI 버튼 → AI 칸 펼침',(await geo()).side.w>200);
// 3D split mode with side folded
await pg.evaluate(()=>{document.querySelector('.seg button[data-m="split"]')?.click()});await pg.waitForTimeout(1500);
await pg.click('#foldSide');await pg.waitForTimeout(400);
const g4=await geo();ok('14 2D|3D 에서도 접힘',g4.side.w<=32,JSON.stringify(g4.side));
await pg.screenshot({path:OUT+'fold_split.png'});
await pg.click('#sideTab');await pg.evaluate(()=>{document.querySelector('.seg button[data-m="2d"]')?.click()});await pg.waitForTimeout(300);
ok('15 페이지 오류 0',errs.length===0,errs.join('|').slice(0,300));
console.log(JSON.stringify(R,null,1));await b.close();
