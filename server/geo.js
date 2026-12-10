/** Quebec is excluded for now. Applies to new submissions only; stored records are left as they are. */
export const QUEBEC_MSG = 'Not available in Quebec yet'
export function isQuebec(v) {
  const s = String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()
  return s === 'qc' || s === 'pq' || s === 'que' || s === 'quebec'
}
