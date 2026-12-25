// v1.10.62 요청서 확인 12-25 — 이름만 .dwg 인 파일 안내 · 커뮤니티 판넬·전기도면 '준비 중'
// node scripts/qa/req1225.mjs [서버주소] [스크린샷폴더]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const BASE=process.argv[2]||'http://localhost:8765',SHOT=process.argv[3];
const R=[];const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));R.push(!!c)};
const b=await chromium.launch();
const block=/coupang|googlesyndication|fonts\.g|youtube|ytimg|jsdelivr/;
for(const page of ['cad','cad-lab']){
  const ctx=await b.newContext({viewport:{width:1440,height:860},deviceScaleFactor:SHOT?2:1});
  await ctx.route(/supabase\.co/,r=>r.abort());await ctx.route(block,r=>r.abort());
  await ctx.addInitScript(()=>{try{sessionStorage.setItem('muccacad.news.seen','1')}catch(_){}});
  const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.goto(`${BASE}/${page}/?dev=1&new=1`);await pg.waitForTimeout(3500);
  ok(page+' 판 v1.10.62',await pg.evaluate(()=>/^v1\.10\.(6[2-9]|[7-9]\d)/.test(APP_VER)));
  await pg.evaluate(()=>{document.querySelectorAll('.modal,#mnWrap').forEach(x=>x.remove());window.__ev=[];const o=window.__muccaEvt;window.__muccaEvt=function(k,d){window.__ev.push(d&&d.cmd||k);return o&&o.apply(this,arguments)}});
  const DXF='  0\nSECTION\n  2\nENTITIES\n  0\nENDSEC\n  0\nEOF\n';
  const cases=[['DXF',DXF,/DXF 파일입니다/,/\.dxf 로/],['PDF','%PDF-1.7\n%aaaa\n1 0 obj',/PDF 파일입니다/,/\.pdf 로/],['ZIP','PK\u0003\u0004aaaaaaaaaaaaaaaaaaaaaaaa',/압축\(ZIP\)/,/압축을 푼/],['EMPTY','\0'.repeat(600),/비어 있는/,/다시 받은/],['ETC','SCDSA002 secured document body '.repeat(9),/DWG 도면 형식이 아닌/,/보안/],
    ['REAL','AC1032'+'\0'.repeat(900),/DWG 변환 실패/,/DXF/]];   // 진짜 DWG 머리글이 깨진 경우는 예전 안내 그대로
  for(const [k,body,m1,m2] of cases){
    const r=await pg.evaluate(async([k,body])=>{window.__ev=[];document.querySelectorAll('#openGauge').forEach(x=>x.remove());const u=new Uint8Array(body.length);for(let i=0;i<u.length;i++)u[i]=body.charCodeAt(i)&255;
      const name='t_'+k+'.dwg';await openSpecial(new File([u],name));
      const last=[...document.querySelectorAll('body *')].filter(x=>!x.children.length&&x.textContent.includes(name+':')).map(x=>x.textContent).pop()||'';
      const g=document.getElementById('openGauge');return {last,g:g?g.innerText:'',ev:window.__ev}},[k,body]);
    const real=k==='REAL';
    ok(`${page} ${k} 안내`,m1.test(r.last)&&m2.test(r.last)&&(real||m1.test(r.g)),r.last.slice(0,110));
    ok(`${page} ${k} 기록`,real?(r.ev.some(x=>/^DWG_FAIL_AC1032_/.test(x))&&!r.ev.some(x=>/^DWG_NOTDWG_/.test(x))):(r.ev.includes('DWG_NOTDWG_'+k)&&r.ev.some(x=>/^DWG_FAIL_NOTDWG_/.test(x))));
    if(SHOT&&page==='cad'&&k==='PDF')await pg.screenshot({path:SHOT+'/dwg_guide.png'});
  }
  ok(page+' 페이지 오류 없음',!errs.length,errs.join('|').slice(0,200));await ctx.close();
}
{ const pg=await b.newPage({viewport:{width:1200,height:760},deviceScaleFactor:SHOT?2:1}),errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.route(/supabase\.co/,r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));await pg.route(block,r=>r.abort());
  await pg.goto(BASE+'/community/');await pg.waitForTimeout(3500);
  const look=async q=>{await pg.fill('#qIn',q);await pg.press('#qIn','Enter');await pg.waitForTimeout(900);return pg.evaluate(()=>document.body.innerText)};
  for(const q of ['열반 판넬','제어 판넬','판넬','전기도면'])ok('커뮤니티 '+q+' → 준비 중',/제어 판넬·전기도면/.test(await look(q)));
  if(SHOT)await pg.screenshot({path:SHOT+'/community_panel.png'});
  for(const q of ['샌드위치 판넬','분전반'])ok('커뮤니티 '+q+' 은 새 항목 아님',!/제어 판넬·전기도면/.test(await look(q)));
  ok('커뮤니티 페이지 오류 없음',!errs.length,errs.join('|').slice(0,200)); }
await b.close();console.log(R.filter(Boolean).length+'/'+R.length);process.exit(R.every(Boolean)?0:1);
