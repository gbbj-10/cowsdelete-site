// v1.10.63 — 연결되자마자 'Claude Code 로그인 필요' 미리 안내
// node scripts/qa/req1226.mjs [주소] [스크린샷폴더]   (17337 포트를 쓰므로 다른 가짜 연결 시험과 동시에 돌리지 않음)
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import http from 'http';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1&new=1', SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.error((c?'PASS ':'FAIL ')+n+(!c?' — '+x:''));R.push(!!c)};
const HUB={};const reset=o=>Object.assign(HUB,{hello:{claudeCode:true,version:'1.0.8',engines:{codex:true,gemini:false}},auth:{loggedIn:false},envKey:false,delay:0,calls:[],es:[]},o||{});reset();
const push=(ev,d)=>{for(const r of HUB.es)try{r.write('event: '+ev+'\ndata: '+JSON.stringify(d)+'\n\n')}catch(_){}};
const srv=http.createServer((rq,rs)=>{const H={'Access-Control-Allow-Origin':rq.headers.origin||'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Private-Network':'true'};
  if(rq.method==='OPTIONS'){rs.writeHead(204,H);return rs.end()}
  if(rq.url.startsWith('/events')){rs.writeHead(200,Object.assign({'Content-Type':'text/event-stream'},H));rs.write('event: hello\ndata: '+JSON.stringify(HUB.hello)+'\n\n');HUB.es.push(rs);return}
  if(rq.url.startsWith('/status')){rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));return rs.end(JSON.stringify(Object.assign({app:'mucca-mcp'},HUB.hello)))}
  rq.resume();rq.on('end',()=>{const p=rq.url.split('?')[0];HUB.calls.push(p);
    const out=p==='/diag'?{ok:true,version:HUB.hello.version,claudeCode:HUB.hello.claudeCode,engines:HUB.hello.engines,envKey:HUB.envKey,auth:HUB.auth}:{ok:true};
    setTimeout(()=>{rs.writeHead(200,Object.assign({'Content-Type':'application/json'},H));rs.end(JSON.stringify(out))},p==='/diag'?HUB.delay:0)})});
await new Promise(r=>srv.listen(17337,'127.0.0.1',r));
const b=await chromium.launch();const errs=[];
async function open(o,eng='claude'){reset(o);const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:SHOT?2:1});
  await ctx.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
  await ctx.addInitScript(e=>{try{localStorage.setItem('muccacad.ai.code','123456');localStorage.setItem('muccacad.ai.engine',e);sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}
    window.__ev=[];const t=setInterval(()=>{if(window.__muccaEvt&&!window.__muccaEvt.__w){const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o.apply(this,arguments)};window.__muccaEvt.__w=1;clearInterval(t)}},30)},eng);
  const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(URL0);
  await pg.waitForFunction(()=>window.__aic&&window.__aic.state==='on',null,{timeout:15000});await pg.waitForTimeout(2300);
  await pg.evaluate(()=>{const m=document.getElementById('mnWrap');m&&m.remove()});return pg}
const S=pg=>pg.evaluate(()=>{const x=document.getElementById('aiLoginHelp'),v=!!x&&!x.hidden;return {v,pre:v&&!!x.querySelector('.aiLoginPre'),btn:v&&!!x.querySelector('#aiLoginBtn'),okk:v&&!!x.querySelector('.aiLoginOk'),t:v?x.textContent:'',ev:window.__ev.filter(e=>/LOGIN/.test(e)),h:histEl.textContent}});
const J=JSON.stringify;let pg=await open(),s=await S(pg);
ok('1 로그인 안 됨 → 그리기 전에 안내 + 로그인 버튼',s.pre&&s.btn&&/그리기 전에 로그인이 필요/.test(s.t),J(s.t));
ok('2 기록 AI_LOGIN_PRE 한 번 · 실패로 세지 않음',s.ev.join()==='AI_LOGIN_PRE',s.ev.join());
ok('3 명령줄에 오류 줄을 남기지 않음',!/Claude Code 로그인이 필요/.test(s.h));
if(SHOT)await pg.screenshot({path:SHOT+'/prelogin.png'});
push('engines',{codex:true,gemini:false});await pg.waitForTimeout(300);ok('4 AI 목록이 다시 와도 안내 유지',(await S(pg)).pre);
await pg.selectOption('#aiEngine','codex');await pg.waitForTimeout(300);ok('5 GPT 로 바꾸면 안내 사라짐',!(await S(pg)).v);
await pg.selectOption('#aiEngine','claude');await pg.waitForTimeout(600);ok('6 Claude 로 돌아오면 다시 안내',(await S(pg)).pre);
await pg.click('#aiLoginBtn');await pg.waitForTimeout(500);ok('7 버튼 → 로그인 창 요청(/login)',HUB.calls.includes('/login'));
HUB.auth={loggedIn:true,subscriptionType:'pro'};await pg.waitForTimeout(6600);s=await S(pg);
ok('8 로그인 끝나면 "로그인됐습니다" · 미리 안내 문구 없음',s.okk&&!s.pre&&/로그인됐습니다/.test(s.t),J(s.t));
push('ai',{kind:'start',engine:'claude'});push('ai',{kind:'error',engine:'claude',code:'login',text:'Claude Code 로그인이 필요합니다.',auth:{loggedIn:false}});await pg.waitForTimeout(400);s=await S(pg);
ok('9 실제 실패 안내는 예전 그대로(명령줄·버튼, 미리 안내 문구 없음)',s.btn&&!s.pre&&/Claude Code 로그인이 필요/.test(s.h)&&s.ev.includes('AI_FAIL_CLAUDE_LOGIN'),J(s));
await pg.context().close();
const quiet=async(n,o,eng)=>{const p=await open(o,eng);const q=await S(p);ok(n,!q.v&&!q.ev.includes('AI_LOGIN_PRE'),J(q.t));await p.context().close()};
await quiet('10 로그인돼 있음 → 안내 없음',{auth:{loggedIn:true,subscriptionType:'max'}});
await quiet('11 상태를 모름(null) → 안내 없음',{auth:null});
await quiet('12 PC 에 API 키 있음 → 안내 없음',{envKey:true});
await quiet('13 GPT 를 골라 쓰는 중 → 안내 없음',{},'codex');
await quiet('14 Claude Code 없음 → 안내 없음',{hello:{claudeCode:false,version:'1.0.8',engines:{codex:false,gemini:false}}});
await quiet('15 예전 연결 프로그램 → 업데이트 안내만',{hello:{claudeCode:true,version:'1.0.6',engines:{codex:true,gemini:false}}});
pg=await open({delay:2500});push('ai',{kind:'start',engine:'claude'});await pg.waitForTimeout(3000);
ok('16 확인 중에 그리기를 시작하면 → 안내 없음',!(await S(pg)).v);await pg.context().close();
ok('17 페이지 오류 0',!errs.length,errs.join(' | '));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();srv.closeAllConnections();srv.close();process.exit(R.every(Boolean)?0:1);
