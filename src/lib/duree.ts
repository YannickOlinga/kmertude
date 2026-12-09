// Durées et horaires au quart d'heure, affichés en heures (« 1 h 30 », « 45 min »).
export const fmtDuree = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60
  return h === 0 ? `${m} min` : m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

// Options d'une liste de durées (15 min → 8 h) ; la valeur actuelle est gardée même hors grille
export function optionsDuree(actuelle?: number, min = 15, max = 480) {
  const out: number[] = []
  for (let m = min; m <= max; m += 15) out.push(m)
  if (actuelle && actuelle > 0 && !out.includes(actuelle)) out.push(actuelle)
  return out.sort((a, b) => a - b).map((m) => ({ value: String(m), label: fmtDuree(m) }))
}

// Heures de début (« HH:MM ») au quart d'heure, de 6 h à 22 h
export function optionsHeure(actuelle?: string, de = 6, a = 22) {
  const out: string[] = []
  for (let m = de * 60; m <= a * 60; m += 15) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  if (actuelle && /^\d{2}:\d{2}$/.test(actuelle) && !out.includes(actuelle)) out.push(actuelle)
  return out.sort().map((v) => ({ value: v, label: v.replace(':', 'h') }))
}
