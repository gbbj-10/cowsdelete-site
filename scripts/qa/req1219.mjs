// v1.10.55 요청서 4건 — 다시 연결하기(1.0.7) · 로그인 뒤 이어가기 · 벽/WALL · 커뮤니티 문장 검색·화장실
// node scripts/qa/req1219.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1&new=1', SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x&&!c?' — '+x:''));R.push(c)};
const HUB={hello:{claudeCode:true,version:'1.0.8',acad:true,engines:{claude:true,codex:true,gemini:false}},calls:[],es:[],diagN:0,loginAfter:3,sub:'max',prompts:[]};
const push=(ev,d)=>{for(const r of HUB.es)try{r.write('event: '+ev+'\ndata: '+JSON.stringify(d)+'\n\n')}catch(_){}};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream','Cache-Control':'no-store'},H));rs.write('event: hello\ndata: '+JSON.stringify(HUB.hello)+'\n\n');HUB.es.push(rs);rq.on('close',()=>{HUB.es=HUB.es.filter(x=>x!==rs)});return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify(Object.assign({app:'mucca-mcp'},HUB.hello)))}
  let body='';rq.on('data',d=>body+=d);rq.on('end',()=>{const p=rq.url.split('?')[0];HUB.calls.push(p);let out={ok:true};
    if(p==='/prompt'){try{HUB.prompts.push(JSON.parse(body).prompt||JSON.parse(body).text||body)}catch(_){HUB.prompts.push(body)}setTimeout(()=>push('ai',{kind:'start',engine:'claude'}),100)}
    if(p==='/diag'){HUB.diagN++;out={ok:true,version:HUB.hello.version,claudeCode:true,auth:{loggedIn:HUB.diagN>HUB.loginAfter,authMethod:'claude.ai',subscriptionType:HUB.sub}}}
    rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end(JSON.stringify(out))})});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:SHOT?2:1});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
await ctx.addInitScript(()=>{try{localStorage.setItem('muccacad.ai.code','123456');localStorage.setItem('muccacad.ai.engine','claude');sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.clock.install();
await pg.goto(URL0);await pg.clock.runFor(4000);
await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove()});
ok('1 판 v1.10.55',await pg.evaluate(()=>/^v1\.10\.(5[5-9]|[6-9]\d)/.test(APP_VER)));
ok('2 Claude 연결됨',await pg.evaluate(()=>window.__aic.state==='on'&&!!window.__aic.claude));
// 로그인 실패 → 로그인 창 열기 → /diag 3번 false 뒤 true → [방금 요청 다시 보내기]
await pg.fill('#aiIn','바깥지름 100 플랜지 그려줘');await pg.press('#aiIn','Enter');await pg.clock.runFor(500);
push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.clock.runFor(600);
await pg.click('#aiLoginBtn');await pg.clock.runFor(300);
ok('3 로그인 창 열기 → /login, 안내 "로그인이 끝나면 여기서 알려"',HUB.calls.includes('/login')&&/알려 드립니다/.test(await pg.textContent('#aiSt')));
for(let i=0;i<5;i++)await pg.clock.runFor(6100);
const s4=await pg.evaluate(()=>({ok:!!document.querySelector('#aiLoginHelp .aiLoginOk'),btn:!!document.getElementById('aiLoginResend'),st:document.getElementById('aiSt').textContent,ev:window.__ev.filter(e=>/LOGIN_DONE/.test(e))}));
ok('4 로그인되면 "로그인됐습니다" + 다시 보내기 버튼 + AI_LOGIN_DONE_0',s4.ok&&s4.btn&&/로그인됐습니다/.test(s4.st)&&s4.ev[0]==='AI_LOGIN_DONE_0',JSON.stringify(s4)+' diag '+HUB.diagN);
ok('5 /diag 는 로그인 뒤 멈춤',(()=>{const n=HUB.diagN;return n===4})(),'diag '+HUB.diagN);
if(SHOT){await pg.locator('#aiLoginHelp').scrollIntoViewIfNeeded();await pg.screenshot({path:SHOT+'/loginok.png',clip:{x:1080,y:40,width:360,height:520}})}
const np=HUB.prompts.length;await pg.click('#aiLoginResend');await pg.clock.runFor(800);
ok('6 다시 보내기 → 같은 글이 /prompt 로 + AI_LOGIN_RESEND',HUB.prompts.length===np+1&&/바깥지름 100 플랜지/.test(String(HUB.prompts.at(-1)))&&(await pg.evaluate(()=>window.__ev)).includes('AI_LOGIN_RESEND'),JSON.stringify(HUB.prompts));
push('ai',{kind:'done',ok:true,engine:'claude',text:'완료'});await pg.clock.runFor(400);
// 5분 안에 안 되면 GIVEUP
HUB.diagN=0;HUB.loginAfter=999;
push('ai',{kind:'start',engine:'claude'});await pg.clock.runFor(100);
push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.clock.runFor(600);
await pg.click('#aiLoginBtn');await pg.clock.runFor(300);
for(let i=0;i<55;i++)await pg.clock.runFor(6100);
const n7=HUB.diagN;await pg.clock.runFor(30000);
ok('7 5분 넘으면 멈춤 + AI_LOGIN_GIVEUP',(await pg.evaluate(()=>window.__ev)).includes('AI_LOGIN_GIVEUP')&&HUB.diagN===n7&&n7<=52,'diag '+n7);
// 무료 요금제
HUB.diagN=0;HUB.loginAfter=0;HUB.sub='free';
push('ai',{kind:'start',engine:'claude'});await pg.clock.runFor(100);
push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.clock.runFor(600);
await pg.click('#aiLoginBtn');await pg.clock.runFor(800);
const s8=await pg.evaluate(()=>({t:(document.querySelector('#aiLoginHelp .aiLoginOk')||{}).textContent||'',btn:!!document.getElementById('aiLoginResend')}));
ok('8 무료 요금제 → Claude 앱 대화창 안내, 다시 보내기 없음',/무료 요금제/.test(s8.t)&&!s8.btn,JSON.stringify(s8));
await pg.clock.resume();
// 다시 연결하기: 1.0.7 은 '이전 버전' 문구 없이 연결
const src=await pg.evaluate(()=>[...document.scripts].map(s=>s.textContent).join('\n').includes("verLt(st.version,resume?MUCCA_MCP_NEED:MUCCA_MCP_VER)"));
ok('9 다시 연결하기(resume)는 필요한 판(1.0.7) 기준',src);
// 벽 / WALL
await pg.evaluate(()=>{histEl.textContent=''});
await pg.fill('#cmdIn','WALL');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(300);await pg.keyboard.press('Escape');
const h1=await pg.evaluate(()=>histEl.textContent);
await pg.evaluate(()=>{histEl.textContent=''});
await pg.fill('#cmdIn','벽');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(300);await pg.keyboard.press('Escape');
const h2=await pg.evaluate(()=>histEl.textContent);
ok('10 WALL → 이중선 안내 + 간격띄우기',/이중선/.test(h1)&&/간격띄우기/.test(h1),h1.slice(0,200));
ok('11 벽 → 같은 안내',/이중선/.test(h2),h2.slice(0,200));
// 커뮤니티: 군말 빼기·pipe·화장실·벽
const fs=await import('fs');const html=fs.readFileSync(new URL('../../community/index.html',import.meta.url),'utf8');
const a0=html.indexOf('  const SYN='),a1=html.indexOf('  /* 12-09: 한영');
const C=new Function(html.slice(a0,a1)+';return {searchGroups,PLANNED,normTok}')();
const cs={g:C.searchGroups('CAD PIPE 부자재 및 부품 기호 정리해 주세요').map(x=>x.join('/')),g2:C.searchGroups('플랜지 100A'),toilet:C.PLANNED.find(([re])=>re.test('화장실'))?.[1]||'',wall:C.PLANNED.find(([re])=>re.test('벽'))?.[1]||'',wall2:C.PLANNED.find(([re])=>re.test('벽이음'))?.[1]||'',jang:C.normTok('장애인화장실')};
ok('12 문장 검색 → PIPE·부자재(배관)·기호 3낱말',cs.g.length===3&&/배관/.test(cs.g[0])&&/배관/.test(cs.g[1])&&cs.g[2]==='기호',JSON.stringify(cs.g));
ok('13 평범한 검색은 그대로',cs.g2.length===2,JSON.stringify(cs.g2));
ok('14 화장실 → 주방·위생 준비 중, 장애인화장실 → 장애인',/주방·위생/.test(cs.toilet)&&cs.jang==='장애인',JSON.stringify(cs));
ok('15 벽 → 건축 기호 준비 중, 벽이음은 안 걸림',/건축 기호/.test(cs.wall)&&!cs.wall2,JSON.stringify(cs));
ok('16 페이지 오류 0',errs.length===0,errs.join('|').slice(0,300));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();srv.close();process.exit(0);
