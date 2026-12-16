// v1.10.47 AutoCAD 그림 영역 바로 붙여넣기 — Ctrl+C 뒤 연결 프로그램(/acad-clip)에 DWG + 글자 확인값 보내기
// node scripts/qa/acadnative.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import crypto from 'crypto';
import http from 'http';
/* 가짜 연결 프로그램 (SSE 를 열어 둬야 연결 상태가 유지됨) */
const HUB={ver:'1.0.8',acad:true,reply:{ok:true},reqs:[]};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream','Cache-Control':'no-store'},H));rs.write('event: hello\ndata: '+JSON.stringify({claudeCode:true,version:HUB.ver,acad:HUB.acad})+'\n\n');return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify({app:'mucca-mcp',version:HUB.ver,claudeCode:true,acad:HUB.acad}))}
  let body='';rq.on('data',d=>body+=d);rq.on('end',()=>{if(rq.url.startsWith('/acad-clip'))HUB.reqs.push(JSON.parse(body||'{}'));rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end(JSON.stringify(rq.url.startsWith('/acad-clip')?HUB.reply:{ok:true}))})});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1&new=1', SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x&&!c?' — '+x:''));R.push(c)};
const b=await chromium.launch();
async function run(hubVer,acad,reply){
  const ctx=await b.newContext({viewport:{width:1500,height:900},deviceScaleFactor:SHOT?2:1,userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'});
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'http://localhost:8765'});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.addInitScript(()=>{try{localStorage.setItem('muccacad.ai.code','123456');sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
    window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
  await pg.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
  HUB.ver=hubVer;HUB.acad=acad;HUB.reply=reply;HUB.reqs=[];const reqs=HUB.reqs;
  await pg.goto(URL0);await pg.waitForTimeout(4000);
  await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove()});
  await pg.evaluate(()=>{doc.entities.length=0;runBatch([{cmd:'rect',from:[1000,500],to:[1120,580]},{cmd:'circle',center:[1060,540],r:25},{cmd:'text',at:[1005,505],text:'무카 붙여넣기 Ø25',h:6},{cmd:'dim_linear',p1:[1000,500],p2:[1120,500],at:[1060,480]}]);sel.clear();doc.entities.forEach(e=>sel.add(e.id));changed()});
  await pg.mouse.move(700,450);
  await pg.keyboard.press('Control+c');
  for(let i=0;i<40&&!reqs.length;i++)await pg.waitForTimeout(250);
  await pg.waitForTimeout(400);
  const clip=await pg.evaluate(()=>navigator.clipboard.readText().catch(e=>'ERR '+e));
  const st={reqs,clip,errs,ev:await pg.evaluate(()=>window.__ev.slice()),log:await pg.evaluate(()=>(typeof histEl!=='undefined'&&histEl?histEl.textContent.slice(-3000):'')),pg,ctx};
  return st}

// 1) 새 연결 프로그램 (v1.0.8, Windows) — 보내기
let s=await run('1.0.8',true,{ok:true,ms:900});
ok('1 Ctrl+C 뒤 /acad-clip 한 번 보냄',s.reqs.length===1,String(s.reqs.length));
const q=s.reqs[0]||{};const dwg=q.dwg?Buffer.from(q.dwg,'base64'):Buffer.alloc(0);
ok('2 보낸 것이 DWG (AC1027)',dwg.toString('latin1',0,6)==='AC1027',dwg.toString('latin1',0,6));
const want=crypto.createHash('sha256').update(String(s.clip).replace(/\r/g,''),'utf8').digest('hex');
ok('3 확인값 = 클립보드 글자(\\r 뺌)의 SHA-256',q.hash===want,q.hash+' vs '+want);
ok('4 클립보드 글자는 그대로 AutoCAD 명령줄용 LISP',/^\s*\(progn/.test(s.clip)&&s.clip.includes('MUCCAACAD:1'));
ok('5 연결 코드 함께 보냄',q.code==='123456');
const dx=await s.pg.evaluate(()=>{const d=clipData;const [t]=acadDwgDxf(d);return {t,n:doc.entities.length}});
const nums=[];{const L=dx.t.split(/\r?\n/);let sec='';for(let i=0;i+1<L.length;i+=2){const c=+L[i].trim(),v=L[i+1];if(c===2&&(v==='ENTITIES'||v==='BLOCKS'))sec=v;if(sec==='ENTITIES'&&(c===10||c===20))nums.push(+v)}}
ok('6 DWG 용 도형은 기준점(왼쪽 아래)을 0,0 으로 옮김',nums.length>4&&Math.min(...nums)>-30&&Math.min(...nums)<5&&Math.max(...nums)<200,JSON.stringify([Math.min(...nums),Math.max(...nums)]));
ok('7 원래 도면은 그대로 (도형 4개 · 좌표 1000대)',dx.n===4&&await s.pg.evaluate(()=>doc.entities.some(e=>e.type==='circle'&&Math.abs(e.c.x-1060)<1e-6)));
ok('8 ACAD_NATIVE_OK 기록 + 안내 줄',s.ev.includes('ACAD_NATIVE_OK')&&/그림 영역에도 바로 붙여넣을 수/.test(s.log),s.ev.join(','));
// AutoCAD 연동 창 문구
await s.pg.evaluate(()=>acadDialog());await s.pg.waitForTimeout(300);
const dlg=await s.pg.evaluate(()=>document.querySelector('.acadhelp').textContent);
ok('9 AutoCAD 연동 창: "그림 영역에 바로 Ctrl+V" + 지금 켜져 있음',/그림 영역에 바로 Ctrl\+V/.test(dlg)&&/지금 켜져 있습니다/.test(dlg));
if(SHOT){await s.pg.locator('.acadhelp').screenshot({path:SHOT+'/acad_dialog.png'})}
ok('10 페이지 오류 0 (v1.0.8)',s.errs.length===0,s.errs.join(' | '));
await s.ctx.close();

// 2) 예전 연결 프로그램 (v1.0.7) — 보내지 않고 한 번만 안내
s=await run('1.0.7',false,{ok:true});
ok('11 예전 연결 프로그램이면 보내지 않음',s.reqs.length===0);
ok('12 새 판 안내 한 번 + ACAD_NATIVE_OLDHUB',/v1\.0\.8 로 새로 받으세요/.test(s.log)&&s.ev.filter(e=>e==='ACAD_NATIVE_OLDHUB').length===1,s.ev.join(','));
ok('13 예전 판이어도 빨간 "예전 버전" 경고는 없음',!/예전 버전/.test(s.log));
await s.pg.evaluate(()=>openAic('claude'));await s.pg.waitForTimeout(300);
const stTxt=await s.pg.evaluate(()=>document.querySelector('#aicDlg .aicStat .txt').textContent);
ok('14 AI 연결 창: "새 판 v1.0.8 있음(선택: AutoCAD …)"',/새 판 v1\.0\.8 있음\(선택: AutoCAD/.test(stTxt),stTxt);
await s.ctx.close();

// 3) 그 사이 다른 것을 복사함(changed) — 빨간 줄 없음 / 실패 — 안내
s=await run('1.0.8',true,{ok:false,code:'changed',error:'x'});
ok('15 changed 면 조용히 (빨간 줄 없음) + 기록',!/붙여넣기 준비 실패/.test(s.log)&&s.ev.includes('ACAD_NATIVE_FAIL_CHANGED'));
await s.ctx.close();
s=await run('1.0.8',true,{ok:false,code:'busy',error:'클립보드를 다른 프로그램이 쓰고 있습니다.'});
ok('16 실패면 "명령줄 클릭 후 Ctrl+V 는 그대로" 안내',/붙여넣기 준비 실패: 클립보드를 다른 프로그램이/.test(s.log)&&s.ev.includes('ACAD_NATIVE_FAIL_BUSY'));
ok('17 페이지 오류 0',s.errs.length===0,s.errs.join(' | '));
await s.ctx.close();
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();srv.close();process.exit(R.every(Boolean)?0:1);
