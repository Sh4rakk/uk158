async (page)=>{const S='C:/Users/jgnod/AppData/Local/Temp/claude/s/964749079963/scratchpad/T-',br=page.context().browser(),o={},errs=[];
const H={'access-control-allow-origin':'*'};
const open=async(opt,weer=true)=>{const c=await br.newContext(opt);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.route('https://*.open-meteo.com/**',r=>!weer?r.abort():r.fulfill({json:{current:{time:'2026-12-14T15:30',wave_height:1.34,wave_period:5.3,sea_surface_temperature:8.3,wind_speed_10m:8.8,wind_direction_10m:233}},headers:H}));
await p.goto('http://localhost:4318/',{waitUntil:'load'});return [c,p]};
const naar=async p=>{await p.evaluate(()=>document.querySelector('.zee').scrollIntoView({behavior:'instant'}));await p.waitForTimeout(3000)};
const beeld=async p=>(await p.locator('.zee canvas').screenshot()).toString('base64');
{const [c,p]=await open({viewport:{width:1280,height:800}});await naar(p);const a=await beeld(p);await p.waitForTimeout(400);const b=await beeld(p);await p.locator('.zee [data-pauze]').click();await p.waitForTimeout(1500);const d=await beeld(p);await p.waitForTimeout(600);const e=await beeld(p);o.beweegt=a!==b;o.pauzeStil=d===e;await c.close()}
{const [c,p]=await open({viewport:{width:1280,height:800},reducedMotion:'reduce'});await naar(p);o.rustig=await p.evaluate(()=>({canvas:document.querySelector('.zee canvas').className,knop:document.querySelector('.zee [data-pauze]').hidden,cijfers:document.querySelector('.zee__cijfers').innerText.slice(0,40),kop:document.querySelector('.zee__kop').innerText,foto:getComputedStyle(document.querySelector('.zee__beeld')).backgroundImage.slice(-30)}));await p.screenshot({path:S+'rustig.png'});await c.close()}
{const [c,p]=await open({viewport:{width:1280,height:800}},false);await naar(p);o.geenWeer=await p.evaluate(()=>[document.querySelector('[data-zeetekst]').textContent,document.querySelector('.zee canvas').className,document.querySelector('.zee__kop').innerText]);await c.close()}
{const [c,p]=await open({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true});await naar(p);await p.screenshot({path:S+'rustigtel.png'});await c.close()}
{const c=await br.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});const p=await c.newPage();await p.goto('http://localhost:4318/');o.geenJs=await p.locator('.zee').isVisible();await c.close()}
o.maten={};for(const [w,h] of [[320,568],[360,640],[390,844],[430,932],[768,1024],[844,390],[1024,768],[1920,1080],[2560,1300]]){const [c,p]=await open({viewport:{width:w,height:h},hasTouch:w<900,isMobile:w<900});await naar(p);
o.maten[w+'x'+h]=await p.evaluate(()=>{const r=q=>{const e=document.querySelector(q).getBoundingClientRect();return [e.top,e.bottom,e.height].map(Math.round)};const k=r('.zee .pauze');const m=document.querySelector('.kop__menu').getBoundingClientRect();return {over:document.documentElement.scrollWidth-innerWidth,knop:k,menuTop:Math.round(m.top),kop:r('.zee__kop'),doek:r('.zee__beeld')}});
if([320,844,768].includes(w))await p.screenshot({path:S+w+'.png'});await c.close()}
await page.close();return JSON.stringify({o,errs},null,1)}
