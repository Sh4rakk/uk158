async (page)=>{const br=page.context().browser(),o={};
for(const [w,h,d] of [[1440,900,1],[390,844,3]]){const c=await br.newContext({viewport:{width:w,height:h},deviceScaleFactor:d,hasTouch:w<900,isMobile:w<900});const p=await c.newPage();
await p.goto('http://localhost:4318/',{waitUntil:'load'});await p.evaluate(()=>document.querySelector('.zee').scrollIntoView({behavior:'instant'}));
const r=[];for(let k=0;k<4;k++){await p.waitForTimeout(1500);r.push(await p.evaluate(async()=>{let n=0;const t=performance.now();await new Promise(r=>{const f=()=>{n++;performance.now()-t>2000?r():requestAnimationFrame(f)};f()});const c=document.querySelector('.zee canvas');return [c.width,c.height,n/2]}))}
o[w]={r,gpu:await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})};await c.close()}
await page.close();return JSON.stringify(o)}
