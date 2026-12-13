"""Original music for the SnapSpotter social ad (made in code, nobody else owns it).

116 BPM, 38 beats (about 19.7 s), A minor / C major. Cuts in the video land on these beats:
0 logo (soft intro) | 4 drop: first feature | a new feature every 4 beats (8, 12 ... 28) | 32 end card.
Run: python3 music.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 116
BEAT = 60 / BPM
BEATS = 38
DUR = BEATS * BEAT
N = int(SR * (DUR + 0.01))
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(length): return np.arange(int(SR * length)) / SR

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N or i < 0: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2)
    R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def pluck(m, length=0.5, bright=1.0):
    t = t_(length); f = hz(m)
    s = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (6 + 5 * k) / bright) for k in range(6))
    return s * np.minimum(1, t * 600)

def pad(ms, length, attack=0.4):
    t = t_(length); s = np.zeros_like(t)
    for m in ms:
        for d in (-0.08, 0, 0.08):
            f = hz(m + d); s += np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    return s / (3 * len(ms)) * np.minimum(1, t / attack) * np.minimum(1, np.maximum(length - t, 0) / 0.3)

def bass(m, length):
    t = t_(length); f = hz(m)
    env = np.minimum(1, t * 300) * np.exp(-t * 2.5) * np.minimum(1, np.maximum(length - t, 0) * 30)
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
    t = t_(length); n = np.diff(rng.standard_normal(len(t)), prepend=0)
    return n * (t / length) ** 2 * 0.5

def shutter():
    # a camera-shutter click: two short filtered noise bursts
    t = t_(0.09); n = np.diff(rng.standard_normal(len(t)), prepend=0)
    env = np.exp(-t * 160) + 0.7 * np.exp(-np.maximum(t - 0.045, 0) * 200) * (t >= 0.045)
    return n * env * 0.8

# chords: Am9, Fmaj7, C, G6, repeating every 4 beats from beat 0
prog = [([57, 60, 64, 67, 71], 45), ([53, 57, 60, 64, 67], 41), ([48, 55, 60, 64, 67], 48), ([55, 59, 62, 64, 67], 43)]
for bar in range(0, 8):
    start = bar * 4 * BEAT
    notes, root = prog[bar % 4]
    length = 4 * BEAT
    add(pad(notes, length + 0.2), start, gain=0.13 if bar == 0 else 0.18)
    offs = (0, 1, 2, 3) if start < 4 * BEAT else (0, 0.75, 1.5, 2.5, 3.0, 3.5)
    for k, off in enumerate(offs):
        b = start / BEAT + off
        if b >= 32: break
        for j, m in enumerate(notes[1:]):
            add(pluck(m + 12, 0.45), start + off * BEAT + j * 0.004, pan=(-0.3, 0.3)[k % 2], gain=0.065)
    for off, up in ((0, 0), (1.5, 12), (2.5, 0), (3.5, 12)):
        b = start / BEAT + off
        if 4 <= b < 32:
            add(bass(root - 12 + up, 0.42), b * BEAT, gain=0.32)

# drums from the drop (beat 4) to beat 32
for b in range(4, 32):
    add(kick(), b * BEAT, gain=0.42)
    if b % 2 == 1: add(clap(), b * BEAT, pan=0.05, gain=0.3)
    for h in (0, 0.5):
        add(hat(), (b + h) * BEAT + (0.02 if h else 0), pan=0.25, gain=0.06 if h else 0.03)
# shutter clicks on the logo and on each feature change
for b in (0, 8, 12, 16, 20, 24, 28):
    add(shutter(), b * BEAT, pan=0.1, gain=0.5)
# riser into the drop and into the end card
add(riser(2 * BEAT), 2 * BEAT, gain=0.2)
add(riser(2 * BEAT), 30 * BEAT, gain=0.22)
# end card on beat 25: big C major chord that rings out, with a bell melody
end = 32 * BEAT
add(kick(), end, gain=0.5)
add(bass(36, 2.5), end, gain=0.35)
add(pad([48, 55, 60, 64, 67, 71], DUR - end + 0.2, attack=0.05), end, gain=0.22)
for j, m in enumerate([60, 64, 67, 71]):
    add(pluck(m + 12, 2.2, bright=2.5), end + j * 0.004, gain=0.08)
for k, m in enumerate([79, 83, 84]):
    add(pluck(m + 12, 1.2, bright=2.5), end + (1 + k * 0.5) * BEAT, pan=0.2, gain=0.06)
# sparkle melody over the app scenes
for b, m in ((6.5, 76), (10.5, 77), (14.5, 79), (18.5, 74), (22.5, 76), (26.5, 72)):
    add(pluck(m + 12, 0.9, bright=2), b * BEAT, pan=0.15, gain=0.075)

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
fo = int(SR * 1.2); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.4)[:, None]
fi = int(SR * 0.03); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.4) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
