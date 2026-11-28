import numpy as np, subprocess, os, sys, wave, io
from piper import PiperVoice, SynthesisConfig
voice = PiperVoice.load("/tmp/tts/vits-piper-vi_VN-vais1000-medium/vi_VN-vais1000-medium.onnx")
SR = voice.config.sample_rate
def synth(text):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        voice.synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1.05))
    buf.seek(0)
    with wave.open(buf) as r:
        return np.frombuffer(r.readframes(r.getnframes()), dtype=np.int16).astype(np.float32) / 32768
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
D = ["không","một","hai","ba","bốn","năm","sáu","bảy","tám","chín"]
def num(n):
    if n < 10: return D[n]
    t, u = divmod(n, 10)
    head = "mười" if t == 1 else D[t] + " mươi"
    if u == 0: return head
    if u == 1 and t > 1: return head + " mốt"
    if u == 4 and t > 1: return head + " tư"
    if u == 5: return head + " lăm"
    return head + " " + D[u]
items = {"pre": "Đơn số", "post": "của bạn đã xong. Mời bạn ra quầy nhận món.", "generic": "Đơn của bạn đã xong. Mời bạn ra quầy nhận món."}
for k, w in zip("ABCDEFGH", ["A","Bê","Xê","Đê","E","Ép","Giê","Hát"]): items[f"l{k}"] = w
for n in range(1, 100): items[f"n{n}"] = num(n)
for key, text in items.items():
    s = synth(text)
    # cắt lặng đầu/cuối
    idx = np.where(np.abs(s) > 0.01)[0]
    if len(idx): s = s[max(0, idx[0]-500): idx[-1]+1500]
    raw = (np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes()
    subprocess.run(["ffmpeg","-loglevel","error","-y","-f","s16le","-ar",str(SR),"-ac","1","-i","-",
                    "-b:a","40k","-ar","22050", f"{out}/{key}.mp3"], input=raw, check=True)
print(len(items), "files")
