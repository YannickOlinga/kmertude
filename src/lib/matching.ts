// Suggestion automatique d'enseignants pour une demande de cours.
// Score sur 100, calculé côté front à partir des données déjà exposées par l'API :
//   matière (35) · proximité (30) · note (15) · marge (12) · disponibilité / charge (8)
import type { DemandeCours, Enseignant, Zone } from './backend'

export type Suggestion = {
  score: number
  raisons: { ok: boolean; label: string }[]
  tarifConseille: number | null
  bloquant: boolean // pas proposé d'office : matière absente, hors zone en présentiel, ou compatibilité sous le seuil
}

// Seuil de compatibilité : seuls les profils à PLUS de 25 % sont proposés comme compatibles.
// Les autres restent accessibles dans « Tous », signalés « Hors critères ».
export const SEUIL_COMPATIBILITE = 25

export const norm = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Rapprochements usuels entre libellés de matières (« Maths » ≈ « Mathématiques », « PC » ≈ « Physique-Chimie »)
const ALIAS: Record<string, string[]> = {
  mathematiques: ['maths', 'math', 'mathematique'],
  'physique chimie': ['physique', 'chimie', 'pc', 'sciences physiques'],
  'sciences de la vie et de la terre': ['svt', 'biologie', 'sciences naturelles'],
  anglais: ['english', 'langue anglaise'],
  francais: ['langue francaise', 'litterature'],
  informatique: ['info', 'programmation', 'tic'],
}
function matiereMatch(specialites: string | null, matiere: string): 'exact' | 'proche' | null {
  const spec = norm(specialites)
  const m = norm(matiere)
  if (!spec || !m) return null
  if (spec.includes(m)) return 'exact'
  for (const [k, al] of Object.entries(ALIAS)) {
    const famille = [k, ...al]
    if (famille.some((x) => m === x || m.includes(x)) && famille.some((x) => spec.includes(x))) return 'proche'
  }
  return null
}

function proximite(zones: Zone[], d: DemandeCours): { pts: number; label: string; ok: boolean } {
  if (d.modalite === 'en_ligne') return { pts: 30, label: 'Cours en ligne', ok: true }
  const actives = zones.filter((z) => z.actif !== false)
  if (actives.length === 0) return { pts: 0, label: 'Zones non renseignées', ok: false }
  const ville = norm(d.localisation_ville)
  const quartier = norm(d.localisation_quartier)
  const arr = norm(d.commune_arrondissement)
  let best = { pts: 0, label: 'Hors zone', ok: false }
  for (const z of actives) {
    if (norm(z.ville) !== ville) continue
    const c = quartier && norm(z.quartier) === quartier ? { pts: 30, label: `Intervient à ${d.localisation_quartier}`, ok: true }
      : arr && norm(z.commune_arrondissement) === arr ? { pts: 22, label: `Même arrondissement (${z.commune_arrondissement})`, ok: true }
        : !z.quartier ? { pts: 18, label: `Toute la ville de ${z.ville}`, ok: true }
          : (z.rayon_km ?? 0) >= 5 ? { pts: 14, label: `${z.ville}, rayon ${z.rayon_km} km`, ok: true }
            : { pts: 8, label: `Même ville (${z.quartier})`, ok: true }
    if (c.pts > best.pts) best = c
  }
  return best
}

export function suggerer(e: Enseignant, zones: Zone[], d: DemandeCours, tarifClient: number | null, missionsActives: number): Suggestion {
  const raisons: Suggestion['raisons'] = []
  let score = 0

  const mat = matiereMatch(e.specialites, d.matiere)
  score += mat === 'exact' ? 35 : mat === 'proche' ? 22 : 0
  raisons.push({ ok: Boolean(mat), label: mat === 'exact' ? `Enseigne ${d.matiere}` : mat === 'proche' ? 'Matière proche' : `N’enseigne pas ${d.matiere}` })

  const prox = proximite(zones, d)
  score += prox.pts
  raisons.push({ ok: prox.ok, label: prox.label })

  // Note : un profil sans avis reçoit une note neutre (3/5) pour ne pas écraser les nouveaux
  const note = e.nombre_avis > 0 ? e.note_sur_5 : 3
  score += Math.round((note / 5) * 15)
  if (e.nombre_avis > 0) raisons.push({ ok: e.note_sur_5 >= 4, label: `★ ${e.note_sur_5.toFixed(1)} (${e.nombre_avis} avis)` })
  else raisons.push({ ok: true, label: 'Nouveau profil' })

  // Tarif conseillé : le tarif souhaité du prof, plafonné à 70 % du tarif client (marge cible 30 %)
  let tarifConseille = e.tarif_horaire ?? null
  if (tarifClient) {
    const plafond = plafondTarifProf(tarifClient)
    tarifConseille = e.tarif_horaire ? Math.min(e.tarif_horaire, plafond) : plafond
    const souhait = e.tarif_horaire ?? plafond
    const marge = (tarifClient - souhait) / tarifClient
    score += marge >= 0.3 ? 12 : marge >= 0.15 ? 8 : marge > 0 ? 4 : 0
    if (e.tarif_horaire) raisons.push({ ok: marge > 0, label: marge > 0 ? `Souhaite ${e.tarif_horaire.toLocaleString('fr-FR')} FCFA/h` : 'Tarif souhaité trop élevé' })
  }

  // Charge : on privilégie les profs disponibles
  score += missionsActives === 0 ? 8 : missionsActives <= 2 ? 5 : missionsActives <= 4 ? 2 : 0
  raisons.push({ ok: missionsActives <= 4, label: missionsActives === 0 ? 'Disponible' : `${missionsActives} mission${missionsActives > 1 ? 's' : ''} en cours` })

  const total = Math.min(100, score)
  const bloquant = !mat || !prox.ok || total <= SEUIL_COMPATIBILITE
  return { score: total, raisons, tarifConseille, bloquant }
}

// Marge minimale de Skillway sur chaque heure : le tarif proposé à l'enseignant ne peut pas dépasser
// 70 % du tarif client (arrondi à la centaine inférieure). Appliqué à chaque envoi de proposition.
export const MARGE_MIN = 0.3
export const plafondTarifProf = (tarifClient: number) => Math.floor((tarifClient * (1 - MARGE_MIN)) / 100) * 100
// Message d'erreur si le tarif dépasse le plafond, sinon null
export function controleTarifProf(tarifProf: number, tarifClient: number | null | undefined): string | null {
  if (!tarifClient) return null
  const max = plafondTarifProf(tarifClient)
  return tarifProf > max
    ? `Tarif trop élevé : ${max.toLocaleString('fr-FR')} FCFA/h maximum pour garder la marge minimale de ${MARGE_MIN * 100} % (tarif client ${tarifClient.toLocaleString('fr-FR')} FCFA/h).`
    : null
}
