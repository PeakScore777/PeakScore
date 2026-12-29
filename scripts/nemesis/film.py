"""Films Nemesis speaking with the voice of the game, frame by frame, so the
result keeps its rhythm even on a machine without a GPU.

    python3 scripts/nemesis/film.py out.mp4 [http://localhost:3100]

Needs the dev server, Playwright and ffmpeg. The picture is the real character
(same model, material, acting and mouth as the campaign) on the neutral bench of
/dev/nemesis/actor. It is not a recording of real-time performance.
"""
import base64, json, os, subprocess, sys, tempfile
import numpy as np
from playwright.sync_api import sync_playwright

out = sys.argv[1]; base = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:3100"
W, H, FPS = 960, 720, 25
# text (must be one of the recorded lines), emotion, gesture, second at which she is interrupted
SCRIPT = json.loads(os.environ.get("NEMESIS_SCRIPT", "null")) or [
    ["La represa Umbral. Cuarto año, dos de la mañana, once días de lluvia. Abajo, el valle de Orsa: dos mil personas durmiendo.", "neutral", "relaxed", None],
    ["A las cinco y doce el muro cedió. Cuarenta y una personas no llegaron a la carretera. Me sé sus nombres. Los digo en orden cuando no hay nadie.", "sad", "tilt", None],
    ["Yo avisé. Eso es lo que recuerdo. Dije que evacuaran y no me escucharon. Quédate con esa frase, porque sobre ella construí todo lo demás.", "angry", "clench", 5.2],
]
SETUP = """()=>{ const n=window.__nemesis,{actor,camera,scene,THREE}=n; document.querySelector('nextjs-portal')?.remove(); scene.children.filter(c=>c.type==='GridHelper').forEach(c=>c.visible=false);
 n.renderer.setPixelRatio(1); n.shot=(t,total)=>{ const k=t/total, e=k*k*(3-2*k); camera.fov=24; camera.updateProjectionMatrix(); camera.position.set(.34-.22*e,1.53+.03*e,1.75-.62*e); camera.lookAt(0,1.44+.07*e,0); };
 n.shot(0,1); actor.setLookTarget(camera.position); n.step(1.2); }"""
frames = tempfile.mkdtemp(); count = 0; sound = np.zeros(int(48000 * 120), np.float32); clock = 0.0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": W, "height": H}); pg.goto(base + "/dev/nemesis/actor"); pg.wait_for_function("window.__nemesis", timeout=120000); pg.evaluate(SETUP)
    for text, emotion, gesture, cut in SCRIPT:
        info = pg.evaluate("""async ([text,emotion,gesture])=>{ const n=window.__nemesis; n.l=await n.line(text,emotion); n.actor.setEmotion(emotion); n.actor.setGesture(gesture); n.actor.setListening(false);
          const u=new Uint8Array(n.l.pcm.buffer.slice(n.l.pcm.byteOffset,n.l.pcm.byteOffset+n.l.pcm.byteLength)); let s=''; for(let i=0;i<u.length;i+=32768) s+=String.fromCharCode(...u.subarray(i,i+32768)); return [n.l.seconds,btoa(s)]; }""", [text, emotion, gesture])
        lead = 0.7; pcm = np.frombuffer(base64.b64decode(info[1]), np.float32).copy(); said = min(cut or 1e9, info[0]); total = lead + said + (2.4 if cut else 0.7)
        pcm = pcm[: int(said * 48000)]; fade = np.linspace(1, 0, 1200); pcm[-1200:] *= fade
        at = int((clock + lead) * 48000); sound[at : at + len(pcm)] += pcm
        for i in range(round(total * FPS)):
            jpg = pg.evaluate("""([t,dt,lead,said,cut,total])=>{ const n=window.__nemesis,a=n.actor,s=t-lead; const on=s>=0&&s<said;
              a.setSpeaking(on); if(on){ a.setVoiceLevel(n.l.mouth(s,a.visemes)); } else { a.setVoiceLevel(0); for(const k in a.visemes) a.visemes[k]=0; if(cut&&s>=said) a.setListening(true); }
              n.shot(t,total); a.update(dt); n.renderer.render(n.scene,n.camera); return n.renderer.domElement.toDataURL('image/jpeg',.93).slice(23); }""", [i / FPS, 1 / FPS, lead, said, bool(cut), total])
            open(f"{frames}/{count:05d}.jpg", "wb").write(base64.b64decode(jpg)); count += 1
        clock += round(total * FPS) / FPS; print(emotion, round(info[0], 1), "s", count, "fotogramas", flush=True)
    b.close()
sound = np.clip(sound[: int(clock * 48000)], -1, 1); sound.tofile(f"{frames}/voice.f32")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{frames}/%05d.jpg", "-f", "f32le", "-ar", "48000", "-ac", "1", "-i", f"{frames}/voice.f32", "-c:v", "libx264", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], check=True)
print(out, frames)
