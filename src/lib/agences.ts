// Villes couvertes par Skillway, regroupées par région, pour les pages « Mon agence ».
// Pas d'adresse physique ni d'horaires propres à une ville : l'équipe de conseillers est
// joignable sur une seule ligne, et les enseignants interviennent à domicile ou en ligne.
export type Agence = { slug: string; nom: string; region: string; quartiers?: string[] }

export const TELEPHONE = '+237 622 244 994'
export const TEL_HREF = 'tel:+237622244994'
export const HORAIRES = 'Du lundi au samedi, de 8 h à 19 h'

export const REGIONS: { nom: string; villes: Agence[] }[] = [
  { nom: 'Centre', villes: [{ slug: 'yaounde', nom: 'Yaoundé', region: 'Centre' }] },
  { nom: 'Littoral', villes: [{ slug: 'douala', nom: 'Douala', region: 'Littoral' }, { slug: 'edea', nom: 'Edéa', region: 'Littoral' }] },
  { nom: 'Ouest', villes: [{ slug: 'bafoussam', nom: 'Bafoussam', region: 'Ouest' }, { slug: 'dschang', nom: 'Dschang', region: 'Ouest' }] },
  { nom: 'Nord-Ouest', villes: [{ slug: 'bamenda', nom: 'Bamenda', region: 'Nord-Ouest' }] },
  { nom: 'Sud-Ouest', villes: [{ slug: 'buea', nom: 'Buea', region: 'Sud-Ouest' }, { slug: 'limbe', nom: 'Limbé', region: 'Sud-Ouest' }, { slug: 'kumba', nom: 'Kumba', region: 'Sud-Ouest' }] },
  { nom: 'Sud', villes: [{ slug: 'kribi', nom: 'Kribi', region: 'Sud' }, { slug: 'ebolowa', nom: 'Ebolowa', region: 'Sud' }] },
  { nom: 'Est', villes: [{ slug: 'bertoua', nom: 'Bertoua', region: 'Est' }] },
  { nom: 'Adamaoua', villes: [{ slug: 'ngaoundere', nom: 'Ngaoundéré', region: 'Adamaoua' }] },
  { nom: 'Nord', villes: [{ slug: 'garoua', nom: 'Garoua', region: 'Nord' }] },
  { nom: 'Extrême-Nord', villes: [{ slug: 'maroua', nom: 'Maroua', region: 'Extrême-Nord' }] },
]

export const AGENCES: Agence[] = REGIONS.flatMap((r) => r.villes)
export const GRANDES_VILLES = ['yaounde', 'douala', 'bafoussam']
export const lienAgence = (slug: string) => `/agence/${slug}`
export const lienDemande = (nom: string) => `/demande?city=${encodeURIComponent(nom)}`

const simple = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]/g, '')

// Ville tapée par le visiteur → agence, sans tenir compte des accents ni de la casse
export function trouverAgence(saisie: string): Agence | undefined {
  const q = simple(saisie)
  if (!q) return undefined
  return AGENCES.find((a) => simple(a.nom) === q) ?? AGENCES.find((a) => simple(a.nom).startsWith(q))
}

// Conseillers joignables maintenant ? (heure du Cameroun, lundi–samedi, 8 h–19 h)
export function ouvertMaintenant(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Douala', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date)
  const jour = parts.find((p) => p.type === 'weekday')?.value
  const heure = Number(parts.find((p) => p.type === 'hour')?.value)
  return jour !== 'Sun' && heure >= 8 && heure < 19
}
