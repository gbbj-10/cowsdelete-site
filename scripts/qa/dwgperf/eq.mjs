import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import crypto from 'crypto';
const files=process.argv.slice(2);
const b=await chromium.launch({args:['--js-flags=--max-old-space-size=6000']});
async function openIn(base,file){const ctx=await b.newContext({viewport:{width:1400,height:850}});
  await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337/,r=>r.abort());
  await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1');localStorage.setItem('muccalab.v3mode','2d')}catch(_){}});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(base);await pg.waitForTimeout(4500);await pg.evaluate(()=>{histEl.textContent=''});
  const t0=Date.now();await pg.setInputFiles('#fileIn',file);
  await pg.waitForFunction(()=>/도형 \d+개 가져옴|열기 실패|변환 실패/.test(histEl.textContent),null,{timeout:900000,polling:300});
  const secs=(Date.now()-t0)/1000;
  const r=await pg.evaluate(()=>{const strip=o=>JSON.stringify(o,(k,v)=>k==='id'?undefined:v);return {n:doc.entities.length,ents:strip(doc.entities),blocks:strip(doc.blocks||{}),layers:strip(doc.layers),ds:strip(doc.dimStyles||{}),eng:MuccaDWG.lastEngine,msg:histEl.textContent.slice(-160)}});
  await ctx.close();const h=s=>crypto.createHash('md5').update(s).digest('hex').slice(0,10);
  return {secs,n:r.n,eng:r.eng,ents:h(r.ents),blocks:h(r.blocks),layers:h(r.layers),ds:h(r.ds),errs:errs.length,msg:r.msg.replace(/\s+/g,' ').slice(-90)}}
for(const f of files){const a=await openIn('http://localhost:8765/cad/?dev=1&new=1',f),c=await openIn('http://localhost:8765/cad-lab/?dev=1&new=1',f);
  const same=['n','ents','blocks','layers','ds'].every(k=>a[k]===c[k]);
  console.log(f,'| 본체',a.secs+'s','| 테스트',c.secs+'s','| 같음',same,'| n',a.n,c.n,'| err',a.errs,c.errs);if(!same)console.log(JSON.stringify(a),'\n',JSON.stringify(c))}
await b.close();
