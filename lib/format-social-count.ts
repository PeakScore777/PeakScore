/**
 * Compact social counters using the same scale as TikTok-style engagement labels.
 * 0–999: exact, 1K–999K: thousands, 1M–999M: millions,
 * 1B–999B: billions, then trillions and larger units.
 */
export function formatSocialCount(value: number | null | undefined): string {
  const parsed = Number(value);
  const count = Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0;

  if (count < 1_000) return String(count);

  const suffixes = ["K", "M", "B", "T", "Q", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  let unitIndex = Math.floor(Math.log10(count) / 3) - 1;
  unitIndex = Math.max(0, Math.min(unitIndex, suffixes.length - 1));

  let scaled = count / (1_000 ** (unitIndex + 1));
  let rounded = Math.round(scaled * 10) / 10;

  // Promote rounded values such as 999.9K to the next unit.
  if (rounded >= 1_000 && unitIndex < suffixes.length - 1) {
    unitIndex += 1;
    scaled = count / (1_000 ** (unitIndex + 1));
    rounded = Math.round(scaled * 10) / 10;
  }

  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return formatted + suffixes[unitIndex];
}
