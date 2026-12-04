"""Score for the Shaffof brag video: 120 BPM, D minor, one grid from frame 0."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
from scipy.io import wavfile

SR = 48000
T = 120.0
N = int(SR * T)
BEAT = 0.5
rng = np.random.default_rng(7)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a=0.005, d=0.2, s=0.0, r=0.05, hold=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    dec = s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4))
    e = np.where(t < a, e, dec)
    if hold is not None:
        e = e * np.clip((hold + r - t) / r, 0, 1)
    return e


def lp(x, fc, order=2):
    return sosfilt(butter(order, fc, "low", fs=SR, output="sos"), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, "high", fs=SR, output="sos"), x)


def add(bus, x, t0, g=1.0):
    i = int(round(t0 * SR))
    if i >= N:
        return
    x = x[: N - i]
    bus[i : i + len(x)] += g * x


def tone(m, dur, kind="sine", a=0.005, d=0.3, s=0.0, r=0.08, detune=0.0):
    n = int((dur + r) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    if kind == "sine":
        w = np.sin(2 * np.pi * f * t)
    elif kind == "saw":
        w = sum(((2 * ((t * f * (1 + dd)) % 1) - 1)) for dd in (-detune, 0, detune)) / 3
    elif kind == "tri":
        w = 2 * np.abs(2 * ((t * f) % 1) - 1) - 1
    return w * env(n, a, d, s, r, hold=dur)


def reverb(x, wet=0.25):
    out = np.zeros_like(x)
    for dl, g in ((1557, 0.84), (1617, 0.83), (1491, 0.85), (1422, 0.84), (1277, 0.82), (1356, 0.83)):
        den = np.zeros(dl + 1); den[0] = 1; den[-1] = -g
        out += lfilter([1], den, x)
    out /= 6
    for dl, g in ((225, 0.5), (556, 0.5), (441, 0.5)):
        num = np.zeros(dl + 1); num[0] = -g; num[-1] = 1
        den = np.zeros(dl + 1); den[0] = 1; den[-1] = -g
        out = lfilter(num, den, out)
    return lp(hp(out, 200), 6000) * wet



import json
TL = json.load(open("../comp/timeline.json"))
I = {s["id"]: s["t0"] for s in TL["intro"]}
REV, STEPS, APP, OUT = I["reveal"], I["steps"], TL["shots"][0]["t0"], TL["outro"]["t0"]
CHORDS = [(50, [62, 65, 69]), (46, [62, 65, 70]), (53, [60, 65, 69]), (48, [60, 64, 67])]
def chord_at(t):
    return CHORDS[int(t // 2) % 4]
music = np.zeros(N); send = np.zeros(N); sfx = np.zeros(N)
def sec(t):
    if t < REV: return "dark"
    if t < APP: return "build"
    if t < OUT: return "groove"
    return "outro"
for bar in range(int(T // 2)):
    t0 = bar * 2.0; root, notes = chord_at(t0)
    p = sum(tone(m, 2.0, "saw", a=0.4, d=1, s=1, r=0.4, detune=0.004) for m in notes) / 3
    p = lp(p, 900 if sec(t0) == "dark" else 1700)
    g = 0.15 if sec(t0) == "dark" else 0.11
    add(music, p, t0, g); add(send, p, t0, g * 0.8)
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
K = kick()
for b in range(int(T / BEAT)):
    t0 = b * BEAT; s = sec(t0)
    if s == "dark" and t0 >= I["prob"] and b % 4 == 0: add(music, K, t0, 0.45)
    elif s == "build" and b % 2 == 0: add(music, K, t0, 0.5)
    elif s == "groove":
        bar16 = int((t0 - APP) // 32)
        if 82 <= t0 < 86 and b % 2 == 1: continue   # short half-time breath mid-video
        add(music, K, t0, 0.58)
    elif s == "outro" and t0 < T - 2 and b % 2 == 0: add(music, K, t0, 0.45)
def hat(dec=0.04):
    n = int(0.12 * SR)
    return hp(rng.standard_normal(n), 7000) * np.exp(-np.arange(n) / SR / dec)
for s16 in range(int(T / (BEAT / 4))):
    t0 = s16 * BEAT / 4; s = sec(t0)
    if s == "dark" and t0 >= 0.5: add(music, hat(0.02), t0, 0.03 + 0.02 * (s16 % 4 == 2))
    elif s == "build" and s16 % 4 == 2: add(music, hat(), t0, 0.05)
    elif s == "groove":
        if s16 % 4 == 2: add(music, hat(), t0, 0.065); add(send, hat(), t0, 0.025)
        elif s16 % 2 == 1 and t0 >= 40: add(music, hat(0.015), t0, 0.02)
    elif s == "outro" and s16 % 4 == 2 and t0 < T - 2: add(music, hat(), t0, 0.04)
for e8 in range(int(T / (BEAT / 2))):
    t0 = e8 * BEAT / 2; root, _ = chord_at(t0); s = sec(t0)
    if s == "groove" or (s == "build" and t0 >= STEPS):
        b = lp(tone(root - 12, 0.2, "saw", a=0.004, d=0.15, s=0.5, r=0.04), 420)
        add(music, b, t0, 0.28 if e8 % 2 == 0 else 0.19)
    elif e8 % 4 == 0:
        b = lp(tone(root - 12, 0.95, "sine", a=0.01, d=0.6, s=0.6, r=0.1), 300)
        add(music, b, t0, 0.3)
PATS = [[0, 1, 2, 4, 3, 1, 2, 5], [0, 2, 4, 2, 5, 4, 2, 1], [4, 3, 1, 0, 1, 2, 3, 5]]
for e8 in range(int(T / (BEAT / 2))):
    t0 = e8 * BEAT / 2; s = sec(t0)
    if s == "dark": continue
    _, notes = chord_at(t0)
    pat = PATS[int(t0 // 32) % 3]
    m = (notes + [n + 12 for n in notes])[pat[e8 % 8]]
    p = lp(tone(m + 12, 0.12, "tri", a=0.002, d=0.12, r=0.05), 3500)
    g = 0.045 if s == "build" else 0.055
    add(music, p, t0, g); add(send, p, t0, g * 1.2)
# soft lead in two stretches
for a, b in ((46, 62), (90, 106)):
    for bar in range(int(a // 2), int(b // 2)):
        t0 = bar * 2.0; _, notes = chord_at(t0)
        for k, (off, idx, dur) in enumerate(((0, 2, 0.9), (1.0, 1, 0.45), (1.5, 0, 0.45))):
            x = lp(tone(notes[idx] + 12, dur, "tri", a=0.03, d=0.4, s=0.6, r=0.2), 2200)
            add(music, x, t0 + off, 0.035); add(send, x, t0 + off, 0.05)
for a, b in ((REV - 1.0, REV), (OUT - 2.0, OUT)):
    n = int((b - a) * SR); t = np.arange(n) / SR; noise = rng.standard_normal(n); r = np.zeros(n)
    for k in range(0, n, 2400):
        r[k:k + 2400] = lp(noise[k:k + 2400], 400 + 6000 * (k / n) ** 2, 1)
    r *= (t / (b - a)) ** 2
    add(sfx, r, a, 0.1); add(send, r, a, 0.07)
def impact(notes):
    n = int(1.6 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.5)
    stab = sum(tone(m + 12, 0.05, "saw", a=0.002, d=0.5, r=0.6, detune=0.006) for m in notes) / 3
    stab = np.pad(stab, (0, max(0, n - len(stab))))[:n]
    return boom * 0.6 + lp(stab, 3000) * 0.4
for t0, g in ((REV, 0.45), (APP, 0.25), (OUT, 0.42)):
    add(sfx, impact([62, 65, 69]), t0, g); add(send, impact([62, 65, 69]), t0, g * 0.9)
def blip(m, g, t0, dec=0.08):
    x = tone(m, 0.03, "sine", a=0.001, d=dec, r=0.03); add(sfx, x, t0, g); add(send, x, t0, g * 0.8)
def click(t0):
    n = int(0.04 * SR); x = hp(rng.standard_normal(n), 2500) * np.exp(-np.arange(n) / SR / 0.006)
    add(sfx, x, t0, 0.1); blip(74, 0.04, t0, 0.05)
def whoosh(t0, d=0.4):
    n = int(d * SR); t = np.arange(n) / SR
    x = lp(rng.standard_normal(n), 2200) * np.sin(np.pi * t / d) ** 2
    add(sfx, x, t0, 0.035); add(send, x, t0, 0.03)
for i in range(4): blip([74, 77, 81, 86][i], 0.03, STEPS + 0.5 + i * 0.5, 0.12)
prev = None
for s in TL["shots"]:
    if prev and prev["img"] != s["img"]: whoosh(s["t0"] - 0.2)
    for c in s.get("clicks", []): click(s["t0"] + c[0])
    for k, h in enumerate(s.get("hl", [])): blip([81, 84, 86][k % 3], 0.022, s["t0"] + h[0], 0.12)
    prev = s
VO = json.load(open("voice.json")); voice = np.zeros(N)
for x in VO:
    sr, v = wavfile.read(x["f"]); v = v.astype(np.float64) / 32768
    if v.ndim > 1: v = v.mean(1)
    v = np.interp(np.arange(int(len(v) * SR / sr)) * sr / SR, np.arange(len(v)), v)
    v = hp(v, 120); v = np.tanh(v * 2.2) / np.tanh(2.2)
    add(voice, v, x["t"], 0.55)
venv = lp(np.abs(voice), 8, 1)
duck = 1 - 0.5 * np.clip(venv / (venv.max() + 1e-9) * 3, 0, 1)
mix = music * duck + sfx * (0.6 + 0.4 * duck) + reverb(send + voice * 0.25, 0.55) + voice
mix = hp(mix, 30)
mix[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR)) ** 1.5
mix = mix / np.max(np.abs(mix)) * 0.89
wavfile.write("mix.wav", SR, (np.stack([mix, mix], 1) * 32767).astype(np.int16))
print("ok", len(mix) / SR)
