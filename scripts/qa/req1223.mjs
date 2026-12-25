// v1.10.61 요청서 3건 — 로그인 기다리기가 그린 것 알아챔·건물 검색 · 큰 DWG 변환기 포인터 · DWG 저장 형식 고르기(문의 64)
// node scripts/qa/req1223.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http'; import fs from 'fs';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1&new=1', SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));R.push(c)};
const HUB={hello:{claudeCode:true,version:'1.0.8',acad:true,engines:{claude:true,codex:true,gemini:false}},calls:[],es:[],diagN:0,loginAfter:999,sub:'max',prompts:[]};
const push=(ev,d)=>{for(const r of HUB.es)try{r.write('event: '+ev+'\ndata: '+JSON.stringify(d)+'\n\n')}catch(_){}};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream','Cache-Control':'no-store'},H));rs.write('event: hello\ndata: '+JSON.stringify(HUB.hello)+'\n\n');HUB.es.push(rs);rq.on('close',()=>{HUB.es=HUB.es.filter(x=>x!==rs)});return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify(Object.assign({app:'mucca-mcp'},HUB.hello)))}
  let body='';rq.on('data',d=>body+=d);rq.on('end',()=>{const p=rq.url.split('?')[0];HUB.calls.push(p);let out={ok:true};
    if(p==='/prompt'){HUB.prompts.push(body);setTimeout(()=>push('ai',{kind:'start',engine:'claude'}),100)}
    if(p==='/diag'){HUB.diagN++;out={ok:true,version:HUB.hello.version,claudeCode:true,auth:{loggedIn:HUB.diagN>HUB.loginAfter,authMethod:'claude.ai',subscriptionType:HUB.sub}}}
    rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end(JSON.stringify(out))})});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const b=await chromium.launch();
async function mk(clock){const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:SHOT?2:1,acceptDownloads:true});
  await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg|jsdelivr/,r=>r.abort());
  await ctx.addInitScript(()=>{try{localStorage.setItem('muccacad.ai.code','123456');localStorage.setItem('muccacad.ai.engine','claude');sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
    window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));if(clock)await pg.clock.install();
  await pg.goto(URL0);if(clock)await pg.clock.runFor(4000);else await pg.waitForTimeout(4000);
  await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove();document.querySelectorAll('.modal').forEach(x=>x.remove())});return {ctx,pg,errs}}
{ // ① 로그인 기다리는 중 Claude 앱 쪽에서 그림이 들어오면 멈춤 (GIVEUP 안 뜸)
  const {ctx,pg,errs}=await mk(true);
  ok('1 판 v1.10.61',await pg.evaluate(()=>/^v1\.10\.(6[1-9]|[7-9]\d)/.test(APP_VER)));
  await pg.fill('#aiIn','플랜지 그려줘');await pg.press('#aiIn','Enter');await pg.clock.runFor(500);
  push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.clock.runFor(600);
  await pg.click('#aiLoginBtn');await pg.clock.runFor(300);
  for(let i=0;i<5;i++)await pg.clock.runFor(6100);
  push('call',{id:'c1',tool:'mucca_draw',args:{commands:[{cmd:'line',from:[0,0],to:[10,0]}]}});await pg.clock.runFor(500);
  const n0=HUB.diagN;for(let i=0;i<55;i++)await pg.clock.runFor(6100);
  const ev=await pg.evaluate(()=>window.__ev);
  ok('2 그린 뒤 로그인 확인 멈춤 + AI_LOGIN_SKIP_DREW, GIVEUP 없음',ev.includes('AI_DRAW')&&ev.includes('AI_LOGIN_SKIP_DREW')&&!ev.includes('AI_LOGIN_GIVEUP')&&HUB.diagN<=n0+1,'diag '+n0+'→'+HUB.diagN);
  ok('3 상태 줄에 5분 안내 없음',!/5분 동안 로그인이 확인되지/.test(await pg.textContent('#aiSt')));
  // 그리지 않으면 예전처럼 GIVEUP
  push('ai',{kind:'start',engine:'claude'});await pg.clock.runFor(100);
  push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.clock.runFor(600);
  await pg.click('#aiLoginBtn');await pg.clock.runFor(300);for(let i=0;i<55;i++)await pg.clock.runFor(6100);
  ok('4 그리지 않으면 5분 뒤 GIVEUP (그대로)',(await pg.evaluate(()=>window.__ev)).includes('AI_LOGIN_GIVEUP'));
  ok('5 페이지 오류 0 (1)',errs.length===0,errs.join(' / '));await ctx.close();
}
{ // ③ DWG 저장 형식
  const {ctx,pg,errs}=await mk(false);
  const r=await pg.evaluate(async()=>{runBatch([{cmd:'layer',name:'외형선',color:3},{cmd:'line',from:[0,0],to:[100,0],layer:'외형선'},{cmd:'text',at:[0,20],text:'한글 Ø20',h:5,layer:'외형선'},{cmd:'dim_linear',p1:[0,0],p2:[100,0],at:[50,-15],dir:'h'}]);
    const dxf=exportDXF({ellipse:true}),o={};
    for(const v of ['AC1027','AC1024','AC1018','AC1015']){const by=await MuccaDWG.fromDxf(dxf,v);o[v]={head:String.fromCharCode(...by.subarray(0,6)),u:new TextDecoder('latin1').decode(by).includes('\\U+D55C')}}
    return o});
  ok('6 2013·2010·2004·2000 형식 머리글',Object.entries(r).every(([k,v])=>v.head===k),JSON.stringify(r));
  ok('7 2004·2000 은 한글을 \\U+ 로, 2013·2010 은 그대로',r.AC1018.u&&r.AC1015.u&&!r.AC1027.u&&!r.AC1024.u);
  // 메뉴·창으로 저장 → 다운로드 파일 머리글
  await pg.evaluate(()=>{dl.save=async({filename,data})=>{const u=new Uint8Array(await data.arrayBuffer());window.__saved={filename,head:String.fromCharCode(...u.subarray(0,6))}}});
  await pg.fill('#cmdIn','하위버전저장');await pg.keyboard.press('Enter');await pg.waitForTimeout(300);
  const mt=await pg.evaluate(()=>{const m=document.querySelector('.modal');return m&&m.textContent});
  ok('8 한글 명령 → 버전 고르기 창',/버전 고르기/.test(mt||'')&&/2004/.test(mt||''),String(mt).slice(0,60));
  if(SHOT)await pg.screenshot({path:SHOT+'/dwgver.png'});
  await pg.evaluate(()=>{document.querySelector('.modal input[value="AC1018"]').click();[...document.querySelectorAll('.modal .foot button')].find(x=>/DWG 저장/.test(x.textContent)).click()});
  await pg.waitForFunction(()=>window.__saved,null,{timeout:20000}).catch(()=>{});const sv=await pg.evaluate(()=>window.__saved||{});const head=sv.head+' '+sv.filename;
  ok('9 2004 로 저장된 파일 AC1018 + 기억',/^AC1018 .*\.dwg$/.test(head)&&await pg.evaluate(()=>dwgVer()==='AC1018'),head);
  const lg=await pg.evaluate(()=>histEl.textContent);
  ok('10 저장 안내 "AutoCAD 2004 형식 … 2004 이상에서 열립니다" + DWG_SAVE_V2004',/AutoCAD 2004 형식/.test(lg)&&/AutoCAD 2004 이상에서 열립니다/.test(lg)&&(await pg.evaluate(()=>window.__ev)).includes('DWG_SAVE_V2004'));
  const menu=await pg.evaluate(()=>{const m=document.getElementById('miDwg');return m&&m.firstElementChild.textContent});
  ok('11 출력 메뉴 이름이 고른 형식을 따라감',menu==='DWG 저장 (AutoCAD 2004)',menu);
  ok('12 영문 명령 DWG2000·DWG2013 · OP 창에 형식',await pg.evaluate(()=>ALIAS.DWG2000==='dwg2000'&&!!TOOLS.dwg2013&&typeof pickDwgVer==='function'));
  await pg.evaluate(()=>{document.querySelectorAll('.modal').forEach(x=>x.remove())});await pg.fill('#cmdIn','OP');await pg.keyboard.press('Enter');await pg.waitForTimeout(300);
  const opt=await pg.evaluate(()=>{const b=[...document.querySelectorAll('.opTabs button')].find(x=>/열기 및 저장/.test(x.textContent));b&&b.click();const s=document.getElementById('optDwgVer');return s?{v:s.value,n:s.options.length}:null});
  ok('13 OP › 열기 및 저장에 DWG 저장 형식(4가지, 지금 2004)',opt&&opt.n===4&&opt.v==='AC1018',JSON.stringify(opt));
  if(SHOT)await pg.screenshot({path:SHOT+'/opdwg.png'});
  await pg.evaluate(()=>{const s=document.getElementById('optDwgVer');s.value='AC1027';s.dispatchEvent(new Event('change'))});
  ok('14 OP 에서 2013 으로 바꾸면 기억',await pg.evaluate(()=>dwgVer()==='AC1027'));
  ok('15 페이지 오류 0 (2)',errs.length===0,errs.join(' / '));await ctx.close();
}
{ // ② 큰 DWG: 워커가 2GB 넘는 포인터를 부호 없이 / 분류
  const w=fs.readFileSync('cad/dwgrs-worker.js','utf8'),l=fs.readFileSync('cad/labdwgrs.js','utf8');
  ok('16 워커 포인터 >>>0 (alloc·out_ptr·err_ptr·out_len)',/const U = v => v >>> 0/.test(w)&&/U\(W\.mdwg_alloc/.test(w)&&/U\(W\.mdwg_out_ptr\(\)\)/.test(w)&&/new Uint8Array\(X\.memory\.buffer, U\(p\), U\(n\)\)/.test(w));
  ok('17 outside the bounds → MEM 으로 분류',(l.match(/outside the bounds/g)||[]).length===2&&/dwgrs-worker\.js\?v=4/.test(l));
}
{ // 커뮤니티 건물·주택·공장건물
  const s=fs.readFileSync('community/index.html','utf8');const m=s.match(/\[\/건축[^\n]*?\/i,'건축 기호\(문·창·계단·벽·건물\)'/);const re=m&&eval(m[0].slice(1,m[0].indexOf("/i,")+2));
  ok('18 건물·주택·공장건물·빌딩 → 건축 준비 중, 벽이음·하우징 은 아님',!!re&&['건물','주택','공장건물','공장 건물','빌딩'].every(t=>re.test(t))&&!['벽이음','housing','공장자동화'].some(t=>re.test(t)));
}
srv.close();await b.close();console.error(`\n${R.filter(Boolean).length}/${R.length}`);process.exit(R.every(Boolean)?0:1);
