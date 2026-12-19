import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http';
const hello={claudeCode:true,version:'1.0.8',acad:true,engines:{claude:true,codex:true,gemini:false}};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream'},H));rs.write('event: hello\ndata: '+JSON.stringify(hello)+'\n\n');return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify(Object.assign({app:'mucca-mcp'},hello)))}
  rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end('{"ok":true}')});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:2});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
await ctx.addInitScript(()=>{try{localStorage.setItem('muccacad.ai.code','123456');sessionStorage.setItem('muccacad.news.seen','1');localStorage.setItem('muccalab.v3mode','2d')}catch(_){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto('http://localhost:8765/cad/?dev=1&new=1');await pg.waitForTimeout(5000);
await pg.evaluate(()=>{for(const id of ['mnWrap','guWrap']){const m=document.getElementById(id);m&&m.remove()}});
const R={};const ok=(n,c,x='')=>{R[n]=c?'PASS':'FAIL '+x};
const st=await pg.evaluate(()=>({opt:[...document.getElementById('aiEngine').options].map(o=>o.textContent),aiSt:document.getElementById('aiSt').textContent,judge:document.getElementById('aiJudgeOpt').textContent.trim(),jt:document.getElementById('aiJudgeOpt').title.slice(0,20),hint:!!document.querySelector('.sec.ai .aiHint'),ph:document.getElementById('aiIn').placeholder,live:(document.getElementById('aiLiveTg')||{}).textContent,lo:document.querySelector('.liveopt').hidden,det:!!document.querySelector('details.aiOpt')}));
ok('1 Claude(연결됨)·GPT(연결됨)',st.opt[0]==='Claude(연결됨)'&&st.opt[1]==='GPT(연결됨)',JSON.stringify(st.opt));
ok('2 맨아래 연결됨 줄 없음',!/쓸 수 있는 AI/.test(st.aiSt),st.aiSt);
ok('3 판정 AI 제목만+설명은 title',st.judge==='판정 AI로 한 번 더 확인'&&/만든 과정을 모르는/.test(await pg.evaluate(()=>document.getElementById('aiJudgeOpt').title)),st.judge);
ok('4 Enter 안내 → 예시 뒤',!st.hint&&/배치해줘 \(Enter 보내기 · Shift\+Enter 줄바꿈\)$/.test(st.ph),st.ph);
const v0=await pg.evaluate(()=>LIVE.on);ok('5 연출 버튼이 지금 상태 표시·세부 닫힘·details 없음',st.live===(v0?'연출 ON':'연출 OFF')&&st.lo&&!st.det,JSON.stringify(st));
await pg.click('#aiLiveTg');await pg.waitForTimeout(100);
ok('6 누르면 ON/OFF 바뀜 (그리는 과정 보여주기와 같이)',await pg.evaluate(v0=>{const t=document.getElementById('aiLiveTg').textContent;return LIVE.on===!v0&&document.getElementById('lvOn').checked===!v0&&t===(!v0?'연출 ON':'연출 OFF')},v0));
await pg.click('#aiLiveTg');await pg.waitForTimeout(100);ok('6b 다시 누르면 원래대로',await pg.evaluate(v0=>LIVE.on===v0,v0));
await pg.click('#aiLiveDd');await pg.waitForTimeout(100);
ok('7 ▾ 누르면 세부 옵션 열림',await pg.evaluate(()=>!document.querySelector('.liveopt').hidden));
const sec=await pg.evaluate(()=>{const r=document.querySelector('.sec.ai').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}});
await pg.screenshot({path:(process.argv[2]||'/tmp')+'/panel1252.png',clip:{x:sec.x,y:sec.y,width:sec.w,height:Math.min(sec.h,860-sec.y)}});
await pg.click('#aiLiveDd');
// 저장 메뉴 (2D 보기)
const vis=async()=>pg.evaluate(()=>({tab:document.getElementById('l3svm').dataset.tab,items:[...document.querySelectorAll('#l3svm button')].filter(b=>!b.hidden&&b.offsetParent).map(b=>b.id)}));
await pg.click('#l3save');await pg.waitForTimeout(300);let m=await vis();
ok('8 2D 보기에서 저장 ▾ → 2D 탭 · DWF 만',m.tab==='2d'&&m.items.join()==='l3dwf',JSON.stringify(m));
const mb=await pg.evaluate(()=>{const r=document.getElementById('l3savew').getBoundingClientRect();const s=document.getElementById('l3svm').getBoundingClientRect();return {x:Math.min(r.x,s.x)-10,y:r.y-6,w:Math.max(r.right,s.right)-Math.min(r.x,s.x)+20,h:s.bottom-r.y+12}});
await pg.screenshot({path:(process.argv[2]||'/tmp')+'/save2d.png',clip:{x:mb.x,y:mb.y,width:mb.w,height:mb.h}});
await pg.click('#l3svm [role=tab][data-t="3d"]');await pg.waitForTimeout(200);m=await vis();
ok('9 3D 탭 → STEP·STP·STL·3MF, 메뉴 안 닫힘',m.tab==='3d'&&m.items.includes('l3step')&&m.items.includes('l3stl')&&!m.items.includes('l3dwf')&&await pg.evaluate(()=>document.getElementById('l3svm').classList.contains('on')),JSON.stringify(m));
await pg.screenshot({path:(process.argv[2]||'/tmp')+'/save3d.png',clip:{x:mb.x,y:mb.y,width:mb.w,height:mb.h+40}});
ok('10 페이지 오류 0',errs.length===0,errs.join('|'));
console.log(JSON.stringify(R,null,1));await b.close();srv.close();
