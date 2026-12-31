(async()=>{
const q=new URLSearchParams(location.search); if(q.get('bench')!=='1')return;
const out={schema:'verdant-phase1-bench-v1.1-neon-low',track:'trackB_revP06_v4b',tier:'desktop_800k',timestamp_utc:new Date().toISOString(),ua:navigator.userAgent,viewport:innerWidth+'x'+innerHeight,dpr:devicePixelRatio,errors:[]};
addEventListener('error',e=>out.errors.push(String(e.message)));out.console=[];['log','warn','error'].forEach(k=>{const o=console[k];console[k]=(...a)=>{out.console.push(k+':'+a.map(x=>String(x)).join(' ').slice(0,300));o(...a)}});
try{ if(navigator.gpu){const a=await navigator.gpu.requestAdapter(); out.webgpu_adapter=a?{info:a.info||null,features:[...a.features],limits:{maxBufferSize:a.limits.maxBufferSize}}:null; out.webgpu=true;} else out.webgpu=false;}catch(e){out.webgpu=false;out.errors.push('gpu:'+e)}
try{const c=document.createElement('canvas');const gl=c.getContext('webgl2');const ext=gl&&gl.getExtension('WEBGL_debug_renderer_info');out.webgl2_renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;out.webgl2_vendor=ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null;}catch(e){}
// wait game ready max 120s
const t0=performance.now(); while(!window.__gameReady && performance.now()-t0<120000){await new Promise(r=>setTimeout(r,500));}
out.game_ready=!!window.__gameReady; out.load_ms=Math.round(performance.now()-t0);
// auto tour click if button exists
const btns=[...document.querySelectorAll('button')]; out.buttons=btns.map(b=>b.textContent.trim());
const tour=btns.find(b=>/tour|play/i.test(b.textContent)); if(tour)tour.click();
// warmup 10s, measure 50s rAF + drag orbit simulation via pointer events on canvas
const canvas=document.querySelector('canvas');
function drag(t){ if(!canvas)return; const x=innerWidth/2+Math.sin(t/3000)*200,y=innerHeight/2+Math.cos(t/4000)*80;
 canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerId:1})); }
if(canvas)canvas.dispatchEvent(new PointerEvent('pointerdown',{clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,pointerId:1}));
const frames=[]; let last=performance.now(); const start=last; let measured=false;
await new Promise(res=>{ function loop(now){ const dt=now-last; last=now; drag(now);
 if(now-start>=10000){ if(!measured){measured=true;frames.length=0;} else if(dt>0&&dt<1000)frames.push(dt); }
 if(now-start<60000) requestAnimationFrame(loop); else res(); } requestAnimationFrame(loop); });
if(canvas)canvas.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
frames.sort((a,b)=>a-b); const n=frames.length;
const mean=n?frames.reduce((s,v)=>s+v,0)/n:0;
const pct=p=>n?frames[Math.min(n-1,Math.floor(p*n))]:0;
out.frames=n; out.fps_mean=mean?+(1000/mean).toFixed(2):0;
out.fps_1pct_low=pct(0.99)?+(1000/pct(0.99)).toFixed(2):0;
out.frame_p50_ms=+pct(0.50).toFixed(2); out.frame_p95_ms=+pct(0.95).toFixed(2); out.frame_p99_ms=+pct(0.99).toFixed(2);
out.window_fps=window.__fps||null;
out.status_text=(document.getElementById('status')||{}).textContent||null;
out.heap_mb=performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null;
const rend=JSON.stringify(out.webgpu_adapter||'')+' '+(out.webgl2_renderer||'');
out.is_software_renderer=/swiftshader|llvmpipe|basic render/i.test(rend);
out.verdict=(!out.is_software_renderer&&out.game_ready&&out.fps_mean>=30&&out.fps_1pct_low>=22&&out.errors.length===0)?'PASS':'FAIL';
document.title='BENCH_DONE_'+out.verdict;
try{await fetch('/bench-result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(out)});}catch(e){}
const pre=document.createElement('pre');pre.id='bench-json';pre.textContent=JSON.stringify(out,null,2);document.body.appendChild(pre);
})();
