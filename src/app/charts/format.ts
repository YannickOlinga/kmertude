// Formatage des nombres des graphiques (français, espaces ordinaires)
const nf = new Intl.NumberFormat('fr-FR')
const NBSP = new RegExp('[\\u00a0\\u202f]', 'g')
export const nombre = (n: number) => nf.format(Math.round(n)).replace(NBSP, ' ')
export function compact(n: number) {
  const a = Math.abs(n)
  if (a >= 1_000_000) return `${(n / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1).replace('.', ',').replace(',0', '')} M`
  if (a >= 10_000) return `${Math.round(n / 1000)} k`
  return nombre(n)
}
