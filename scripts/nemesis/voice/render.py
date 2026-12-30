"""Records the fixed lines of Nemesis with Kokoro (open weights, runs offline) and writes when each sound happens.

  npx tsx scripts/nemesis/voice/lines.mts > lines.json
  python3 render.py lines.json <kokoro dir> public/nemesis/voice

Needs: pip install kokoro-onnx onnx; ffmpeg; kokoro-v1.0.onnx and voices-v1.0.bin in <kokoro dir>.
Only missing lines are recorded; files whose text no longer exists are deleted.
index.json: { key: [seconds, "viseme letters", [start of each, in centiseconds]] }
"""
import json, os, subprocess, sys, tempfile
import numpy as np, onnx, soundfile as sf
from kokoro_onnx import Kokoro

lines, tts, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]
timed = f"{tts}/kokoro-timed.onnx"
if not os.path.exists(timed):   # the durations are inside the network: this only lets them out
    m = onnx.load(f"{tts}/kokoro-v1.0.onnx")
    m.graph.node.append(onnx.helper.make_node("Cast", ["/encoder/Clip_output_0"], ["duration"], to=onnx.TensorProto.INT64))
    m.graph.output.append(onnx.helper.make_tensor_value_info("duration", onnx.TensorProto.INT64, None)); onnx.save(m, timed)
k = Kokoro(timed, f"{tts}/voices-v1.0.bin")
voice = k.get_voice_style("ef_dora")
english = voice * .45 + k.get_voice_style("af_kore") * .55   # the same woman in English: half her own timbre, half a native one
# colder and slower the more it hurts; the calm of the threat is the slowest
SPEED = {"neutral": 1.00, "angry": 1.07, "sad": .90, "remorse": .88, "vengeance": .86}
PITCH = .955            # a little lower than the original voice
LAG = 0.0
V = {}                  # one letter per mouth shape, see lib/nemesis/recorded.ts
for letter, phones in {"P": "pbmβ", "F": "fv", "T": "θð", "D": "tdɾlɫ", "K": "kgɣxqh", "C": "ʧʤʃʒʝɟʎ", "S": "sz", "N": "nŋɲ", "R": "rɹ", "a": "aæɑɐʌAI", "e": "eɛəɜᵊ", "i": "iɪj", "o": "oɔOYW", "u": "uʊw"}.items():
    for p in phones: V[p] = letter
index_path = f"{out}/index.json"
index = json.load(open(index_path)) if os.path.exists(index_path) else {}
os.makedirs(out, exist_ok=True)
for n, l in enumerate(lines):
    path = f"{out}/{l['key']}.mp3"
    if l["key"] in index and os.path.exists(path): continue
    audio, rate, timing = k.create_timed(l["text"].replace("«", "").replace("»", "").replace("—", ","), english if l.get("lang") == "en" else voice, speed=SPEED[l["emotion"]], lang="en-us" if l.get("lang") == "en" else "es-419", sentence_pause=.42, clause_pause=.12)
    letters, starts = "", []
    last = 0.0
    for t in timing:
        for i, ch in enumerate(t.phoneme):
            letter = V.get(ch)
            a, b = t.start, t.end
            if ch in "ˈˌː ": continue
            letters += letter or "_"; starts.append(round((a / PITCH + LAG) * 100)); last = b
    letters += "_"; starts.append(round(last / PITCH * 100))
    with tempfile.NamedTemporaryFile(suffix=".wav") as w:
        sf.write(w.name, audio, rate)
        # lower pitch, a very short metallic reflection, and an even level
        fx = f"asetrate={round(rate * PITCH)},aresample=24000,highpass=f=85,aecho=0.92:0.5:9|17:0.16|0.09,acompressor=threshold=-20dB:ratio=2.6:attack=8:release=140,loudnorm=I=-17:TP=-1.5:LRA=9,aresample=24000"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w.name, "-af", fx, "-ac", "1", "-b:a", "40k", path], check=True)
    index[l["key"]] = [round(len(audio) / rate / PITCH, 2), letters, starts]
    json.dump(index, open(index_path, "w"), separators=(",", ":"))
    print(n + 1, len(lines), l["key"], index[l["key"]][0], flush=True)
keys = {l["key"] for l in lines}
for f in os.listdir(out):
    if f.endswith(".mp3") and f[:-4] not in keys: os.remove(f"{out}/{f}")
index = {a: b for a, b in index.items() if a in keys}
json.dump(index, open(index_path, "w"), separators=(",", ":"))
print("seconds", round(sum(v[0] for v in index.values())), "files", len(index))
