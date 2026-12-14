async (page)=>{const S='C:/Users/jgnod/AppData/Local/Temp/claude/s/964749079963/scratchpad/P-',br=page.context().browser();
for(const [n,w,h,d] of [['breed',1600,1000,1],['tel',430,868,2]]){const c=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:d,isMobile:w<900,hasTouch:w<900});const p=await c.newPage();
await p.route('https://*.open-meteo.com/**',r=>r.abort());await p.goto('http://localhost:4318/',{waitUntil:'load'});await p.evaluate(()=>document.querySelector('.zee').scrollIntoView({behavior:'instant'}));await p.waitForTimeout(3500);
await p.addStyleTag({content:'.zee__kop,.zee__draai,.zee .pauze,.kop{visibility:hidden!important}.kop *{visibility:hidden!important}'});await p.locator('.zee__beeld').screenshot({path:S+n+'.png'});await c.close()}
await page.close();return 'ok'}
