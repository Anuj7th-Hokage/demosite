/** Stored project and budget amounts are in lakhs. 1 crore = 100 lakhs. */
export const LAKHS_PER_CRORE = 100;
/** Rupee fields such as administrative approval cost. 1 crore = 1,00,00,000 rupees. */
export const RUPEES_PER_CRORE = 10000000;

const croreFormat = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function toAmount(value) {
  if (value === '' || value == null) return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function lakhsToCrore(lakhs) {
  return toAmount(lakhs) / LAKHS_PER_CRORE;
}

/** Turn a crore entry back into lakhs, kept to 0.01 lakh. */
export function croreToLakhs(crore) {
  return Number((toAmount(crore) * LAKHS_PER_CRORE).toFixed(2));
}

export function rupeesToCrore(rupees) {
  return toAmount(rupees) / RUPEES_PER_CRORE;
}

export function croreToRupees(crore) {
  return Math.round(toAmount(crore) * RUPEES_PER_CRORE);
}

/** Format a number that is already in crores. */
export function formatCrore(crore) {
  return `₹${croreFormat.format(toAmount(crore))} Cr`;
}

/** Format a stored lakh amount as crores. */
export function formatLakhsAsCrore(lakhs) {
  return formatCrore(lakhsToCrore(lakhs));
}

/** Format a rupee amount as crores. */
export function formatRupeesAsCrore(rupees) {
  return formatCrore(rupeesToCrore(rupees));
}

/** Editable crore text from lakhs. Four decimals keep a 0.01 lakh round-trip exact. */
export function croreInputFromLakhs(lakhs) {
  if (lakhs === '' || lakhs == null) return '';
  const number = Number(lakhs);
  if (!Number.isFinite(number)) return '';
  return String(Number((number / LAKHS_PER_CRORE).toFixed(4)));
}

export function croreInputFromRupees(rupees) {
  if (rupees === '' || rupees == null) return '';
  const number = Number(rupees);
  if (!Number.isFinite(number)) return '';
  return String(Number((number / RUPEES_PER_CRORE).toFixed(4)));
}
