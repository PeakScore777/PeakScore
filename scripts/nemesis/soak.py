"""Plays the real campaign on its own for a while and watches the memory: python3 soak.py [seconds] [tier]
Skips lines, answers the cases and writes a defence. Prints the heap after a garbage collection, and what the GPU holds."""
import sys, time
from playwright.sync_api import sync_playwright
secs = int(sys.argv[1]) if len(sys.argv) > 1 else 500; tier = sys.argv[2] if len(sys.argv) > 2 else "low"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 720, "height": 405}); cdp = pg.context.new_cdp_session(pg); bad = []
    pg.on("pageerror", lambda e: bad.append(str(e)[:200])); pg.on("requestfailed", lambda r: bad.append(r.url[:120]) if "/nemesis/" in r.url else None)
    pg.goto("http://localhost:3100/dev/nemesis/actor"); pg.evaluate("localStorage.setItem('peakscore:nemesis:settings:v1',JSON.stringify({voice:false}))")
    pg.goto(f"http://localhost:3100/dev/nemesis/play?at=case&case=precio-del-progreso&tier={tier}"); pg.wait_for_selector("main[data-ready=true]", timeout=240000)
    t0 = time.time(); due = 0; seen = set(); cases = 0; was = ""
    while time.time() - t0 < secs:
        t = time.time() - t0
        if t >= due:
            cdp.send("HeapProfiler.collectGarbage"); due += secs / 10
            m = pg.evaluate("(()=>{const i=__room.current?.debug()?.gl?.info;return [Math.round(performance.memory.usedJSHeapSize/1e5)/10,i?.memory.geometries,i?.memory.textures,i?.programs?.length]})()")
            print(f"{t:5.0f}s heap {m[0]} MB, geometries {m[1]}, textures {m[2]}, programs {m[3]}, lines {len(seen)}, cases {cases}, errors {len(bad)}", flush=True)
        stage = pg.evaluate("document.querySelector('section[data-stage]')?.dataset.stage ?? ''")
        if was == "resolution" and stage != "resolution": cases += 1
        was = stage; seen.add(pg.evaluate("document.querySelector('p[class*=subtitle]')?.innerText ?? ''"))
        try:
            if stage in ("question", "question2") and not pg.locator("section button[class*=primary]").count(): pg.keyboard.press("abcd"[int(t) % 4])
            elif stage:
                if stage == "defence": pg.locator("textarea").fill("Porque la evidencia lo muestra; aunque reconozco otras causas, por lo tanto compararía antes y después con otro grupo y más datos.", timeout=3000)
                pg.locator("section button[class*=primary]").last.click(timeout=3000)
            else: pg.keyboard.press("Enter")
        except Exception: pass
        pg.wait_for_timeout(900)
    print("errors:", bad[:5]); b.close()
