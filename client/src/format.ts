/** Turn milliseconds into seconds with one decimal, e.g. 1234 → "1.2s". */
export function formatMs(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}
