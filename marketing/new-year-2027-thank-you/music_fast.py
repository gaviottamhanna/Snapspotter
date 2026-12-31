"""Original upbeat, warm music for the fast thank-you reel (reel_fast.js). Composed in code, owned by the studio.

100 BPM, C major (C - G - Am - F), 128 beats (about 1:17 + ring-out), following the video:
  beats 0-8     piano and pad under "Thank You"
  beats 8-40    the groove starts softly under the words (one photo per beat)
  beats 40-100  the drop: full beat, bass, plucks, melody (two photos per beat)
  beats 100-112 breakdown, piano alone for the last tender photos
  beats 112-128 big chord and bells for "Happy New Year!", ringing out
Run: python3 music_fast.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 100
BEAT = 60 / BPM
BEATS = 128
DUR = BEATS * BEAT + 3.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(2027)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(length): return np.arange(int(SR * length)) / SR

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2)
    R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def piano(m, length=1.6, vel=1.0):
    t = t_(length); f = hz(m)
    s = sum((0.55 ** k) * np.sin(2 * np.pi * f * (k + 1) * (1 + 0.0004 * k) * t) * np.exp(-t * (1.6 + 1.8 * k)) for k in range(7))
    return s * np.minimum(1, t * 900) * np.minimum(1, (length - t) * 20) * vel

def pluck(m, length=0.4):
    t = t_(length); f = hz(m)
    s = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (7 + 5 * k)) for k in range(5))
    return s * np.minimum(1, t * 600)

def bell(m, length=2.5):
    t = t_(length); f = hz(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 1.8), (2.76, .45, 3.5), (5.4, .25, 6), (8.93, .12, 9)))
    return s * np.minimum(1, t * 2000)

def pad(ms, length, attack=0.6):
    t = t_(length); s = np.zeros_like(t)
    for m in ms:
        for d in (-0.07, 0, 0.07):
            f = hz(m + d); s += np.sin(2 * np.pi * f * t) + 0.2 * np.sin(4 * np.pi * f * t)
    return s / (3 * len(ms)) * np.minimum(1, t / attack) * np.minimum(1, (length - t) / 0.4)

def bass(m, length):
    t = t_(length); f = hz(m)
    env = np.minimum(1, t * 300) * np.exp(-t * 2.2) * np.minimum(1, (length - t) * 30)
    return np.tanh(1.5 * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t))) * env

def kick():
    t = t_(0.4); f = 44 + 105 * np.exp(-t * 38)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8.5)

def clap():
    t = t_(0.25); n = rng.standard_normal(len(t))
    env = sum(np.exp(-np.maximum(t - d, 0) * 60) * (t >= d) for d in (0, 0.011, 0.022)) * np.exp(-t * 13)
    return np.diff(n, prepend=0) * env * 0.6

def hat(length=0.05):
    n = np.diff(rng.standard_normal(int(SR * length)), prepend=0)
    return n * np.exp(-t_(length) * 90)

def riser(length):
    t = t_(length); n = np.diff(rng.standard_normal(len(t)), prepend=0)
    return n * (t / length) ** 2 * 0.5

def boom():
    t = t_(2.0); f = 38 + 60 * np.exp(-t * 6)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2)

prog = [([60, 64, 67, 72], 36), ([59, 62, 67, 71], 31), ([57, 60, 64, 69], 33), ([57, 60, 65, 69], 29)]
mel = [[(0, 76), (1, 79), (1.5, 76), (2, 74), (3, 72)], [(0, 74), (1, 71), (2, 74), (3, 79)],
       [(0, 76), (1, 72), (1.5, 74), (2, 76), (3, 81)], [(0, 77), (1, 76), (2, 74), (3, 72)]]
for b in range(32):
    s0 = b * 4 * BEAT
    notes, root = prog[b % 4]
    if b >= 28:
        if b == 28:
            notes, root = [60, 64, 67, 72, 76], 36
            add(pad(notes, 10), s0, gain=0.22)
            for k, m in enumerate(notes + [79, 84]): add(piano(m, 7, 1), s0 + k * 0.012, pan=(-0.2, 0.2)[k % 2], gain=0.12)
            add(bass(root, 3.0), s0, gain=0.34); add(kick(), s0, gain=0.5); add(boom(), s0, gain=0.38)
            for k, m in enumerate([84, 88, 91, 96, 91, 88, 84, 79, 84, 88, 91, 96]):
                add(bell(m, 2.6), s0 + 0.5 * BEAT + k * BEAT / 2, pan=(-0.4, 0.4)[k % 2], gain=0.055)
        continue
    intro, groove, drop, brk = b < 2, 2 <= b < 10, 10 <= b < 25, 25 <= b < 28
    add(pad(notes, 4 * BEAT + 0.3), s0, gain=0.15 if not drop else 0.2)
    if not drop:
        arp = [notes[0] - 12, notes[1], notes[2], notes[3], notes[2], notes[1], notes[3] + 12, notes[2]]
        for k, m in enumerate(arp):
            add(piano(m, 1.6, 0.85 if k else 1), s0 + k * BEAT / 2, pan=(-0.25, 0.25)[k % 2], gain=0.12 if not brk else 0.13)
    if groove:
        for q in (0, 2): add(kick(), s0 + q * BEAT, gain=0.3 if b < 6 else 0.36)
        for e in range(8): add(hat(0.03), s0 + e * BEAT / 2, pan=0.3, gain=0.03 if e % 2 else 0.018)
        if b >= 4:
            for off in (0, 1.5, 2.5): add(bass(root, 0.5), s0 + off * BEAT, gain=0.26)
        if b >= 6:
            for q in (1, 3): add(clap(), s0 + q * BEAT, pan=0.05, gain=0.2)
    if drop:
        for k, off in enumerate((0, 0.75, 1.5, 2.5, 3.0, 3.5)):
            for j, m in enumerate(notes[1:]):
                add(pluck(m + 12), s0 + off * BEAT + j * 0.004, pan=(-0.3, 0.3)[k % 2], gain=0.055)
        for off, o in ((0, 0), (1.5, 12), (2.5, 0), (3.5, 12)): add(bass(root + o, 0.42), s0 + off * BEAT, gain=0.32)
        for q in range(4): add(kick(), s0 + q * BEAT, gain=0.44)
        for q in (1, 3): add(clap(), s0 + q * BEAT, pan=0.05, gain=0.3)
        for e in range(8): add(hat(), s0 + e * BEAT / 2 + (0.015 if e % 2 else 0), pan=0.25, gain=0.065 if e % 2 else 0.035)
        if b >= 14 and (b - 14) % 8 < 6:
            for off, m in mel[b % 4]: add(piano(m + 12, 1.2), s0 + off * BEAT, pan=0.1, gain=0.085)
    if brk:
        for off, m in mel[b % 4]: add(piano(m, 1.8, 0.9), s0 + off * BEAT, pan=0.1, gain=0.1)
        if b == 27:
            for e in range(8): add(hat(0.03), s0 + e * BEAT / 2, pan=0.3, gain=0.03)
add(riser(8 * BEAT), 32 * BEAT, gain=0.25); add(boom(), 40 * BEAT, gain=0.32)
add(riser(4 * BEAT), 96 * BEAT, gain=0.18)
add(riser(4 * BEAT), 108 * BEAT, gain=0.25)

def reverb(x):
    out = x.copy()
    for d, g in ((0.0297, 0.5), (0.0371, 0.48), (0.0411, 0.46), (0.0437, 0.45)):
        k = int(d * SR); y = np.zeros_like(x); y[:k] = x[:k]
        for i in range(k, len(x), k):
            j = min(i + k, len(x)); y[i:j] = x[i:j] + g * y[i - k:j - k]
        out += 0.09 * y
    return out

L, R = reverb(L), reverb(R)
mix = np.stack([L, R], 1)
fo = int(SR * 3.0); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.6)[:, None]
fi = int(SR * 0.05); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.3) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music_fast.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
