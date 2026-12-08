"""Original background music for the offer video (composed in code, owned by the studio).

12 seconds, 80 BPM, D major: soft electric-piano arpeggio, warm pad, bass, light drums,
a bell when the light sweeps over "$40", and a final chord that rings out.
Run: python3 music.py [out.wav]
"""
import sys
import wave
import numpy as np

SR = 44100
DUR = 12.0
BEAT = 60 / 80
N = int(SR * DUR)
L = np.zeros(N)
R = np.zeros(N)
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * np.sqrt((1 - pan) / 2)
    R[i:i + len(sig)] += sig * np.sqrt((1 + pan) / 2)


def epiano(midi, length=1.6, vel=1.0):
    """FM electric piano (Rhodes-like)."""
    t = np.arange(int(SR * length)) / SR
    f = hz(midi)
    index = 1.8 * np.exp(-t * 6) + 0.25
    mod = np.sin(2 * np.pi * f * t) * index
    tine = 0.15 * np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 30)
    env = np.exp(-t * 2.2) * np.minimum(1, t * 400)
    rel = np.minimum(1, (length - t) * 8)
    return (np.sin(2 * np.pi * f * t + mod) + tine) * env * rel * vel


def pad(midis, length, attack=1.0):
    t = np.arange(int(SR * length)) / SR
    s = np.zeros_like(t)
    for m in midis:
        for d in (-0.07, 0.0, 0.07):
            f = hz(m + d)
            s += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t)
    env = np.minimum(1, t / attack) * np.minimum(1, (length - t) / 0.6)
    return s / (len(midis) * 3) * env


def bass(midi, length):
    t = np.arange(int(SR * length)) / SR
    f = hz(midi)
    env = np.minimum(1, t * 200) * np.exp(-t * 1.2) * np.minimum(1, (length - t) * 10)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)) * env


def kick():
    t = np.arange(int(SR * 0.35)) / SR
    f = 50 + 90 * np.exp(-t * 35)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)


def hat(length=0.06):
    n = rng.standard_normal(int(SR * length))
    n = np.diff(n, prepend=0)  # brighten
    t = np.arange(len(n)) / SR
    return n * np.exp(-t * 70)


def bell(midi, length=2.5):
    t = np.arange(int(SR * length)) / SR
    f = hz(midi)
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 2.0 * np.exp(-t * 3)
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 2.0) * np.minimum(1, t * 800)


# Chords (bar start in beats, length in beats, voicing, bass note)
chords = [
    (0, 4, [62, 66, 69, 73, 76], 38),    # Dmaj9
    (4, 4, [59, 62, 66, 69, 73], 35),    # Bm9
    (8, 4, [55, 59, 62, 66, 69], 43),    # Gmaj7(9)
    (12, 2, [57, 62, 64, 69, 71], 45),   # A6sus
    (14, 2, [62, 66, 69, 73, 76], 38),   # Dmaj9 (rings out)
]

for start_b, len_b, notes, root in chords:
    start = start_b * BEAT
    length = len_b * BEAT
    add(pad(notes, length + 0.5, attack=0.8 if start_b == 0 else 0.4), start, gain=0.32)
    if start_b >= 2 or start_b == 0:
        add(bass(root, length), start, gain=0.0 if start_b == 0 else 0.28)
    # eighth-note arpeggio, up then down
    order = notes + notes[-2:0:-1]
    final = start_b == 14
    steps = 2 if final else len_b * 2
    for k in range(steps):
        m = order[k % len(order)] + 12
        vel = 0.9 if k % 2 == 0 else 0.6
        add(epiano(m, 2.4 if final else 1.4, vel), start + k * BEAT / 2,
            pan=0.35 if k % 2 else -0.35, gain=0.26)
    if final:  # whole chord struck once to end
        for m in notes:
            add(epiano(m + 12, 2.6, 0.7), start + 0.01, gain=0.12)

# Bass enters with the studio photo (beat 2 = 1.5 s)
add(bass(38, 1.5), 1.5, gain=0.28)

# Drums from bar 2 to the final chord
for b in range(4, 14):
    if b % 2 == 0:
        add(kick(), b * BEAT, gain=0.3)
for e in range(4, 28):  # eighths from 1.5 s
    if e % 2 == 1 or e >= 8:
        add(hat(), e * BEAT / 2, pan=0.25, gain=0.05 if e % 2 else 0.025)

# Bell as the light sweeps over "$40" (~3.7 s), echoed at the second sweep (~9.2 s)
add(bell(86), 3.75, pan=0.1, gain=0.18)
add(bell(93), 3.75 + BEAT / 2, pan=-0.1, gain=0.1)
add(bell(86), 9.0, pan=0.1, gain=0.12)


def reverb(x):
    out = x.copy()
    for d, g in ((0.0297, 0.5), (0.0371, 0.47), (0.0411, 0.44), (0.0437, 0.42)):
        k = int(d * SR)
        y = np.zeros_like(x)
        y[:k] = x[:k]
        for i in range(k, len(x), k):  # block feedback comb
            j = min(i + k, len(x))
            y[i:j] = x[i:j] + g * y[i - k:j - k]
        out += 0.12 * y
    return out


L, R = reverb(L), reverb(R)
mix = np.stack([L, R], axis=1)
fade = np.ones(N)
fo = int(SR * 0.8)
fade[-fo:] = np.linspace(1, 0, fo) ** 1.5
mix *= fade[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.3) * 0.85  # gentle limiter
out = sys.argv[1] if len(sys.argv) > 1 else 'music.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', out)
