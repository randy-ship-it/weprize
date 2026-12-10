import { PROVINCES, QUEBEC_MSG, isQuebec } from '../lib/geo'

/**
 * Province picker without Quebec. If a saved or typed value is Quebec, it is shown as unavailable with a message,
 * so old records still display but cannot be submitted.
 */
export function ProvinceSelect({
  value,
  onChange,
  onBlur,
  className,
  autoComplete = 'address-level1',
  required,
}: {
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  className?: string
  autoComplete?: string
  required?: boolean
}) {
  const qc = isQuebec(value)
  const known = (PROVINCES as readonly string[]).includes(value)
  return (
    <>
      <select
        autoComplete={autoComplete}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={qc || undefined}
        className={className}
        data-testid="province-select"
      >
        {!known && value ? (
          <option value={value} disabled={qc}>
            {qc ? `${value} (not available)` : value}
          </option>
        ) : null}
        {PROVINCES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      {qc ? (
        <span className="mt-1 block text-xs font-semibold text-rose-600" role="alert" data-testid="quebec-msg">
          {QUEBEC_MSG}
        </span>
      ) : null}
    </>
  )
}
