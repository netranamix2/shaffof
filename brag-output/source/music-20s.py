"""Score for the Shaffof brag video: 120 BPM, D minor, one grid from frame 0."""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
from scipy.io import wavfile

SR = 48000
T = 21.5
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


# chord roots per 2 s bar: Dm, Bb, F, C
CHORDS = [(50, [62, 65, 69]), (46, [62, 65, 70]), (53, [60, 65, 69]), (48, [60, 64, 67])]
def chord_at(t):
    return CHORDS[int(t // 2) % 4]

music = np.zeros(N); send = np.zeros(N); sfx = np.zeros(N)

# pad: whole piece, darker in the hook, brighter from the reveal
for bar in range(11):
    t0 = bar * 2.0
    root, notes = chord_at(t0)
    bright = 1800 if 5 <= t0 < 16.5 or t0 >= 19 else 900
    p = sum(tone(m, 2.0, "saw", a=0.4, d=1, s=1, r=0.4, detune=0.004) for m in notes) / 3
    p = lp(p, bright)
    g = 0.16 if t0 < 5 else 0.13
    add(music, p, t0, g); add(send, p, t0, g * 0.8)

# kick
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
K = kick()
for b in range(int(T / BEAT)):
    t0 = b * BEAT
    if 3.0 <= t0 < 5.0 and b % 2 == 0: add(music, K, t0, 0.5)
    elif 5.0 <= t0 < 16.5: add(music, K, t0, 0.62)
    elif 16.5 <= t0 < 19.0 and b % 4 == 1: add(music, K, t0, 0.45)
    elif 19.0 <= t0 < 21.0: add(music, K, t0, 0.5 if b % 2 == 0 else 0)

# hats: offbeat 8ths in groove, quiet 16ths in the hook for tension
def hat(dec=0.04):
    n = int(0.12 * SR)
    return hp(rng.standard_normal(n), 7000) * np.exp(-np.arange(n) / SR / dec)
for s16 in range(int(T / (BEAT / 4))):
    t0 = s16 * BEAT / 4
    if t0 < 5.0 and t0 >= 0.5: add(music, hat(0.02), t0, 0.035 + 0.02 * (s16 % 4 == 2))
    elif 5.0 <= t0 < 16.5 and s16 % 4 == 2: add(music, hat(), t0, 0.07); add(send, hat(), t0, 0.03)
    elif 19.0 <= t0 < 21.0 and s16 % 4 == 2: add(music, hat(), t0, 0.05)

# bass: 8ths on root in the groove, long notes elsewhere
for e8 in range(int(T / (BEAT / 2))):
    t0 = e8 * BEAT / 2
    root, _ = chord_at(t0)
    if 5.0 <= t0 < 16.5:
        b = lp(tone(root - 12, 0.2, "saw", a=0.004, d=0.15, s=0.5, r=0.04), 420)
        add(music, b, t0, 0.32 if e8 % 2 == 0 else 0.22)
    elif e8 % 4 == 0 and (t0 < 5.0 or 16.5 <= t0 < 21.0):
        b = lp(tone(root - 12, 0.95, "sine", a=0.01, d=0.6, s=0.6, r=0.1), 300)
        add(music, b, t0, 0.32)

# pluck arpeggio in the groove and the outro
for e8 in range(int(T / (BEAT / 2))):
    t0 = e8 * BEAT / 2
    if not (5.0 <= t0 < 16.5 or 19.0 <= t0 < 21.0):
        continue
    _, notes = chord_at(t0)
    m = (notes + [n + 12 for n in notes])[[0, 1, 2, 4, 3, 1, 2, 5][e8 % 8]]
    p = lp(tone(m + 12, 0.12, "tri", a=0.002, d=0.12, r=0.05), 3500)
    add(music, p, t0, 0.07); add(send, p, t0, 0.09)

# riser into the reveal (4.0-5.0) and into the outro (18.0-19.0)
for a, b in ((4.0, 5.0), (18.0, 19.0)):
    n = int((b - a) * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    r = np.zeros(n)
    for k in range(0, n, 2400):
        fc = 400 + 6000 * (k / n) ** 2
        r[k:k + 2400] = lp(noise[k:k + 2400], fc, 1)
    r *= (t / (b - a)) ** 2
    add(sfx, r, a, 0.12); add(send, r, a, 0.08)

# impacts on the reveal and the outro: low boom + bright chord stab
def impact(root, notes):
    n = int(1.6 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.5)
    stab = sum(tone(m + 12, 0.05, "saw", a=0.002, d=0.5, r=0.6, detune=0.006) for m in notes) / 3
    stab = np.pad(stab, (0, max(0, n - len(stab))))[:n]
    return boom * 0.6 + lp(stab, 3000) * 0.4
add(sfx, impact(50, [62, 65, 69]), 5.0, 0.5); add(send, impact(50, [62, 65, 69]), 5.0, 0.4)
add(sfx, impact(50, [62, 65, 69]), 19.0, 0.45); add(send, impact(50, [62, 65, 69]), 19.0, 0.5)

# UI sounds, tuned to D minor and on the 16th grid
def blip(m, g, t0, dec=0.08):
    x = tone(m, 0.03, "sine", a=0.001, d=dec, r=0.03)
    add(sfx, x, t0, g); add(send, x, t0, g * 0.8)
def click(t0):
    n = int(0.04 * SR)
    x = hp(rng.standard_normal(n), 2500) * np.exp(-np.arange(n) / SR / 0.006)
    add(sfx, x, t0, 0.12); blip(74, 0.05, t0, 0.05)
def whoosh(t0, d=0.35):
    n = int(d * SR); t = np.arange(n) / SR
    x = lp(rng.standard_normal(n), 2500) * np.sin(np.pi * t / d) ** 2
    add(sfx, x, t0, 0.05); add(send, x, t0, 0.04)

for i in range(5): blip([74, 77, 81, 77, 86][i], 0.035, 7.5 + i * 0.125)     # feed rows land
click(9.5); whoosh(9.65)                                                      # open lot
for i, m in enumerate([81, 84, 86]): blip(m, 0.05, 11.0 + i * 0.5, 0.15)      # signals
blip(86, 0.04, 11.5, 0.1)                                                     # gap bracket
click(14.0); whoosh(14.05)                                                    # dossier
for i in range(4): blip([81, 84, 86, 89][i], 0.035, 14.5 + i * 0.25)          # facts tick
for m in (86, 90, 93): blip(m, 0.04, 15.5, 0.35)                              # "tekshirildi" chime (D major lift)
# counter swoop 17.0-17.75: descending gliss
n = int(0.75 * SR); t = np.arange(n) / SR
f = hz(86) * 2 ** (-2 * t / 0.75)
sw = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.75) ** 1.5
add(sfx, sw, 17.0, 0.04); add(send, sw, 17.0, 0.05)

# voice
VO = [(0.2, 0), (3.1, 1), (5.25, 2), (7.4, 3), (10.4, 4), (14.2, 5), (16.6, 6), (19.4, 7)]
voice = np.zeros(N)
for t0, i in VO:
    sr, v = wavfile.read(f"v{i}.wav")
    v = v.astype(np.float64) / 32768
    if v.ndim > 1: v = v.mean(1)
    v = np.interp(np.arange(int(len(v) * SR / sr)) * sr / SR, np.arange(len(v)), v)
    v = hp(v, 120)
    v = np.tanh(v * 2.2) / np.tanh(2.2)   # gentle compression
    add(voice, v, t0, 0.55)
vsend = voice * 0.25

# duck music under voice
venv = lp(np.abs(voice), 8, 1)
duck = 1 - 0.5 * np.clip(venv / (venv.max() + 1e-9) * 3, 0, 1)

mix = (music * duck + sfx * (0.6 + 0.4 * duck) + reverb(send + vsend, 0.55) + voice)
mix = hp(mix, 30)
mix[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR)) ** 1.5
mix = mix / np.max(np.abs(mix)) * 0.89
stereo = np.stack([mix, mix], 1)
wavfile.write("mix.wav", SR, (stereo * 32767).astype(np.int16))
print("ok", len(mix) / SR)
