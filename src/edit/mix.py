"""Edit stage (audio). Input: timeline.json. Output: audio.wav with voice, SFX and a generated music bed.

SFX and music are synthesized here, so there is nothing to license.
"""
import json, sys
import numpy as np
import soundfile as sf

SR = 48000

def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)

def tick():
    n = int(0.08 * SR); t = np.arange(n) / SR
    return 0.5 * np.sin(2 * np.pi * 1100 * t) * env(n, 0.001, 0.015)

def pop():
    n = int(0.14 * SR); t = np.arange(n) / SR
    f = 420 + 700 * (t / t[-1])
    return 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.05)

def chime():
    n = int(1.2 * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for i, f in enumerate([659.25, 987.77, 1318.5]):
        d = int(i * 0.09 * SR)
        out[d:] += 0.3 * np.sin(2 * np.pi * f * t[: n - d]) * env(n - d, 0.002, 0.35)
    return out

def noise(n, seed=0):
    return np.random.default_rng(seed).uniform(-1, 1, n)

def whoosh():
    n = int(0.28 * SR); t = np.arange(n) / SR
    x = noise(n, 7)
    # Band sweep: a crude moving low-pass made by mixing smoothed noise.
    k = np.exp(-((t - 0.14) / 0.08) ** 2)
    sm = np.convolve(x, np.ones(24) / 24, mode="same")
    return 0.35 * sm * k

def coin():
    n = int(0.45 * SR); t = np.arange(n) / SR
    a = np.sin(2 * np.pi * 988 * t) * (t < 0.07)
    b = np.sin(2 * np.pi * 1319 * t) * (t >= 0.07)
    return 0.3 * (a + b) * env(n, 0.001, 0.18)

def fail():
    n = int(0.9 * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for i, f in enumerate([392, 370, 349, 330]):
        s = int(i * 0.17 * SR); m = n - s
        out[s:] += 0.25 * np.sign(np.sin(2 * np.pi * f * t[:m])) * env(m, 0.005, 0.12)
    return out * 0.6

def boom():
    n = int(0.7 * SR); t = np.arange(n) / SR
    f = 90 * np.exp(-t * 3)
    return 0.7 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.2) + 0.15 * noise(n, 3) * env(n, 0.001, 0.05)

def sparkle():
    n = int(0.8 * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for i, f in enumerate([1568, 2093, 2637, 3136]):
        s = int(i * 0.06 * SR); m = n - s
        out[s:] += 0.12 * np.sin(2 * np.pi * f * t[:m]) * env(m, 0.001, 0.12)
    return out

def cheer():
    n = int(1.4 * SR)
    x = np.convolve(noise(n, 11), np.ones(40) / 40, mode="same")
    e = np.minimum(1, np.arange(n) / (0.15 * SR)) * np.exp(-np.arange(n) / (0.7 * SR))
    return 0.5 * x * e * (1 + 0.3 * np.sin(2 * np.pi * 7 * np.arange(n) / SR))

def story_music(seconds, seed):
    """Bouncy major-key loop with a kick and hat, like the game-story genre. Synthesized, so nothing to license."""
    r = np.random.default_rng(seed)
    root = 196.0 * 2 ** (r.integers(0, 6) / 12)
    progs = [[0, 7, 9, 5], [0, 5, 7, 5], [0, 9, 5, 7], [0, 4, 5, 7]]
    prog = progs[r.integers(len(progs))]
    bpm = int(r.integers(112, 128)); beat = 60 / bpm
    n = int(seconds * SR); out = np.zeros(n)
    bar = 4 * beat; i = 0
    kick_n = int(0.18 * SR); kt = np.arange(kick_n) / SR
    kick = np.sin(2 * np.pi * np.cumsum(60 + 120 * np.exp(-kt * 30)) / SR) * env(kick_n, 0.001, 0.08)
    hat_n = int(0.05 * SR); hat = np.diff(noise(hat_n + 1, 5)) * env(hat_n, 0.0005, 0.012)
    while i * bar < seconds:
        base = root * 2 ** (prog[i % 4] / 12)
        minor = prog[i % 4] in (9, 4)
        chord = [base, base * 2 ** ((3 if minor else 4) / 12), base * 2 ** (7 / 12)]
        s = int(i * bar * SR)
        for k in range(8):
            ps = s + int(k * beat / 2 * SR)
            if ps >= n: break
            f = chord[[0, 1, 2, 1, 0, 2, 1, 2][k]] * 2
            pm = min(int(0.22 * SR), n - ps)
            tt = np.arange(pm) / SR
            out[ps:ps + pm] += 0.06 * np.sign(np.sin(2 * np.pi * f * tt)) * env(pm, 0.002, 0.06)
            bm = min(int(beat / 2 * SR), n - ps)
            if k % 2 == 0:
                out[ps:ps + bm] += 0.10 * np.sin(2 * np.pi * chord[0] / 2 * np.arange(bm) / SR) * env(bm, 0.003, 0.12)
                place(out, kick, ps / SR, 0.35)
            place(out, hat, (ps + int(beat / 4 * SR)) / SR, 0.25)
        i += 1
    fade = int(0.6 * SR)
    out[:fade] *= np.linspace(0, 1, fade); out[-fade:] *= np.linspace(1, 0, fade)
    return out

def music(seconds, seed):
    """Soft pad + plucked arpeggio over a four-chord loop. Key, tempo and progression depend on the seed."""
    r = np.random.default_rng(seed)
    root = 220.0 * 2 ** (r.integers(-3, 4) / 12)
    progs = [[0, 8, 3, 10], [0, 5, 8, 7], [0, 3, 8, 10], [0, 10, 8, 7]]  # minor-key loops, in semitones
    prog = progs[r.integers(len(progs))]
    bpm = int(r.integers(78, 96)); beat = 60 / bpm
    n = int(seconds * SR); out = np.zeros(n)
    bar = 4 * beat; i = 0
    while i * bar < seconds:
        base = root * 2 ** (prog[i % 4] / 12)
        minor = prog[i % 4] in (0, 5, 7)
        chord = [base, base * 2 ** ((3 if minor else 4) / 12), base * 2 ** (7 / 12)]
        s = int(i * bar * SR); m = min(int(bar * SR) + int(0.4 * SR), n - s)
        t = np.arange(m) / SR
        e = np.minimum(1, t / 0.5) * np.minimum(1, (m / SR - t) / 0.5).clip(0)
        for f in chord:
            out[s:s + m] += 0.10 * e * (np.sin(2 * np.pi * f / 2 * t) + 0.4 * np.sin(2 * np.pi * f * t))
        for k in range(8):
            f = chord[[0, 1, 2, 1][k % 4]] * 2
            ps = s + int(k * beat / 2 * SR); pm = min(int(0.5 * SR), n - ps)
            if pm > 0:
                out[ps:ps + pm] += 0.07 * np.sin(2 * np.pi * f * np.arange(pm) / SR) * env(pm, 0.004, 0.16)
        i += 1
    fade = int(1.0 * SR)
    out[:fade] *= np.linspace(0, 1, fade); out[-fade:] *= np.linspace(1, 0, fade)
    return out

def place(dst, src, at, gain=1.0):
    s = int(at * SR); m = min(len(src), len(dst) - s)
    if m > 0: dst[s:s + m] += gain * src[:m]

def main(timeline_path, out_path, seed):
    tl = json.load(open(timeline_path)); fps = tl["fps"]
    total = tl["durationInFrames"] / fps
    voice = np.zeros(int(total * SR) + SR)
    for line in tl["lines"]:
        x, sr = sf.read(line["audio"], dtype="float32")
        if x.ndim > 1: x = x.mean(axis=1)
        if sr != SR:
            x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
        place(voice, x, line["from"] / fps)
    voice *= 0.85 / max(1e-6, np.abs(voice).max())
    fx = np.zeros_like(voice)
    sounds = {"tick": tick(), "pop": pop(), "chime": chime(), "whoosh": whoosh(), "coin": coin(), "fail": fail(), "boom": boom(), "sparkle": sparkle(), "cheer": cheer()}
    for e in tl["sfx"]:
        place(fx, sounds[e["type"]], e["frame"] / fps, 0.55)
    story = tl.get("music") == "story"
    bed = (story_music if story else music)(len(voice) / SR, seed)[: len(voice)]
    mix = voice + fx + (0.22 if story else 0.32) * bed
    mix = mix[: int(total * SR)]
    mix = np.tanh(mix * 1.1) * 0.9
    sf.write(out_path, np.stack([mix, mix], axis=1), SR, subtype="PCM_16")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1)
