"""Original music for the New Year thank-you reel (composed in code, owned by the studio, no copyright claims).

104 BPM, D major (D - A/C# - Bm - G), 56 beats (about 32 s), in four parts that follow the video:
  beats 0-24  soft piano and warm pad under the thank-you words
  beats 24-40 the beat comes in (kick, claps, bass) for the fast photo pile
  beats 40-48 everything together with a melody for the wall of all the photos
  beats 48-56 bells and a last big chord for "Happy New Year!", ringing out
Run: python3 music.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 104
BEAT = 60 / BPM
BEATS = 56
DUR = BEATS * BEAT + 0.6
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

# D, A/C#, Bm, G  (chord tones, bass root)
prog = [([62, 66, 69, 74], 38), ([61, 64, 69, 73], 37), ([59, 62, 66, 71], 35), ([59, 62, 67, 71], 31)]
bars = BEATS // 4
for b in range(bars):
    s0 = b * 4 * BEAT
    notes, root = prog[b % 4]
    last = b >= 12
    if last and b == 12:
        notes, root = [62, 66, 69, 74, 78], 38          # big D chord for "Happy New Year!"
    if b == 13: continue                                # the last chord rings over bar 13
    length = 4 * BEAT if not last else 8 * BEAT
    add(pad(notes, length + 0.3), s0, gain=0.16 if b < 6 else 0.2)
    # piano: broken chord, gentle (parts 1 and 3); in part 2 the pluck takes over
    if b < 6 or 10 <= b < 12:
        arp = [notes[0] - 12, notes[1], notes[2], notes[3], notes[2], notes[1], notes[3] + 12, notes[2]]
        for k, m in enumerate(arp):
            add(piano(m, 1.8, 0.8 if k else 1), s0 + k * BEAT / 2, pan=(-0.25, 0.25)[k % 2], gain=0.11)
    if 6 <= b < 12:
        for k, off in enumerate((0, 0.75, 1.5, 2.5, 3.0, 3.5)):
            for j, m in enumerate(notes[1:]):
                add(pluck(m + 12), s0 + off * BEAT + j * 0.004, pan=(-0.3, 0.3)[k % 2], gain=0.055)
        for off, o in ((0, 0), (1.5, 12), (2.5, 0), (3.5, 12)):
            add(bass(root + o, 0.42), s0 + off * BEAT, gain=0.3)
        for q in range(4): add(kick(), s0 + q * BEAT, gain=0.42)
        for q in (1, 3): add(clap(), s0 + q * BEAT, pan=0.05, gain=0.3)
        for e in range(8): add(hat(), s0 + e * BEAT / 2 + (0.02 if e % 2 else 0), pan=0.25, gain=0.06 if e % 2 else 0.03)
    if 4 <= b < 6:
        for e in range(8): add(hat(0.03), s0 + e * BEAT / 2, pan=0.3, gain=0.025 if b == 4 else 0.04)
    if last:
        for k, m in enumerate(notes):
            add(piano(m, 6, 1), s0 + k * 0.012, pan=(-0.2, 0.2)[k % 2], gain=0.12)
        add(bass(root, 3.0), s0, gain=0.34); add(kick(), s0, gain=0.5); add(boom(), s0, gain=0.35)
        bells = [86, 90, 93, 98, 93, 90, 86, 81]
        for k, m in enumerate(bells):
            add(bell(m, 2.4), s0 + 0.5 * BEAT + k * BEAT / 2, pan=(-0.4, 0.4)[k % 2], gain=0.06)

# melody over the wall of photos (bars 10-11)
mel = [(0, 81), (1, 78), (1.5, 76), (2, 78), (3, 74), (4, 76), (5, 73), (6, 74), (7, 71)]
for off, m in mel:
    add(piano(m + 12, 1.5), (40 + off) * BEAT, pan=0.1, gain=0.09)
add(riser(4 * BEAT), 20 * BEAT, gain=0.22)     # lift into the beat
add(riser(2 * BEAT), 46 * BEAT, gain=0.25)     # lift into "Happy New Year!"
add(boom(), 24 * BEAT, gain=0.28)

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
fo = int(SR * 2.4); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.6)[:, None]
fi = int(SR * 0.05); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.3) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
