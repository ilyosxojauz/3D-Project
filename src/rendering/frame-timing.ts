const scales = [1, .90, .80, .70] as const;

export function frameTiming(record: boolean) {
  const history = new Float32Array(600);
  let samples = 0;
  let index = 0;
  let tier = 0;
  let fast = 0;
  let slow = 0;
  let windowMs = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  let windowFrames = 0;

  function update(ms: number, automatic: boolean) {
    if (ms <= 0) return;
    if (record) history[samples++ % history.length] = ms;
    if (!automatic) return;
    windowFrames++;
    windowMs += ms;
    if (ms > 20.8) slowFrames++;
    if (ms < 18.2) fastFrames++;
    if (windowMs < 1000) return;
    slow = slowFrames / windowFrames > .25 ? slow + 1 : 0;
    fast = fastFrames / windowFrames > .94 ? fast + 1 : 0;
    if (slow >= 2 && index < scales.length - 1) {
      index++;
      fast = slow = 0;
    } else if (fast >= 7 && index > 0) {
      index--;
      fast = slow = 0;
    }
    windowMs = slowFrames = fastFrames = windowFrames = 0;
    tier = scales[index];
  }

  function reset() {
    samples = 0;
  }

  function restartQuality() {
    index = fast = slow = windowMs = slowFrames = fastFrames = windowFrames = 0;
    tier = 1;
  }

  function summary() {
    const count = Math.min(samples, history.length);
    if (!count) return { count, median: 0, p95: 0, p99: 0, fps: 0 };
    const values = history.slice(0, count).sort();
    const percentile = (fraction: number) => Math.round(values[Math.ceil(count * fraction) - 1] * 100) / 100;
    const median = percentile(.5);
    return { count, median, p95: percentile(.95), p99: percentile(.99), fps: Math.round(1000 / median * 10) / 10 };
  }

  return { update, reset, restartQuality, summary, scale: () => tier || 1 };
}
