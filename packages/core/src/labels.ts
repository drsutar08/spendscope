/**
 * A short, readable label for an account chip. Statement file names are often long
 * ("BIJAYKUSUTAR_24010213441_BankStatement"), and the end is what tells them apart, so
 * long names keep their start and end and drop the middle.
 */
export function accountLabel(fileName: string, bank?: string, max = 30): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  const short = base.length > max ? `${base.slice(0, 9)}…${base.slice(-(max - 10))}` : base;
  return bank && !short.toLowerCase().startsWith(bank.toLowerCase()) ? `${bank}: ${short}` : short;
}
