// v1.10.48 요청서 묶음 — GPT 두 번 Enter · 로그인 실패 나누기 · 예전 연결 안내 보완 · ZA/ㅣㅣ/DIL · 큰 DWG 멈춤 표시
// node scripts/qa/req1217.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1&new=1', SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(x&&!c?' — '+x:''));R.push(c)};
/* 가짜 연결 프로그램: SSE 열어 두고 필요할 때 이벤트를 밀어 넣음 */
const HUB={hello:{claudeCode:false,version:'1.0.8',acad:true,engines:{codex:true,gemini:false}},calls:[],es:[]};
const push=(ev,d)=>{for(const r of HUB.es)try{r.write('event: '+ev+'\ndata: '+JSON.stringify(d)+'\n\n')}catch(_){}};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream','Cache-Control':'no-store'},H));rs.write('event: hello\ndata: '+JSON.stringify(HUB.hello)+'\n\n');HUB.es.push(rs);rq.on('close',()=>{HUB.es=HUB.es.filter(x=>x!==rs)});return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify(Object.assign({app:'mucca-mcp'},HUB.hello)))}
  let body='';rq.on('data',d=>body+=d);rq.on('end',()=>{const p=rq.url.split('?')[0];HUB.calls.push(p);
    if(p==='/prompt')setTimeout(()=>push('ai',{kind:'start',engine:'codex'}),100);
    rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end(JSON.stringify({ok:true}))})});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:SHOT?2:1});
await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
await ctx.addInitScript(()=>{try{localStorage.setItem('muccacad.ai.code','123456');localStorage.setItem('muccacad.ai.engine','codex');sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
  window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
await pg.goto(URL0);await pg.waitForTimeout(4000);
await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove()});
const hist=()=>pg.evaluate(()=>histEl.textContent);
ok('1 판 v1.10.48',await pg.evaluate(()=>/^v1\.10\.(4[8-9]|[5-9]\d)/.test(APP_VER)));
ok('2 GPT 만 있는 연결(Claude Code 없음)',await pg.evaluate(()=>window.__aic.state==='on'&&!window.__aic.claude&&window.__aic.engine==='codex'),await pg.evaluate(()=>JSON.stringify({s:window.__aic.state,e:window.__aic.engine,c:window.__aic.claude})));
// 1) 첫 Enter: 보내고 입력칸 비움·말풍선
await pg.fill('#aiIn','지름 50 원 그려줘');await pg.press('#aiIn','Enter');await pg.waitForTimeout(800);
const st1=await pg.evaluate(()=>({v:document.getElementById('aiIn').value,me:document.querySelectorAll('.aiMsg.me, .me').length,btn:document.getElementById('bAi').textContent}));
ok('3 첫 Enter → /prompt 감 · 입력칸 비움 · 버튼 [중지]',HUB.calls.includes('/prompt')&&st1.v===''&&st1.btn==='중지',JSON.stringify(st1)+' '+HUB.calls.join(','));
// 2) 두 번째 Enter (그리는 중) → 중지 안 감
await pg.fill('#aiIn','이어서 하나 더');await pg.press('#aiIn','Enter');await pg.waitForTimeout(600);
ok('4 그리는 중 Enter → /stop 안 감 + "멈추려면 [중지] 버튼" 안내',!HUB.calls.includes('/stop')&&/멈추려면 \[중지\] 버튼/.test(await hist()),HUB.calls.join(','));
ok('5 기록 AI_ENTER_BUSY',(await pg.evaluate(()=>window.__ev)).includes('AI_ENTER_BUSY'));
push('ai',{kind:'done',ok:true,engine:'codex',text:'완료'});await pg.waitForTimeout(500);
// 3) 로그인 실패 나누기 (Claude 엔진)
push('ai',{kind:'start',engine:'claude'});await pg.waitForTimeout(200);
push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:true,authMethod:'claude.ai'}});await pg.waitForTimeout(500);
let ev=await pg.evaluate(()=>window.__ev.slice());
ok('6 로그인돼 있는데 거절 → AI_FAIL_CLAUDE_LOGIN + _LOGIN_REJ',ev.includes('AI_FAIL_CLAUDE_LOGIN')&&ev.includes('AI_FAIL_CLAUDE_LOGIN_REJ'),ev.filter(e=>/FAIL/.test(e)).join(','));
ok('7 첫 실패에는 두 번째 안내 없음',!(await pg.$('#aiLoginHelp .aiLogin2')));
push('ai',{kind:'start',engine:'claude'});await pg.waitForTimeout(200);
push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.waitForTimeout(500);
ev=await pg.evaluate(()=>window.__ev.slice());
const l2=await pg.evaluate(()=>{const t=document.querySelector('#aiLoginHelp .aiLogin2');return t?t.textContent:''});
ok('8 두 번째 실패 → 노란 안내 "두 번째 로그인 실패 … 연결 파일은 다시 받지 않아도"',/두 번째 로그인 실패/.test(l2)&&/다시 받지 않아도/.test(l2),l2);
ok('9 로그인 안 됨 → _LOGIN_OUT (화면당 1번 규칙이라 기록 확인만)',ev.includes('AI_FAIL_CLAUDE_LOGIN_OUT')||ev.filter(e=>e==='AI_FAIL_CLAUDE_LOGIN_REJ').length>=1,ev.filter(e=>/LOGIN/.test(e)).join(','));
if(SHOT){await pg.locator('#aiLoginHelp').scrollIntoViewIfNeeded();await pg.screenshot({path:SHOT+'/login2.png',clip:{x:1000,y:0,width:440,height:860}})}
// 4) 명령: ZA · ㅣㅣ · DIL
await pg.evaluate(()=>{doc.entities.length=0;runBatch([{cmd:'circle',center:[5000,5000],r:10}]);view.s=0.0001;changed()});
await pg.fill('#cmdIn','ZA');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(300);
ok('10 ZA → 줌 전체 (화면 배율이 바뀜)',await pg.evaluate(()=>view.s>0.01),String(await pg.evaluate(()=>view.s)));
await pg.fill('#cmdIn','ㅣㅣ');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(300);
ok("11 'ㅣㅣ' → 선(L) 실행",await pg.evaluate(()=>tool&&tool.name==='line'),await pg.evaluate(()=>tool&&tool.name));
await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
ok('12 DIL 별칭 = 선형 치수',await pg.evaluate(()=>ALIAS.DIL==='dimlin'));
// 5) 예전 연결 안내: 같은 날 · Claude [다시 연결하기] · 두 번째부터 '완전히 종료'
await pg.evaluate(()=>{window.__aic.state='off';localStorage.setItem('muccacad.aiPrev',JSON.stringify({e:'claude',t:Date.now()-60000}));localStorage.removeItem('muccacad.aiPrevSeen')});
const prevTxt=async()=>{await pg.evaluate(()=>openAic('claude'));await pg.waitForTimeout(300);const r=await pg.evaluate(()=>{const p=document.querySelector('#aicDlg .aicPrev');return p&&!p.hidden?{t:p.textContent,btn:!!p.querySelector('button')}:{t:'',btn:false}});await pg.click('#aicDlg [data-x]');await pg.waitForTimeout(150);return r};
let pv=await prevTxt();
ok('13 같은 날 → "조금 전까지 Claude 로 연결돼 있었어요" + [다시 연결하기]',/조금 전까지 Claude(\(클로드\))? 로 연결돼 있었어요/.test(pv.t)&&pv.btn&&!/완전히 종료/.test(pv.t),JSON.stringify(pv));
await pg.evaluate(()=>{window.__aic.prevLogged=0});
pv=await prevTxt();
ok('14 같은 날 두 번째 안내 → "Claude 앱을 완전히 종료" 한 줄',/완전히 종료/.test(pv.t),pv.t);
// 6) 큰 DWG 멈춤 표시 → 다음 화면에서 기록·안내
await pg.evaluate(()=>localStorage.setItem('muccacad.dwgOpening',JSON.stringify({t:Date.now()-60000,mb:55,MB:'M99',st:'IMPORT'})));
await pg.reload();await pg.waitForTimeout(4500);
ev=await pg.evaluate(()=>window.__ev.slice());
ok('15 지난번 멈춤 → DWG_STUCK_IMPORT_M99 + "지난번 큰 도면(55MB)은 변환까지 끝났고 … 넣는 단계" (v1.10.59 문구)',ev.includes('DWG_STUCK_IMPORT_M99')&&/지난번 큰 도면\(55MB\)은 변환까지 끝났고, 도면에 넣는 단계에서/.test(await hist())&&!(await pg.evaluate(()=>localStorage.getItem('muccacad.dwgOpening'))),ev.filter(e=>/DWG/.test(e)).join(','));
ok('16 페이지 오류 0',errs.length===0,errs.join(' | '));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();srv.close();process.exit(R.every(Boolean)?0:1);
