export const TYRE_COMPOUND_NAMES: Record<number, string> = {
  16: 'C5 (Soft)', 17: 'C4 (Medium)', 18: 'C3 (Hard)',
  19: 'C2 (Hard+)', 20: 'C1 (Hard++)', 21: 'C0 (Hard+++)',
  7: 'Inter', 8: 'Wet',
  9: 'Classic Dry', 10: 'Classic Wet',
  11: 'F2 Super Soft', 12: 'F2 Soft', 13: 'F2 Medium', 14: 'F2 Hard', 15: 'F2 Wet',
}

export function getTyreName(compound: number): string {
  return TYRE_COMPOUND_NAMES[compound] ?? `Compound ${compound}`
}
