"""Original music for the Al Kiram Reel (composed in code, owned by the studio, no copyright claims).

18.2 seconds, 112 BPM, C major / A minor: plucked chords, deep bass, four-on-the-floor kick,
claps, hats and a riser before the end card. Bars line up with the video's cuts (one dish per bar).
Run: python3 music.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 112
BEAT = 60 / BPM
BEATS = 34
DUR = BEATS * BEAT
N = int(SR * (DUR + 0.01))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(11)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2)
    R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def t_(length): return np.arange(int(SR * length)) / SR

def pluck(m, length=0.5, bright=1.0):
    t = t_(length); f = hz(m)
    s = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (6 + 5 * k) / bright) for k in range(6))
    return s * np.minimum(1, t * 600)

def pad(ms, length, attack=0.4):
    t = t_(length); s = np.zeros_like(t)
    for m in ms:
        for d in (-0.08, 0, 0.08):
            f = hz(m + d); s += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    return s / (3 * len(ms)) * np.minimum(1, t / attack) * np.minimum(1, (length - t) / 0.3)

def bass(m, length):
    t = t_(length); f = hz(m)
    env = np.minimum(1, t * 300) * np.exp(-t * 2.5) * np.minimum(1, (length - t) * 30)
    return np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t))) * env

def kick():
    t = t_(0.4); f = 45 + 110 * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

def clap():
    t = t_(0.25); n = rng.standard_normal(len(t))
    env = sum(np.exp(-np.maximum(t - d, 0) * 60) * (t >= d) for d in (0, 0.011, 0.022)) * np.exp(-t * 14)
    return np.diff(n, prepend=0) * env * 0.6

def hat(length=0.05):
    n = np.diff(rng.standard_normal(int(SR * length)), prepend=0)
    return n * np.exp(-t_(length) * 90)

def riser(length):
    t = t_(length); n = rng.standard_normal(len(t))
    k = np.diff(n, prepend=0)
    return k * (t / length) ** 2 * 0.5

# progression per bar (4 beats): Am9, Fmaj7, C, G6 ... last bar rings
prog = [([57, 60, 64, 67, 71], 45), ([53, 57, 60, 64, 67], 41), ([48, 55, 60, 64, 67], 48), ([55, 59, 62, 64, 67], 43)]
bars = int(np.ceil(BEATS / 4))
for b in range(bars):
    start = b * 4 * BEAT
    if start >= DUR: break
    notes, root = prog[b % 4]
    last = b == bars - 1
    length = min(4 * BEAT, DUR - start)
    add(pad(notes, length + 0.2), start, gain=0.2 if b else 0.14)
    # plucked chord rhythm (syncopated): beats 0, .75, 1.5, 2.5, 3, 3.5 (in beats)
    for k, off in enumerate((0, 0.75, 1.5, 2.5, 3.0, 3.5) if not last else (0,)):
        for j, m in enumerate(notes[1:]):
            add(pluck(m + 12, 0.45 if not last else 1.8), start + off * BEAT + j * 0.004, pan=(-0.3, 0.3)[k % 2], gain=0.07)
    if b >= 1:
        for off, oct_ in ((0, 0), (1.5, 12), (2.5, 0), (3.5, 12)) if not last else ((0, 0),):
            add(bass(root + oct_ - 12 if oct_ == 0 else root, 0.42 if not last else 1.5), start + off * BEAT, gain=0.32)
    if 1 <= b < bars - 1:
        for q in range(4): add(kick(), start + q * BEAT, gain=0.42)
        for q in (1, 3): add(clap(), start + q * BEAT, pan=0.05, gain=0.32)
        for e in range(8): add(hat(), start + e * BEAT / 2 + (0.02 if e % 2 else 0), pan=0.25, gain=0.06 if e % 2 else 0.03)
    if last:
        add(kick(), start, gain=0.45)
# intro: kick on the cut into the first dish is the bar-1 downbeat; riser into the end card
end_start = 28 * BEAT
add(riser(2 * BEAT), end_start - 2 * BEAT, pan=0, gain=0.25)
# melody sparkle on top (bars 1-6, every bar's 3rd beat)
mel = [76, 77, 79, 74, 76, 72]
for b in range(1, 7):
    add(pluck(mel[b - 1] + 12, 0.9, bright=2), (b * 4 + 2.5) * BEAT, pan=0.15, gain=0.08)

def reverb(x):
    out = x.copy()
    for d, g in ((0.0297, 0.45), (0.0371, 0.43), (0.0411, 0.41), (0.0437, 0.4)):
        k = int(d * SR); y = np.zeros_like(x); y[:k] = x[:k]
        for i in range(k, len(x), k):
            j = min(i + k, len(x)); y[i:j] = x[i:j] + g * y[i - k:j - k]
        out += 0.08 * y
    return out

L, R = reverb(L), reverb(R)
mix = np.stack([L, R], 1)
fo = int(SR * 1.0); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.4)[:, None]
fi = int(SR * 0.05); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.4) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
