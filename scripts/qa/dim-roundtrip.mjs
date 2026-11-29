import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const URL=process.argv[2]||'http://localhost:8765/cad/?dev=1';
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1500,height:900}});
const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.route(/supabase\.co/,r=>r.abort());
await pg.goto(URL,{waitUntil:'load'});await pg.waitForTimeout(2500);
const r=await pg.evaluate(async()=>{
  const out={};const cnt=a=>{const o={};for(const e of a)o[e.type]=(o[e.type]||0)+1;return o};
  const P=(x,y)=>({x,y});let i=0;const add=e=>{e.id='T'+(++i);e.layer=e.layer||'치수';doc.entities.push(e)};
  doc.entities.length=0;
  add({type:'line',layer:'0',a:P(0,0),b:P(100,0)});add({type:'circle',layer:'0',c:P(50,25),r:10});
  add({type:'dim',kind:'linear',p1:P(0,0),p2:P(100,0),at:P(50,-20),dir:'h'});
  add({type:'dim',kind:'linear',p1:P(100,0),p2:P(100,50),at:P(130,25)});            // 자동 방향
  add({type:'dim',kind:'linear',p1:P(0,0),p2:P(100,50),at:P(-20,25),dir:'v',prefix:'2-',lfac:2,se1:true});
  add({type:'dim',kind:'aligned',p1:P(0,0),p2:P(100,50),at:P(-10,20),tol:{m:'dev',u:0.1,l:-0.05}});
  add({type:'dim',kind:'diameter',c:P(50,25),r:10,angle:45,text:'%%c20 H7'});
  add({type:'dim',kind:'radius',c:P(50,25),r:10,angle:200});
  add({type:'dim',kind:'angular',c:P(0,0),r:60,a0:0,a1:26.565,ext:[P(100,0),P(100,50)]});
  add({type:'dim',kind:'angular',c:P(0,0),r:40,a0:0,a1:90});
  add({type:'dim',kind:'leader',pts:[P(0,0),P(20,20),P(40,20)],text:'C1'});
  add({type:'dim',kind:'arclen',c:P(50,25),r:10,a0:0,a1:90,rr:15});
  // 블록 안 치수
  const BLm=BL();BLm['TESTBLK']={base:P(0,0),ents:[{type:'line',layer:'0',a:P(0,0),b:P(10,0)},{type:'dim',kind:'linear',layer:'0',p1:P(0,0),p2:P(10,0),at:P(5,-5),dir:'h'}]};
  add({type:'insert',layer:'0',name:'TESTBLK',p:P(200,0),sx:1,sy:1,rot:0});
  out.before=cnt(doc.entities);
  const dims0=doc.entities.filter(e=>e.type==='dim').map(e=>{const c=JSON.parse(JSON.stringify(e));delete c.id;return c});
  const dxf=exportDXF({ellipse:true});const c=k=>(dxf.match(new RegExp('\\n'+k+'\\r?\\n','g'))||[]).length;
  out.dxf={DIMENSION:c('DIMENSION'),SOLID:c('SOLID'),BLOCK:c('BLOCK'),APPID:c('APPID')};
  window.__dxf=dxf;
  const imp=importDXF(dxf);out.after=cnt(imp.ents);out.blocks=Object.keys(imp.blocks||{});
  out.blkInner=imp.blocks&&imp.blocks.TESTBLK?cnt(imp.blocks.TESTBLK.ents):null;
  const dims1=imp.ents.filter(e=>e.type==='dim');
  const rd=v=>JSON.parse(JSON.stringify(v,(k,x)=>typeof x==='number'?Math.round(x*1e4)/1e4:x));
  out.diff=[];dims0.forEach((d,k)=>{const a=rd(d),b=rd(dims1[k]||{});for(const key of new Set([...Object.keys(a),...Object.keys(b)])){if(key==='layer')continue;if(JSON.stringify(a[key])!==JSON.stringify(b[key]))out.diff.push(`${d.kind}#${k} ${key}: ${JSON.stringify(a[key])} → ${JSON.stringify(b[key])}`)}});
  // 그림이 같은지: dimGeom 비교 (선 수·글자)
  out.geo=dims0.map((d,k)=>{try{const g0=dimGeom(d),g1=dimGeom(dims1[k]);return (g0.text&&g0.text.s)+'|'+(g1.text&&g1.text.s)+'|'+g0.lines.length+'/'+g1.lines.length}catch(e){return 'ERR '+e}});
  return out});

console.log(JSON.stringify(r,null,1));console.log('errors',errs.length,errs.slice(0,3));
await b.close();
