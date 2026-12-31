"""Original cinematic music for the end-of-year campaign film (reel_campaign.js). Composed in code, owned by the studio.

80 BPM, C major (C - G/B - Am - F), 56 beats (42 s) + ring-out. Swells and soft hits land on the scene changes:
  0-6 piano alone (opening text) | 6 strings enter (triptych) | 14-30 a soft pulse builds (columns, mosaic)
  30 low swell (prints) | 38-44 piano alone (four tender moments) | 44-52 final swell (the wall)
  52.5 big warm chord and bells for "Happy New Year 2027!", ringing out.
Run: python3 music_campaign.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 80
BEAT = 60 / BPM
BEATS = 56
DUR = BEATS * BEAT + 3.2
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(2026)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(length): return np.arange(int(SR * length)) / SR
def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2); R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def piano(m, length=3.0, vel=1.0):
    t = t_(length); f = hz(m)
    s = sum((0.5 ** k) * np.sin(2 * np.pi * f * (k + 1) * (1 + 0.0003 * k * k) * t) * np.exp(-t * (0.9 + 1.4 * k)) for k in range(8))
    s += 0.15 * np.sin(2 * np.pi * f * 1.002 * t) * np.exp(-t * 0.7)
    return s * np.minimum(1, t * 500) * np.minimum(1, (length - t) * 6) * vel

def strings(ms, length, attack=1.2, release=1.0):
    t = t_(length); s = np.zeros_like(t)
    for m in ms:
        for d in (-0.06, 0.0, 0.06):
            f = hz(m + d); ph = 2 * np.pi * f * t + 0.003 * f * np.sin(2 * np.pi * 5.2 * t) / 5.2
            s += sum(np.sin(ph * k) / k ** 1.3 for k in range(1, 8))
    s /= 3 * len(ms)
    return s * np.minimum(1, t / attack) * np.minimum(1, np.maximum(length - t, 0) / release)

def pulse():
    t = t_(0.5); f = 42 + 55 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8)

def boom(length=3.0):
    t = t_(length); f = 34 + 40 * np.exp(-t * 4)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.3) * np.minimum(1, t * 200)

def shimmer(length):
    t = t_(length); n = np.diff(rng.standard_normal(len(t)), prepend=0)
    return n * (t / length) ** 2.5 * 0.35

def bell(m, length=4.0):
    t = t_(length); f = hz(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 1.1), (2.76, .35, 2.6), (5.4, .15, 5)))
    return s * np.minimum(1, t * 2000)

CH = [([48, 55, 60, 64, 67, 64, 60, 55], [55, 60, 64, 67], 36),
      ([47, 55, 59, 62, 67, 62, 59, 55], [55, 59, 62, 67], 35),
      ([45, 52, 57, 60, 64, 60, 57, 52], [57, 60, 64, 69], 33),
      ([41, 48, 53, 57, 60, 57, 53, 48], [53, 57, 60, 65], 29)]
MEL = [[(0, 79, 1.5), (1.5, 76, 0.5), (2, 77, 1), (3, 79, 1)], [(0, 74, 2), (2, 71, 1), (3, 74, 1)],
       [(0, 72, 1), (1, 76, 1), (2, 81, 2)], [(0, 77, 1), (1, 76, 1), (2, 74, 1), (3, 72, 1)]]

for bar in range(13):                      # 13 bars = 52 beats, then the final chord
    s0 = bar * 4 * BEAT; b0 = bar * 4
    arp, voic, root = CH[bar % 4]
    vel = 0.7 if b0 < 6 else (0.8 if b0 < 30 else 0.95)
    step = 1 if b0 < 8 else 0.5
    pat = arp[::2] if step == 1 else arp
    for k, m in enumerate(pat):
        add(piano(m, 3.0, vel * (1 if k == 0 else 0.75)), s0 + k * step * BEAT, pan=(-0.2, 0.2)[k % 2], gain=0.12)
    if b0 >= 8:
        lift = 12 if 44 <= b0 else 0
        for off, m, ln in MEL[bar % 4]:
            add(piano(m + lift, ln * BEAT + 1.8), s0 + off * BEAT, pan=0.08, gain=0.12 if b0 < 44 else 0.14)
    if b0 >= 4 and not (36 <= b0 < 44):    # strings (enter just before 6), drop out for the tender moments
        g = 0.045 + 0.0014 * b0
        add(strings(voic, 4 * BEAT + 1.0), s0, gain=g)
        add(strings([root], 4 * BEAT + 1.0), s0, gain=g * 0.9)
    if 14 <= b0 < 36 or 44 <= b0 < 52:     # soft heartbeat-like pulse that builds
        for q in range(4):
            add(pulse(), s0 + q * BEAT, gain=0.16 + 0.004 * (b0 - 14) if b0 < 36 else 0.3)

for hit, g in ((6, 0.22), (14, 0.2), (22, 0.22), (30, 0.34), (44, 0.3)):   # soft hits on the scene changes
    add(boom(), hit * BEAT, gain=g)
for st, ln in ((26, 4), (40, 4), (49.5, 3)):
    add(shimmer(ln * BEAT), st * BEAT, gain=0.16)

s = 52.5 * BEAT                           # Happy New Year 2027!
for k, m in enumerate([36, 48, 55, 60, 64, 67, 72, 76]): add(piano(m, 6, 1.0), s + k * 0.04, pan=(-0.25, 0.25)[k % 2], gain=0.13)
add(strings([48, 55, 60, 64, 67, 72], 6.5, attack=0.6, release=3.5), s, gain=0.09)
add(boom(4), s, gain=0.38)
for k, m in enumerate([84, 88, 91, 96, 91]): add(bell(m), s + 0.4 + k * BEAT * 0.5, pan=(-0.4, 0.4)[k % 2], gain=0.04)

def reverb(x):
    out = x.copy()
    for d, g in ((0.0297, 0.72), (0.0371, 0.70), (0.0411, 0.69), (0.0437, 0.68), (0.0533, 0.66)):
        k = int(d * SR); y = np.zeros_like(x); y[:k] = x[:k]
        for i in range(k, len(x), k):
            j = min(i + k, len(x)); y[i:j] = x[i:j] + g * y[i - k:j - k]
        out += 0.07 * y
    return out

L, R = reverb(L), reverb(R)
mix = np.stack([L, R], 1)
fo = int(SR * 3.0); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.5)[:, None]
fi = int(SR * 0.05); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.2) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music_campaign.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
