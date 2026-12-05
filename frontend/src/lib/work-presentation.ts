import { toNumberOrNull, UI_LOCALE } from './activity-format'

export type Quantity = { value: number | string | null | undefined; unit: string }

/** Keep an absent measure distinct from a recorded zero. */
export function displayQuantity({ value, unit }: Quantity): string {
  const amount = toNumberOrNull(value)
  return amount === null ? 'Not reported' : `${new Intl.NumberFormat(UI_LOCALE, { minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 20 }).format(amount)}${unit ? ` ${unit}` : ''}`
}

export function updateFilter(search: string, key: string, value: string | null): string {
  const next = new URLSearchParams(search)
  if (value) next.set(key, value)
  else next.delete(key)
  return next.toString()
}
