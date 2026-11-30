// Statistiques du cockpit : séries temporelles sur une période, et comparaison à la période précédente.
// Inscriptions, demandes, missions, facturation et encaissements sont calculés à partir des listes
// existantes (données datées) ; les visites viennent de GET /statistics/visites (mesure d'audience).
import { api, ApiError } from './api'
import { listAllPaymentsAdmin, listDemandesAdmin, listFacturesAdmin, listMissionsAdmin, listUsers, type Facture, type Payment } from './backend'

export type Granularite = 'jour' | 'semaine' | 'mois'
export type Periode = { debut: string; fin: string } // AAAA-MM-JJ inclus

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d) }
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const jours = (p: Periode) => Math.round((parse(p.fin).getTime() - parse(p.debut).getTime()) / 86_400_000) + 1

export function presetPeriode(nbJours: number): Periode {
  const fin = new Date()
  return { debut: iso(addDays(fin, -(nbJours - 1))), fin: iso(fin) }
}
// Même durée, juste avant
export function periodePrecedente(p: Periode): Periode {
  const n = jours(p)
  const fin = addDays(parse(p.debut), -1)
  return { debut: iso(addDays(fin, -(n - 1))), fin: iso(fin) }
}
export const granulariteAuto = (p: Periode): Granularite => (jours(p) <= 31 ? 'jour' : jours(p) <= 120 ? 'semaine' : 'mois')

// Début de la période d'agrégation contenant la date (lundi pour la semaine, 1er pour le mois)
function bucket(d: Date, g: Granularite) {
  if (g === 'mois') return new Date(d.getFullYear(), d.getMonth(), 1)
  if (g === 'semaine') { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}
export function buckets(p: Periode, g: Granularite): string[] {
  const out: string[] = []
  let cur = bucket(parse(p.debut), g)
  const end = parse(p.fin)
  while (cur <= end) {
    out.push(iso(cur))
    cur = g === 'mois' ? new Date(cur.getFullYear(), cur.getMonth() + 1, 1) : addDays(cur, g === 'semaine' ? 7 : 1)
  }
  return out
}
export function bucketLabel(key: string, g: Granularite, court = false) {
  const d = parse(key)
  if (g === 'mois') return d.toLocaleDateString('fr-FR', { month: court ? 'short' : 'long', year: court ? '2-digit' : 'numeric' }).replace('.', '')
  if (g === 'semaine') return `${court ? '' : 'Sem. du '}${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '')}`
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '')
}

const inPeriode = (dateIso: string | null | undefined, p: Periode) => {
  if (!dateIso) return false
  const d = iso(new Date(dateIso))
  return d >= p.debut && d <= p.fin
}
// Somme (ou compte) par période d'agrégation
function serie<T>(items: T[], date: (x: T) => string | null | undefined, valeur: (x: T) => number, p: Periode, g: Granularite) {
  const keys = buckets(p, g)
  const acc = new Map(keys.map((k) => [k, 0]))
  for (const x of items) {
    const dt = date(x)
    if (!inPeriode(dt, p)) continue
    const k = iso(bucket(new Date(dt!), g))
    if (acc.has(k)) acc.set(k, acc.get(k)! + valeur(x))
  }
  return keys.map((k) => acc.get(k) ?? 0)
}

/* ---------- Visites (API d'audience) ---------- */

export type StatsVisites = {
  total_visites: number
  visiteurs_uniques: number
  sessions: number
  series: { periode: string; visites: number; visiteurs: number }[]
  pages: { chemin: string; visites: number }[]
  appareils: { mobile: number; tablette: number; ordinateur: number }
  referents: { domaine: string; visites: number }[]
}
// null = serveur sans mesure d'audience (branche feat/analytics-visites pas encore déployée)
export async function getVisites(p: Periode, g: Granularite): Promise<StatsVisites | null> {
  try {
    return await api<StatsVisites>('/statistics/visites', { auth: true, query: { debut: p.debut, fin: p.fin, granularite: g } })
  } catch (e) {
    if (e instanceof ApiError && [404, 405].includes(e.status)) return null
    throw e
  }
}

/* ---------- Données métier ---------- */

type Brut = {
  familles: { created_at: string }[]
  enseignants: { created_at: string }[]
  demandes: { date_soumission: string }[]
  missions: { date_debut: string }[]
  factures: Facture[]
  paiements: Payment[]
}
let brutCache: { at: number; p: Promise<Brut> } | null = null
// Les listes ne dépendent pas de la période : chargées une fois (cache 60 s), filtrées ensuite
export function loadBrut(force = false): Promise<Brut> {
  if (!force && brutCache && Date.now() - brutCache.at < 60_000) return brutCache.p
  const p = (async () => {
    const [familles, enseignants, demandes, missions, factures, paiements] = await Promise.all([
      listUsers({ user_type: 'famille' }),
      listUsers({ user_type: 'enseignant' }),
      listDemandesAdmin().catch(() => []),
      listMissionsAdmin().catch(() => []),
      listFacturesAdmin().catch(() => []),
      listAllPaymentsAdmin().catch(() => [] as Payment[]),
    ])
    return { familles, enseignants, demandes, missions, factures, paiements }
  })()
  p.catch(() => { brutCache = null })
  brutCache = { at: Date.now(), p }
  return p
}

const ENCAISSE = ['completed', 'rapproche_manuel']
const FACTURE = (f: Facture) => !['brouillon', 'annulee'].includes(f.statut) && f.type_facture !== 'avoir'

export type Metriques = {
  keys: string[]
  parents: number[]
  enseignants: number[]
  demandes: number[]
  missions: number[]
  facture: number[]
  encaisse: number[]
}
export function metriques(b: Brut, p: Periode, g: Granularite): Metriques {
  return {
    keys: buckets(p, g),
    parents: serie(b.familles, (u) => u.created_at, () => 1, p, g),
    enseignants: serie(b.enseignants, (u) => u.created_at, () => 1, p, g),
    demandes: serie(b.demandes, (d) => d.date_soumission, () => 1, p, g),
    missions: serie(b.missions, (m) => m.date_debut, () => 1, p, g),
    facture: serie(b.factures.filter(FACTURE), (f) => f.date_emission ?? f.periode_fin, (f) => f.montant_total_fcfa, p, g),
    encaisse: serie(b.paiements.filter((x) => ENCAISSE.includes(x.status)), (x) => x.date_paiement ?? x.created_at, (x) => x.montant, p, g),
  }
}
export const somme = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
// Variation en % (null si la période précédente est à 0)
export const variation = (actuel: number, precedent: number) => (precedent === 0 ? null : Math.round(((actuel - precedent) / precedent) * 100))
