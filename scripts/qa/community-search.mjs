import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const b=await chromium.launch();const pg=await b.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));await pg.route(/supabase\.co/,r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));await pg.route(/fonts\.g/,r=>r.abort());
await pg.goto(process.argv[2]||'http://localhost:8765/community/',{waitUntil:'load'});await pg.waitForTimeout(4000);
const inp=await pg.$('#qIn');console.log('input',!!inp);
for(const q of ['lm가이드 30','수목','장애인','LM 가이드','tree','2단 스퍼어기어']){await inp.fill(q);await inp.press('Enter');await pg.waitForTimeout(1500);
  const t=await pg.evaluate(()=>{const m=document.body.innerText.match(/[^\n]{0,50}준비 중[^\n]{0,30}/);return m?m[0]:'(없음)'});console.log(q,'→',t.replace(/\s+/g,' ').slice(0,140))}
console.log('errors',errs);await b.close();
