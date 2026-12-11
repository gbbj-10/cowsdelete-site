// 강관비계 자동 작도 시험: node scripts/qa/scaffold.mjs [주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const URL0=process.argv[2]||'http://localhost:8765/cad/?dev=1', SHOT=process.argv[3];
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1500,height:900},deviceScaleFactor:SHOT?2:1});
await pg.route(/supabase\.co|coupang|googlesyndication|fonts\.g|youtube|ytimg/,r=>r.abort());
await pg.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}});
const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
const R=[];const ok=(n,c,x='')=>R.push((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));
await pg.goto(URL0);await pg.waitForTimeout(3500);
ok('1 양식 등록',await pg.evaluate(()=>PARTFORMS.list().some(f=>f.id==='scaffold')));
// 계산 정답
const q=await pg.evaluate(()=>MUCCA_SCAFFOLD.calc({L:9000,H:7200,span:1800,lift:1800,type:'double',W:900,gap:300,deck:'all',rail:true}).q);
ok('2 칸·단 수',q.nb===5&&q.nl===4&&q.nPost===12,JSON.stringify({nb:q.nb,nl:q.nl,nPost:q.nPost}));
ok('3 기둥 길이 합 (12본×8,200)',q.lenPost===12*8200,String(q.lenPost));
ok('4 띠장 합 (9,000×2줄×4단)',q.lenLedger===72000,String(q.lenLedger));
ok('5 발판 (2장×5칸×4단)',q.planks===40,String(q.planks));
ok('6 벽이음 (수평 5m·수직 5m 이하)',q.ties>=2*2,String(q.ties));
const q2=await pg.evaluate(()=>MUCCA_SCAFFOLD.calc({L:10000,H:8000,span:1850,lift:2000,type:'double',W:900,gap:300,deck:'top',rail:false}).q);
ok('7 나눠떨어지지 않는 연장 (10,000/1,850 → 6칸, 1,666.7)',q2.nb===6&&Math.abs(q2.bay-1666.67)<0.1&&q2.planks===12,JSON.stringify({nb:q2.nb,bay:q2.bay,planks:q2.planks}));
// 그리기
const before=await pg.evaluate(()=>doc.entities.length);
const r=await pg.evaluate(()=>{try{return PARTFORMS.draw('scaffold',{L:9000,H:7200})}catch(e){return {err:e.message}}});
const after=await pg.evaluate(()=>({n:doc.entities.length,layers:doc.layers.map(l=>l.name).filter(n=>/비계/.test(n)),tables:doc.entities.filter(e=>e.type==='table').length,dims:doc.entities.filter(e=>e.type==='dim').length,ds:doc.dimScale}));
ok('8 그리기 성공',!r.err&&after.n>before+100,(r.err||'')+' 객체 +'+(after.n-before));
ok('9 도면층 8개',after.layers.length===8,after.layers.join(','));
ok('10 물량표 1개·치수 있음',after.tables===1&&after.dims>=8,JSON.stringify(after));
await pg.evaluate(()=>zoomExtents());await pg.waitForTimeout(400);
if(SHOT)await pg.screenshot({path:SHOT+'/scaf_all.png'});
// 되돌리기
await pg.evaluate(()=>cad.undo());ok('11 Ctrl+Z 한 번에 다 지움',await pg.evaluate(b=>doc.entities.length===b,before));
// 단줄·큰 높이 경고
const w=await pg.evaluate(()=>MUCCA_SCAFFOLD.calc({L:20000,H:40000,span:1800,lift:1800,type:'single',W:900,gap:300,deck:'all',rail:true}).warn);
ok('12 31m 넘음·단줄 이격 경고',w.length===2,w.join(' / '));
// 범위 밖 값은 막음
const bad=await pg.evaluate(()=>{try{PARTFORMS.draw('scaffold',{span:2000});return 'drawn'}catch(e){return e.message}});
ok('13 기둥 간격 2,000 거절',/1850 이하/.test(bad),bad);
// 명령줄·짧은 말
await pg.fill('#cmdIn','비계 연장 30m 높이 10m');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(600);
const mt=await pg.evaluate(()=>{const m=[...document.querySelectorAll('.modal')].pop();return m?m.innerText:''});
ok('14 짧은 말 → 창 + 숫자 채움',/강관비계/.test(mt)&&await pg.evaluate(()=>[...document.querySelectorAll('.modal input')].some(i=>i.value==='30000')),mt.slice(0,80).replace(/\n/g,' '));
if(SHOT)await pg.screenshot({path:SHOT+'/scaf_form.png'});
await pg.evaluate(()=>{const b=[...document.querySelectorAll('.modal button')].find(x=>x.textContent==='그리기');b&&b.click()});await pg.waitForTimeout(800);
ok('15 창에서 그리기',await pg.evaluate(()=>doc.entities.filter(e=>e.layer==='비계-기둥').length>0));
await pg.evaluate(()=>cad.undo());
await pg.fill('#cmdIn','SCAFFOLD');await pg.press('#cmdIn','Enter');await pg.waitForTimeout(500);
ok('16 SCAFFOLD 명령',await pg.evaluate(()=>[...document.querySelectorAll('.modal')].some(m=>/강관비계/.test(m.innerText))));
await pg.evaluate(()=>document.querySelectorAll('.modal').forEach(m=>m.remove()));
// AI 명령 경로
const ai=await pg.evaluate(()=>{const r=runBatch([{cmd:'part_form',id:'scaffold',values:{L:6000,H:4000,type:'single',gap:600}}]);return {ok:r.ok,err:r.errors}});
ok('17 AI 명령(part_form) 단줄',ai.ok,JSON.stringify(ai.err));
ok('18 AI 안내에 scaffold',await pg.evaluate(()=>!!(window.LAB2D&&LAB2D.guide&&LAB2D.guide.includes('"scaffold"'))));
// DXF 내보내기 (새 도면층·표 포함)
const dx=await pg.evaluate(()=>{try{const s=exportDXF();return {ok:true,len:s.length,lay:(s.match(/비계-/g)||[]).length}}catch(e){return {ok:false,err:e.message}}});
ok('19 DXF 내보내기',dx.ok&&dx.len>1000,JSON.stringify(dx));
await pg.evaluate(()=>document.querySelectorAll('.modal').forEach(m=>m.remove()));
const fwd=await pg.evaluate(()=>{let opened=false;const o=PARTFORMS.open;PARTFORMS.open=function(){opened=true;return o.apply(this,arguments)};try{preCommand('비계 입면도에 치수 추가해줘')}catch(_){}PARTFORMS.open=o;document.querySelectorAll('.modal').forEach(m=>m.remove());return opened});
ok('21 고치라는 말은 창을 열지 않음(AI 로)',!fwd);
ok('20 페이지 오류 0',errs.length===0,errs.join('|').slice(0,300));
console.log(R.join('\n'));await b.close();
