/** Provinces and territories WePrize serves. Quebec is excluded for now. */
export const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'SK', 'YT'] as const
export const QUEBEC_MSG = 'Not available in Quebec yet'
/** True for QC, PQ, Que, Quebec, Québec (any case or spacing). */
export function isQuebec(v: unknown): boolean {
  const s = String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()
  return s === 'qc' || s === 'pq' || s === 'que' || s === 'quebec'
}
