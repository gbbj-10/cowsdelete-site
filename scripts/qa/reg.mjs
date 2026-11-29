import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL=process.argv[2];const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1500,height:900}});
const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.route(/supabase\.co/,r=>r.abort());await pg.route(/fonts\.g|googlesyndication|doubleclick/,r=>r.abort());
await pg.goto(URL,{waitUntil:'load'});await pg.waitForTimeout(3000);
const res={};
res.ver=await pg.evaluate(()=>typeof APP_VER!=='undefined'?APP_VER:null);
await pg.evaluate(()=>{doc.entities.length=0;changed&&changed()});
const cv=await pg.$('canvas');const bb=await cv.boundingBox();const cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;
const cmd=async t=>{await pg.fill('#cmdIn',t);await pg.press('#cmdIn','Enter');await pg.waitForTimeout(250)};
const clk=async(x,y)=>{await pg.mouse.click(cx+x,cy+y);await pg.waitForTimeout(150)};
await cmd('L');await clk(-200,0);await clk(-100,0);await pg.keyboard.press('Escape');
await cmd('C');await clk(0,0);await clk(40,0);
await cmd('REC');await clk(100,-50);await clk(200,50);
res.drawn=await pg.evaluate(()=>{const o={};for(const e of doc.entities)o[e.type]=(o[e.type]||0)+1;return o});
// 치수 명령
await cmd('DLI');await clk(-200,0);await clk(-100,0);await clk(-150,40);
res.afterDim=await pg.evaluate(()=>doc.entities.filter(e=>e.type==='dim').length);
// 한글 명령(지난 판) 확인
await cmd('단선도');res.sld=await pg.evaluate(()=>document.body.innerText.includes('단선도 기호'));
// DXF 왕복
res.rt=await pg.evaluate(()=>{const n0=doc.entities.length,d0=doc.entities.filter(e=>e.type==='dim').length;const t=exportDXF();const i=importDXF(t);return {n0,d0,n1:i.ents.length,d1:i.ents.filter(e=>e.type==='dim').length,dimEnt:(t.match(/\nDIMENSION\r?\n/g)||[]).length}});
// AI 패널 안내 문구
res.intro=await pg.evaluate(()=>{const el=document.querySelector('.aiIntro');return el?el.innerText.replace(/\s+/g,' ').slice(0,200):null});
// 3D 줄
res.has3d=await pg.evaluate(()=>!!document.querySelector('[data-mode="3d"],#v3d,.vmode'));
res.errors=errs;console.log(JSON.stringify(res,null,1));await b.close();
