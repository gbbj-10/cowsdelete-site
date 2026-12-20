// v1.10.58 큰 DWG — 압축 형식 기본 + 같은 파일 다시 열기 보관(C) 시험
// node scripts/qa/dwgperf/fastcache.mjs <큰.dwg> <작은.dwg> [주소]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import crypto from 'crypto';
const [BIG,SMALL,BASE='http://localhost:8765/cad/?dev=1&new=1']=process.argv.slice(2);
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x&&!c?' — '+x:''));R.push(c)};
const b=await chromium.launch({args:['--js-flags=--max-old-space-size=6000']});
const ctx=await b.newContext({viewport:{width:1400,height:850}});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|127\.0\.0\.1:17337/,r=>r.abort());
await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1');localStorage.setItem('muccalab.v3mode','2d')}catch(_){}
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
const h=s=>crypto.createHash('md5').update(s).digest('hex').slice(0,12);
async function open(file,fast){await pg.goto(BASE);await pg.waitForTimeout(4500);await pg.evaluate(f=>{histEl.textContent='';try{localStorage.setItem('mucca.dwgFast',f?'1':'0')}catch(_){}},fast);
  const t0=Date.now();await pg.setInputFiles('#fileIn',file);await pg.waitForFunction(()=>/도형 \d+개 가져옴|열기 실패|변환 실패|읽지 못했습니다/.test(histEl.textContent),null,{timeout:900000,polling:300});
  const secs=(Date.now()-t0)/1000;await pg.waitForTimeout(1500);
  const r=await pg.evaluate(()=>{const strip=o=>JSON.stringify(o,(k,v)=>k==='id'?undefined:v);return {n:doc.entities.length,s:strip(doc.entities)+strip(doc.blocks||{})+strip(doc.layers)+strip(doc.dimStyles||{}),ev:window.__ev.slice(),h:histEl.textContent}});
  return {secs,n:r.n,hash:h(r.s),ev:r.ev,hist:r.h}}
await pg.goto(BASE);await pg.waitForTimeout(3000);await pg.evaluate(()=>MuccaDWG.cacheClear&&MuccaDWG.cacheClear());
const old=await open(BIG,false);
const a=await open(BIG,true);
ok('1 압축 형식(새) 결과 = 예전 글자 방식',a.hash===old.hash&&a.n===old.n,`${a.hash} ${old.hash}`);
ok('2 처음 열기: 보관(DWG_CACHE_SAVE)',a.ev.includes('DWG_CACHE_SAVE')||await (async()=>{await pg.waitForTimeout(3000);return (await pg.evaluate(()=>window.__ev)).includes('DWG_CACHE_SAVE')})(),a.ev.filter(e=>/DWG/.test(e)).join(','));
await pg.waitForTimeout(3000);
const c=await open(BIG,true);
ok('3 같은 파일 다시 열기: DWG_CACHE_HIT + 안내 문구',c.ev.includes('DWG_CACHE_HIT')&&/전에 연 같은 파일/.test(c.hist),c.ev.filter(e=>/DWG/.test(e)).join(','));
ok('4 다시 연 결과도 같음',c.hash===old.hash);
ok('5 다시 열기가 더 빠름',c.secs<a.secs*0.8,`처음 ${a.secs}s · 다시 ${c.secs}s · 예전 ${old.secs}s`);
console.error(`시간: 예전 글자 ${old.secs}s · 새 처음 ${a.secs}s · 새 다시 ${c.secs}s`);
const s1=await open(SMALL,true);
ok('6 2MB 아래는 보관 안 함',!s1.ev.includes('DWG_CACHE_SAVE')&&s1.n>0);
const s2=await open(SMALL,false);ok('7 작은 도면도 새·예전 결과 같음',s1.hash===s2.hash);
ok('8 페이지 오류 0',errs.length===0,errs.join('|').slice(0,200));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();
