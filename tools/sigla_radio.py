"""Crea assets/sigla_radio.wav: la sigla originale della radio di KILLA NEWS (circa 4 secondi)."""
import os
import wave

import numpy as np

SR = 32000
t_end = 4.2
out = np.zeros(int(SR * t_end))


def add(at, sig, vol):
    i = int(at * SR)
    sig = sig[:len(out) - i]
    out[i:i + len(sig)] += sig * vol


def tone(f, dur, decay, bright=0.5):
    t = np.arange(int(SR * dur)) / SR
    s = sum(bright ** k * np.sin(2 * np.pi * f * (k + 1) * t) for k in range(5))
    return s * np.exp(-t * decay) * np.minimum(1, t / 0.004)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


rng = np.random.default_rng(7)
for at in (0, .75, 1.5, 2.25):                      # cassa
    t = np.arange(int(SR * .35)) / SR
    add(at, np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 30)))) * np.exp(-t * 11), .8)
for k in range(12):                                  # ticchettio da redazione
    t = np.arange(int(SR * .04)) / SR
    add(k * .1875, np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 160), .10 if k % 2 else .16)
for at, m in zip((0, .1875, .375, .75, .9375, 1.125, 1.5, 1.6875, 1.875), (69, 72, 76, 67, 71, 74, 65, 69, 72)):
    add(at, tone(hz(m), .9, 5), .20)
    add(at + .2, tone(hz(m), .7, 6), .06)
for at, m in ((0, 45), (.75, 43), (1.5, 41)):        # basso
    add(at, tone(hz(m), .7, 3, .35), .30)
for m in (45, 57, 64, 69, 73, 76, 81):               # accordo finale
    add(2.25, tone(hz(m), 1.95, 1.7, .45), .15)
out = np.tanh(out * 1.1)
out[-int(SR * .4):] *= np.linspace(1, 0, int(SR * .4))
out *= .7 / np.abs(out).max()
dest = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "sigla_radio.wav")
with wave.open(dest, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print(dest, os.path.getsize(dest))
