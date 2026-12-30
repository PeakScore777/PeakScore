"""Measures the room in a real Chrome: python3 profile.py [label] [url path] [seconds] [WxH] [CPU slowdown]
Intercepts WebGL2, requestAnimationFrame and React commits, so the numbers come from the running page.
On a machine without GPU the frame rate is that of a software renderer: compare before/after, not with a PC."""
import sys, json
from playwright.sync_api import sync_playwright
label = sys.argv[1] if len(sys.argv) > 1 else "now"; path = sys.argv[2] if len(sys.argv) > 2 else "/dev/nemesis/play?at=c1b2&tier=high"
secs = float(sys.argv[3]) if len(sys.argv) > 3 else 25; w, h = map(int, (sys.argv[4] if len(sys.argv) > 4 else "1280x720").split("x"))
HOOK = """(()=>{const P=window.__prof={draws:0,tris:0,up:0,upBytes:0,upMs:0,upMax:0,prog:0,progMs:0,lost:0,canvases:0,commits:0,js:[],dt:[],mark:0,tex:new Map(),long:[],t0:performance.now(),first:0};
const G=WebGL2RenderingContext.prototype;const wrap=(n,f)=>{const o=G[n];if(o)G[n]=function(...a){return f.call(this,o,a)}};
const tri=(m,c)=>m===4?c/3:0;
wrap('drawElements',function(o,a){P.draws++;P.tris+=tri(a[0],a[1]);return o.apply(this,a)});wrap('drawArrays',function(o,a){P.draws++;P.tris+=tri(a[0],a[2]);return o.apply(this,a)});
wrap('drawElementsInstanced',function(o,a){P.draws++;P.tris+=tri(a[0],a[1])*a[4];return o.apply(this,a)});
wrap('linkProgram',function(o,a){P.prog++;const t=performance.now();const r=o.apply(this,a);P.progMs+=performance.now()-t;return r});
const size=a=>{const s=a[a.length-1];if(s&&(s.width||s.videoWidth))return s.width*s.height*4;if(s&&s.byteLength)return s.byteLength;return 0};
for(const n of['texImage2D','texSubImage2D'])wrap(n,function(o,a){const t=performance.now();const r=o.apply(this,a);const d=performance.now()-t;const b=(n==='texSubImage2D'&&a.length===9&&a[4]&&a[5])?a[4]*a[5]*4:size(a);if(b>4096){P.up++;P.upBytes+=b;P.upMs+=d;P.upMax=Math.max(P.upMax,d)}return r});
const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...r){const c=gc.call(this,k,...r);if(c&&/webgl/.test(k)&&!this.__s){this.__s=1;P.canvases++;this.addEventListener('webglcontextlost',()=>P.lost++)}return c};
const raf=window.requestAnimationFrame.bind(window);let last=0;window.requestAnimationFrame=f=>raf(t=>{const a=performance.now();f(t);P.js.push(performance.now()-a);});
const beat=t=>{if(last)P.dt.push(t-last);last=t;raf(beat)};raf(beat);
window.__REACT_DEVTOOLS_GLOBAL_HOOK__={renderers:new Map(),supportsFiber:true,inject(){return 1},onCommitFiberRoot(){P.commits++},onCommitFiberUnmount(){},onPostCommitFiberRoot(){},checkDCE(){}};
try{new PerformanceObserver(l=>l.getEntries().forEach(e=>P.long.push(e.duration))).observe({entryTypes:['longtask']})}catch{}
P.reset=()=>{for(const k of['draws','tris','up','upBytes','upMs','upMax','prog','progMs','commits','lost','canvases'])P[k]=0;P.js=[];P.dt=[];P.long=[]};})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": w, "height": h}); pg.add_init_script(HOOK); net = []
    pg.on("response", lambda r: net.append(r.url) if "/nemesis/" in r.url and "/dev/" not in r.url and "_next" not in r.url else None)
    slow = int(sys.argv[5]) if len(sys.argv) > 5 else 1  # CPU slowdown applied by Chrome itself; it does not make the GPU slower
    if slow > 1: b.contexts[0].new_cdp_session(pg).send("Emulation.setCPUThrottlingRate", {"rate": slow})
    pg.goto("http://localhost:3100" + path); pg.wait_for_selector("main[data-ready=true]", timeout=180000)
    load = pg.evaluate("performance.now()"); boot = pg.evaluate("({p:__prof.prog,pm:__prof.progMs,mb:__prof.upBytes/1e6})"); n0 = len(net)
    pg.wait_for_timeout(1500); pg.evaluate("__prof.reset()"); pg.wait_for_timeout(int(secs * 1000))
    r = pg.evaluate("""(()=>{const P=__prof,q=(a,k)=>{a=[...a].sort((x,y)=>x-y);return a.length?+a[Math.min(a.length-1,Math.floor(a.length*k))].toFixed(1):0};const n=P.dt.length||1;const m=__room?.current?.debug?.();const i=m?.gl?.info?.memory;
      return {frames:n,fps:+(1000/(P.dt.reduce((a,b)=>a+b,0)/n)).toFixed(1),low1:+(1000/q(P.dt,.99)).toFixed(1),jsMedian:q(P.js,.5),jsP99:q(P.js,.99),drawsPerFrame:Math.round(P.draws/n),trisPerFrame:Math.round(P.tris/n),texUploads:P.up,texMB:+(P.upBytes/1e6).toFixed(1),texUploadMs:Math.round(P.upMs),texUploadMaxMs:+P.upMax.toFixed(1),shadersCompiledPlaying:P.prog,reactCommits:P.commits,longTasks:P.long.length,longMax:Math.round(Math.max(0,...P.long)),contextLost:P.lost,newCanvases:P.canvases,geometries:i?.geometries,textures:i?.textures,heapMB:Math.round((performance.memory?.usedJSHeapSize||0)/1e6)}})()""")
    r.update(loadMs=round(load), shadersAtLoad=boot["p"], assetsRequested=n0, assetsReloadedWhilePlaying=len([u for i, u in enumerate(net) if i >= n0 and u in net[:i]]), assetsStreamedWhilePlaying=len(set(net[n0:]) - set(net[:n0])))
    print(label, json.dumps(r)); b.close()
