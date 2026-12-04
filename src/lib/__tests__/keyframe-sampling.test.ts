import {KEYFRAME_SAMPLE_WINDOW_S, sampleKeyframesPerWindow, secureRandom} from "../keyframe-sampling";

/** Keyframes of a constant-frame-rate video where every `every`-th frame (plus 1 and 2) is a keyframe. */
function keyframes(frames: number, fps: number, every: number) {
  const out: {index: number; time: number}[] = [];
  for (let i = 0; i < frames; i++) {
    if (i <= 2 || i % every === 0) out.push({index: i, time: i / fps});
  }
  return out;
}

const windowOf = (t: number) => Math.floor(t / KEYFRAME_SAMPLE_WINDOW_S + 1e-9);

describe("sampleKeyframesPerWindow", () => {
  it("default N at 30 fps: keeps every keyframe from 0.5 s on (one per window already)", () => {
    const kfs = keyframes(151, 30, 15).filter((k) => k.index !== 0); // the queue drops frame 0
    const picked = sampleKeyframesPerWindow(kfs, 0.5, () => 0);
    expect(picked.map((k) => k.index)).toEqual([1, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150]);
  });

  it("default N: window 0 holds bootstrap frames 1 and 2, of which one is checked", () => {
    const kfs = keyframes(151, 30, 15).filter((k) => k.index !== 0);
    expect(sampleKeyframesPerWindow(kfs, 0.5, () => 0.99)[0].index).toBe(2);
  });

  it("every frame a keyframe (N=1) at 30 fps: one check per 0.5 s window, 2 per second", () => {
    const kfs = keyframes(151, 30, 1).filter((k) => k.index !== 0); // 150 keyframes
    const picked = sampleKeyframesPerWindow(kfs);
    expect(picked).toHaveLength(11); // windows 0..10 for 5.03 s
    const windows = picked.map((k) => windowOf(k.time));
    expect(new Set(windows).size).toBe(picked.length);
    expect(windows).toEqual([...windows].sort((a, b) => a - b));
  });

  it("picks are spread over the whole window, driven by the random source", () => {
    const kfs = keyframes(30, 30, 1).slice(15); // frames 15..29, all in window 1
    expect(sampleKeyframesPerWindow(kfs, 0.5, () => 0)[0].index).toBe(15);
    expect(sampleKeyframesPerWindow(kfs, 0.5, () => 0.5)[0].index).toBe(22);
    expect(sampleKeyframesPerWindow(kfs, 0.5, () => 0.999999)[0].index).toBe(29);
  });

  it("keeps a keyframe at exactly k * window in window k (float-safe)", () => {
    const kfs = [{index: 15, time: 15 / 30}, {index: 45, time: 45 / 30}];
    const picked = sampleKeyframesPerWindow(kfs, 0.5, () => 0);
    expect(picked.map((k) => windowOf(k.time))).toEqual([1, 3]);
  });

  it("skips windows without keyframes and returns picks in time order", () => {
    const kfs = [{index: 90, time: 3}, {index: 15, time: 0.5}, {index: 30, time: 1}];
    expect(sampleKeyframesPerWindow(kfs, 0.5, () => 0).map((k) => k.index)).toEqual([15, 30, 90]);
  });

  it("returns every keyframe for a non-positive window", () => {
    const kfs = keyframes(10, 30, 1);
    expect(sampleKeyframesPerWindow(kfs, 0)).toHaveLength(kfs.length);
  });

  it("secureRandom stays in [0, 1)", () => {
    for (let i = 0; i < 1000; i++) {
      const r = secureRandom();
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
    }
  });
});
