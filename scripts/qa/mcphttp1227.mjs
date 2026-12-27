/* 연결 프로그램 v1.0.9 시험 (로그인·AI 사용량 없음): node scripts/qa/mcphttp1227.mjs
   가짜 claude 가 받은 설정 파일을 그대로 진짜 Claude Code 의 연결 확인(mcp list)에 넘긴다. 빈 HOME 사용 */
import {spawn,spawnSync} from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const oldSrc=path.resolve('scripts/mucca-mcp-1.0.8.js'), newSrc=path.resolve('scripts/mucca-mcp-1.0.9.js'), O='http://localhost:8765';
let n=0,bad=0; const ok=(c,t,x='')=>{n++;if(!c)bad++;console.log((c?'PASS ':'FAIL ')+t+(x?' — '+x:''))}, wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(src,ver,full){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'mucca-')), PORT=17440+Math.floor(Math.random()*400), B='http://127.0.0.1:'+PORT, post=(p,b)=>fetch(B+p,{method:'POST',headers:{origin:O,'content-type':'application/json'},body:JSON.stringify(b)});
 const pre=path.join(home,'pre.cjs'); fs.writeFileSync(pre,"process.execPath='/bin/true';"); /* 앱 실행 파일이 Node 로 안 되는 PC 흉내 */
 const fake=path.join(home,'claude'); fs.writeFileSync(fake,'#!/bin/sh\ncase "$1" in --version) echo "2.1.358 (Claude Code)";; auth) echo \'{"loggedIn":true}\';; *) cat >/dev/null; echo "$NO_PROXY" > "$HOME/noproxy"; echo \'{"type":"result","subtype":"success","is_error":false,"result":"ok"}\';; esac\n',{mode:0o755});
 const env={...process.env,HOME:home}; for(const k of Object.keys(env))if(/^(CLAUDE|ANTHROPIC)/.test(k))delete env[k];
 const hub=spawn('node',['-r',pre,src,'--hub'],{env:{...env,MUCCA_PORT:String(PORT),MUCCA_CLAUDE:fake},stdio:'ignore'});
 try{
  let st;for(let i=0;i<60&&!st;i++){await wait(200);st=await fetch(B+'/status').then(r=>r.json()).catch(()=>null)}
  ok(st&&st.version===ver,ver+' 켜짐');
  const S=JSON.parse(fs.readFileSync(path.join(home,'.mucca-cad/state.json')));
  const calls=[],es=await fetch(B+'/events?code='+S.code,{headers:{origin:O}});
  (async()=>{let b='';for await(const c of es.body){b+=Buffer.from(c).toString();let i;while((i=b.indexOf('\n\n'))>=0){const x=b.slice(0,i);b=b.slice(i+2);const e=/event: (.*)/.exec(x),d=/data: (.*)/.exec(x);if(!d||e&&e[1]==='ai')continue;const j=JSON.parse(d[1]);if(j.id!=null){calls.push(j);setTimeout(()=>post('/reply',{code:S.code,id:j.id,ok:true,result:{note:'시험 도면'}}),12000)}}}})().catch(()=>{});
  const pr=await post('/prompt',{code:S.code,text:'시험',newChat:true}).then(r=>r.json()); ok(pr.ok,ver+' 입력칸 요청 접수',pr.error||''); await wait(1500);
  const cfg=JSON.parse(fs.readFileSync(path.join(home,'.mucca-cad/claude-mcp.json')));
  if(!full){const c=cfg.mcpServers.mucca,r=spawnSync(c.command,c.args,{env:{...env,...c.env},input:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{}})+'\n',encoding:'utf8',timeout:9000});
   ok(c.command==='/bin/true'&&!r.stdout,'옛 판: 앱 실행 파일로 켜면 대답 없이 닫힘 (PC 결과와 같은 모양)');return}
  const proj=path.join(home,'p');fs.mkdirSync(proj);
  const add=spawnSync('claude',['mcp','add-json','-s','user','mucca',JSON.stringify({type:'stdio',...cfg.mcpServers.mucca})],{env,cwd:proj,encoding:'utf8',timeout:60000});
  const li=spawnSync('claude',['mcp','list'],{env:{...env,NO_PROXY:'127.0.0.1,localhost'},cwd:proj,encoding:'utf8',timeout:90000});
  const line=(li.stdout+li.stderr).split('\n').filter(l=>/mucca/.test(l)).join(' ').replace(S.secret,'***'); const con=/✔|✓|Connected/.test(line)&&!/Fail|✘|✗/.test(line);
  ok(con,'새 판: 진짜 Claude Code 가 연결됨',line.slice(-60)||(add.stderr+li.stderr).slice(0,200));
  ok(/127\.0\.0\.1/.test(fs.readFileSync(path.join(home,'noproxy'),'utf8')),'회사 프록시가 있어도 127.0.0.1 은 바로');
  ok((fs.statSync(path.join(home,'.mucca-cad/claude-mcp.json')).mode&0o77)===0,'설정 파일은 본인만 읽기');
  const H={'content-type':'application/json',accept:'application/json, text/event-stream',authorization:'Bearer '+S.secret}, rpc=(m,h=H)=>fetch(B+'/mcp',{method:'POST',headers:h,body:JSON.stringify(m)}), ping={jsonrpc:'2.0',id:1,method:'ping'};
  ok((await rpc(ping)).status===200,'비밀값 있으면 통과');
  ok((await rpc(ping,{'content-type':'application/json'})).status===403,'비밀값 없으면 막음');
  ok((await rpc(ping,{...H,authorization:'Bearer x'})).status===403,'비밀값 틀리면 막음');
  ok((await rpc(ping,{...H,origin:'https://evil.example'})).status===403,'다른 사이트에서 오면 막음');
  ok((await rpc(ping,{...H,origin:O})).status!==200,'허용 사이트의 브라우저도 못 씀');
  ok((await fetch(B+'/mcp',{headers:H})).status===405,'GET 405'); ok((await rpc({jsonrpc:'2.0',method:'notifications/initialized'})).status===202,'알림 202');
  const tl=await (await rpc({jsonrpc:'2.0',id:2,method:'tools/list'})).json(); ok(tl.result.tools.length===7,'도구 7개');
  const t=await (await rpc({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'mucca_state',arguments:{}}})).text();
  ok(t.includes(': ka')&&t.includes('시험 도면'),'12초 걸리는 도구도 답을 받음');
  const px=spawnSync('node',[src,'--proxy'],{env:{...env,MUCCA_PORT:String(PORT)},input:JSON.stringify({jsonrpc:'2.0',id:9,method:'tools/list'})+'\n',encoding:'utf8',timeout:9000}); ok(/"id":9/.test(px.stdout),'옛 방식(--proxy)도 그대로 — GPT·Gemini 용');
 }finally{hub.kill()}
}
await run(oldSrc,'1.0.8',false); await run(newSrc,'1.0.9',true);
console.log(`${n-bad}/${n}`);process.exit(bad?1:0);
