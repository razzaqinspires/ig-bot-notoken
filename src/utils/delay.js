/**
 * Menghasilkan delay acak dengan distribusi dinamis (Simulasi Perilaku Manusia)
 */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const humanDelay = async (minMs = 12000, maxMs = 28000) => {
  const jitter = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  await sleep(jitter);
};
