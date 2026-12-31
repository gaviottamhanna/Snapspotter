"""Original warm, heartfelt (not sad) piano-and-strings music for the long thank-you reel (reel_love.js).
Composed in code, owned by the studio, no copyright claims.

72 BPM, C major (C - G - Am - F), 136 beats (about 1:53), following the video:
  beats 0-8     piano alone, single notes under "Thank You"
  beats 8-56    soft broken chords, the melody comes in (one photo per beat)
  beats 56-88   strings join (two photos per beat)
  beats 88-112  everything, with a soft warm pulse (two photos per beat)
  beats 112-124 back to piano alone for the last photos
  beats 124-136 F - G - C, a long warm major chord for "Happy New Year!"
Run: python3 music_love.py [out.wav]
"""
import sys, wave
import numpy as np

SR = 48000
BPM = 72
BEAT = 60 / BPM
BEATS = 136
DUR = BEATS * BEAT + 5.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def t_(length): return np.arange(int(SR * length)) / SR

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[:N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2)
    R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)

def piano(m, length=3.0, vel=1.0):
    t = t_(length); f = hz(m)
    s = sum((0.5 ** k) * np.sin(2 * np.pi * f * (k + 1) * (1 + 0.0003 * k * k) * t) * np.exp(-t * (0.9 + 1.4 * k)) for k in range(8))
    s += 0.15 * np.sin(2 * np.pi * f * 1.002 * t) * np.exp(-t * 0.7)       # slight detune, felt piano warmth
    return s * np.minimum(1, t * 500) * np.minimum(1, (length - t) * 6) * vel

def lowpass(x, a):
    y = np.zeros_like(x); acc = 0.0
    # vectorised one-pole via cumulative trick is unstable; do it in blocks with numpy's lfilter-like loop
    for i in range(0, len(x), 4096):
        blk = x[i:i + 4096]; out = np.empty_like(blk)
        for j, v in enumerate(blk):
            acc += a * (v - acc); out[j] = acc
        y[i:i + 4096] = out
    return y

def strings(ms, length, attack=1.4, release=1.2):
    t = t_(length); s = np.zeros_like(t)
    for m in ms:
        for d in (-0.06, 0.0, 0.06):
            f = hz(m + d); ph = 2 * np.pi * f * t + 0.003 * f * np.sin(2 * np.pi * 5.2 * t) / 5.2
            s += sum(np.sin(ph * k) / k for k in range(1, 9))
    s /= 3 * len(ms)
    env = np.minimum(1, t / attack) * np.minimum(1, np.maximum(length - t, 0) / release)
    return s * env

def thump():
    t = t_(0.5); f = 40 + 50 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

def bell(m, length=4.0):
    t = t_(length); f = hz(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 1.1), (2.76, .35, 2.6), (5.4, .15, 5)))
    return s * np.minimum(1, t * 2000)

CH = [  # name, arpeggio (8 eighths), string voicing
    ('C',  [48, 55, 60, 64, 67, 64, 60, 55], [55, 60, 64, 67]),
    ('G',  [43, 50, 55, 59, 62, 59, 55, 50], [55, 59, 62, 67]),
    ('Am', [45, 52, 57, 60, 64, 60, 57, 52], [57, 60, 64, 69]),
    ('F',  [41, 48, 53, 57, 60, 57, 53, 48], [53, 57, 60, 65]),
]
MEL = [  # (beat offset, midi, length in beats) per chord
    [(0, 76, 1.5), (1.5, 74, 0.5), (2, 76, 1), (3, 79, 1)],
    [(0, 74, 2), (2, 71, 1), (3, 74, 1)],
    [(0, 72, 1), (1, 76, 1), (2, 81, 2)],
    [(0, 77, 1), (1, 76, 1), (2, 74, 1), (3, 72, 1)],
]

bars = BEATS // 4                     # 34 bars
str_sig = []
for b in range(bars):
    s0 = b * 4 * BEAT
    if b >= 31: break                 # final cadence written separately
    name, arp, voic = CH[b % 4]
    if b < 2:                         # intro: single low notes, very quiet
        add(piano(arp[0] + 12, 6, 0.9), s0, gain=0.16)
        add(piano(arp[4], 6, 0.6), s0 + 2 * BEAT, pan=0.2, gain=0.10)
        continue
    full = 22 <= b < 28
    solo = 28 <= b < 31
    vel = 0.7 if b < 14 else (0.85 if b < 22 else (1.0 if full else 0.7))
    step = 1 if (solo or b < 6) else 0.5          # quarter notes early and at the end, eighths in the middle
    pat = arp[::2] if step == 1 else arp
    for k, m in enumerate(pat):
        add(piano(m, 3.2, vel * (1 if k == 0 else 0.75)), s0 + k * step * BEAT, pan=(-0.2, 0.2)[k % 2], gain=0.13)
    if b >= 6 and not (b >= 28 and b % 2):                       # melody
        lift = 12 if full and b % 8 >= 4 else 0
        for off, m, ln in MEL[b % 4]:
            add(piano(m + lift, ln * BEAT + 2.0, 1.0), s0 + off * BEAT, pan=0.08, gain=0.16 if full else 0.13)
    if 14 <= b < 28:                                              # strings
        g = 0.05 + (0.035 if full else 0.0) + 0.002 * (b - 14)
        add(strings(voic, 4 * BEAT + 1.2), s0, gain=g)
        add(strings([voic[0] - 12], 4 * BEAT + 1.0), s0, gain=g * 0.9)   # cello line
    if full:                                                      # soft warm pulse
        for q in (0, 2):
            add(thump(), s0 + q * BEAT, gain=0.32)
            add(thump(), s0 + (q + 0.35) * BEAT, gain=0.2)

# final cadence: F (bar 31) - G (bar 32) - C held (bars 33-34)
s31, s32, s33 = 124 * BEAT, 128 * BEAT, 132 * BEAT
for k, m in enumerate([41, 53, 57, 60, 65]): add(piano(m, 5, 0.9), s31 + k * 0.09, pan=(-0.2, 0.2)[k % 2], gain=0.13)
add(strings([53, 57, 60, 65], 4 * BEAT + 1.5, attack=2.0), s31, gain=0.06)
for k, m in enumerate([43, 55, 59, 62, 67]): add(piano(m, 5, 0.9), s32 + k * 0.09, pan=(-0.2, 0.2)[k % 2], gain=0.13)
add(strings([55, 59, 62, 67], 4 * BEAT + 1.5, attack=1.5), s32, gain=0.065)
for k, m in enumerate([36, 48, 55, 60, 64, 67, 72, 76]): add(piano(m, 9, 1.0), s33 + k * 0.05, pan=(-0.25, 0.25)[k % 2], gain=0.13)
add(strings([48, 55, 60, 64, 67], 9 + 0.5, attack=2.5, release=4), s33, gain=0.07)
for k, m in enumerate([84, 88, 91, 96]): add(bell(m), s33 + 1.2 + k * BEAT * 0.75, pan=(-0.4, 0.4)[k % 2], gain=0.035)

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
fo = int(SR * 4.5); mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.5)[:, None]
fi = int(SR * 0.05); mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.15) * 0.89
out = sys.argv[1] if len(sys.argv) > 1 else 'music_love.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out, round(DUR, 2), 's')
