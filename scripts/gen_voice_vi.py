# Giọng trẻ hơn: nâng cao độ ~14% (asetrate) mà giữ nguyên tốc độ (atempo)
import io, wave, subprocess, numpy as np
from piper import PiperVoice, SynthesisConfig
v = PiperVoice.load("/tmp/tts/vits-piper-vi_VN-vais1000-medium/vi_VN-vais1000-medium.onnx")
SR = v.config.sample_rate
def synth(t, ls):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        v.synthesize_wav(t, w, syn_config=SynthesisConfig(length_scale=ls, noise_scale=0.6, noise_w_scale=0.75))
    buf.seek(0)
    with wave.open(buf) as r:
        s = np.frombuffer(r.readframes(r.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    i = np.where(np.abs(s) > 0.01)[0]
    return s[max(0, i[0]-300): i[-1]+800]
parts = [("Đơn của bạn đã xong.", 1.08), ("Mời bạn ra quầy nhận món.", 1.08), ("Cảm ơn quý khách.", 1.12)]
gap = np.zeros(int(SR * 0.38), dtype=np.float32)
audio = np.concatenate(sum([[synth(t, ls), gap] for t, ls in parts], [])[:-1])
open("/tmp/raw.pcm", "wb").write((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg","-loglevel","error","-y","-f","s16le","-ar",str(SR),"-ac","1","-i","/tmp/raw.pcm",
  "-af","loudnorm=I=-15:TP=-1.5,apad=pad_dur=0.15,asetrate=24000*1.14,aresample=24000,atempo=1/1.14","-ar","24000","-b:a","64k","/tmp/don-xong.mp3"], check=True)
