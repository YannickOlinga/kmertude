// Admin : ce qui attend une décision (comptes, accords, documents remplacés…), recalculé en continu.
// Un seul calcul partagé par toutes les pages. Prévient aussi quand un compteur augmente, ce qui signale
// un nouveau compte ou un document remplacé même si le serveur n'envoie pas de notification.
import { useSyncExternalStore } from 'react'
import { documentsRemplaces, getSupervision, listCourses, listDocumentsEnseignant, listEnseignants, listFamilles, listPropositionsAdmin, type FamilleListItem } from './backend'
import { subscribe } from './notifications'
import { getSession } from './session'
import type { IconName } from '../app/icons'

export type CleATraiter = 'accords' | 'enseignants' | 'documents' | 'clients' | 'demandes' | 'litiges'
export type ATraiter = { cle: CleATraiter; label: string; nouveau: string; n: number; to: string; icon: IconName }

// Client en attente : aucune mission active, et une demande à traiter ou un compte encore sans élève
export const clientEnAttente = (c: { demandes: number; missions: number; eleves: number; actif: boolean }) =>
  c.actif && c.missions === 0 && (c.demandes > 0 || c.eleves === 0)
const attenteDe = (f: FamilleListItem) =>
  clientEnAttente({ demandes: f.demandes_en_cours, missions: f.missions_actives, eleves: f.nombre_beneficiaires, actif: f.user.is_active })

const DEFS: Omit<ATraiter, 'n'>[] = [
  { cle: 'accords', label: 'Accords d’enseignants à confirmer', nouveau: 'Un enseignant a donné son accord', to: '/admin#accords', icon: 'users' },
  { cle: 'enseignants', label: 'Dossiers enseignants à valider', nouveau: 'Nouveau compte enseignant à valider', to: '/admin#profs', icon: 'cap' },
  { cle: 'documents', label: 'Documents remplacés à vérifier', nouveau: 'Un document rejeté a été remplacé', to: '/admin#profs', icon: 'file' },
  { cle: 'clients', label: 'Clients en attente', nouveau: 'Nouveau client en attente', to: '/admin#clients', icon: 'home' },
  { cle: 'demandes', label: 'Demandes à traiter', nouveau: 'Nouvelle demande de cours', to: '/admin/demandes', icon: 'list' },
  { cle: 'litiges', label: 'Séances contestées', nouveau: 'Une séance est contestée', to: '/admin/litiges', icon: 'scale' },
]

type Compteurs = Partial<Record<CleATraiter, number>>
let compteurs: Compteurs = {}
let instantane: ATraiter[] = []
const abonnes = new Set<() => void>()
const alertes = new Set<(a: ATraiter) => void>()

// null = lecture impossible : on garde l'ancienne valeur au lieu d'annoncer une fausse nouveauté ensuite
const lire = <T,>(p: Promise<T>) => p.catch(() => null)
async function rapides(): Promise<Compteurs> {
  const [sup, accords, litiges] = await Promise.all([
    lire(getSupervision()), lire(listPropositionsAdmin({ statut: 'option_posee' })), lire(listCourses({ status: 'contestee' })),
  ])
  return { demandes: sup?.demandes_en_attente, enseignants: sup?.enseignants_en_attente_validation, accords: accords?.length, litiges: litiges?.length }
}
// Plus coûteux (un appel par dossier) : toutes les 3 minutes
async function detailles(): Promise<Compteurs> {
  const [ens, familles] = await Promise.all([lire(listEnseignants()), lire(listFamilles())])
  const enCours = ens?.filter((e) => e.statut_validation === 'en_attente' || e.statut_validation === 'refuse')
  const docs = enCours && await Promise.all(enCours.map((e) => lire(listDocumentsEnseignant(e.id))))
  return {
    clients: familles?.filter(attenteDe).length,
    documents: docs && docs.every(Boolean) ? docs.reduce((n, d) => n + documentsRemplaces(d!).size, 0) : undefined,
  }
}

function fusionner(maj: Compteurs) {
  const avant = compteurs
  compteurs = { ...avant }
  for (const d of DEFS) {
    const n = maj[d.cle]
    if (n == null) continue
    compteurs[d.cle] = n
    const ancien = avant[d.cle]
    if (ancien != null && n > ancien) alertes.forEach((f) => f({ ...d, n: n - ancien }))
  }
  instantane = DEFS.map((d) => ({ ...d, n: compteurs[d.cle] ?? 0 })).filter((x) => x.n > 0)
  abonnes.forEach((f) => f())
}

const RAPIDE = 60_000
const LENT = 180_000
let dernierRapide = 0
let dernierLent = 0
let compte: number | undefined
export async function actualiserATraiter(force = false) {
  const user = getSession()?.user
  if (user?.user_type !== 'administrateur') return
  if (compte !== user.id) { compte = user.id; compteurs = {}; dernierRapide = 0; dernierLent = 0 }
  const t = Date.now()
  const lent = force || t - dernierLent >= LENT
  if (!force && !lent && t - dernierRapide < RAPIDE) return
  dernierRapide = t
  if (lent) dernierLent = t
  const parts = await Promise.all([rapides(), lent ? detailles() : Promise.resolve({})])
  if (getSession()?.user.id === user.id) fusionner({ ...parts[0], ...parts[1] })
}

let arret: (() => void) | null = null
function demarrer() {
  if (arret) return
  const visible = () => { if (document.visibilityState === 'visible') void actualiserATraiter() }
  const minuterie = window.setInterval(visible, 15_000)
  document.addEventListener('visibilitychange', visible)
  const desabonner = subscribe((e) => { if (e.kind === 'notification') void actualiserATraiter(true) })
  void actualiserATraiter()
  arret = () => { window.clearInterval(minuterie); document.removeEventListener('visibilitychange', visible); desabonner(); arret = null }
}
const abonner = (f: () => void) => {
  abonnes.add(f)
  demarrer()
  return () => { abonnes.delete(f); if (abonnes.size === 0) arret?.() }
}
const RIEN: ATraiter[] = []
const aucun = () => () => {}
export const useATraiter = (admin: boolean) => useSyncExternalStore(admin ? abonner : aucun, () => (admin ? instantane : RIEN))
export const surNouveauATraiter = (f: (a: ATraiter) => void) => { alertes.add(f); return () => { alertes.delete(f) } }
