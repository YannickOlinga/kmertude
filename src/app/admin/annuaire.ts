// Annuaire du back-office : familles, élèves et enseignants indexés par identifiant,
// pour relier les pages entre elles (liens « famille », « élève », « enseignant » partout).
// Gardé en mémoire 60 s : naviguer d'une fiche à l'autre ne recharge pas tout.
import { listBeneficiairesAdmin, listEnseignants, type Beneficiaire, type Enseignant, type Zone } from '../../lib/backend'
import type { User } from '../../lib/session'
import { useApi } from '../../lib/useApi'
import { loadClients } from './clientsData'

export type Annuaire = {
  familles: Map<number, User> // famille_id → compte du parent
  eleves: Map<number, Beneficiaire>
  enseignants: Map<number, Enseignant>
}

let cache: { at: number; p: Promise<Annuaire> } | null = null
const TTL = 60_000

export function chargerAnnuaire(force = false): Promise<Annuaire> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache.p
  const p = Promise.all([
    loadClients().then((c) => c.rows).catch(() => []),
    listBeneficiairesAdmin().catch(() => [] as Beneficiaire[]),
    listEnseignants().catch(() => [] as Enseignant[]),
  ]).then(([clients, eleves, enseignants]) => ({
    familles: new Map(clients.filter((c) => c.familleId != null).map((c) => [c.familleId!, c.user])),
    eleves: new Map(eleves.map((b) => [b.id, b])),
    enseignants: new Map(enseignants.map((e) => [e.id, e])),
  }))
  cache = { at: Date.now(), p }
  p.catch(() => { cache = null })
  return p
}
// À appeler après une modification (élève ajouté, enseignant validé…)
export const invaliderAnnuaire = () => { cache = null }

export function useAnnuaire() {
  return useApi(() => chargerAnnuaire(), [])
}

export const lienClient = (u: User) => `/admin/clients/${u.id}`
export const lienEleve = (id: number) => `/admin/beneficiaires/${id}`
export const lienEnseignant = (id: number) => `/admin/enseignants/${id}`

// Zones d'intervention actives, en texte court
export const zonesTxt = (zs: Zone[]) => zs.filter((z) => z.actif !== false).map((z) => z.quartier || z.commune_arrondissement || z.ville).join(', ')
