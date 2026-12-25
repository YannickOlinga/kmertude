// Chargement des clients (familles) pour le back-office — partagé par la liste et la fiche client
import {
  getFamille, listBeneficiairesAdmin, listDemandesAdmin, listFacturesAdmin, listFamilles, listMissionsAdmin, listUsers,
  type Beneficiaire, type DemandeAdmin, type Facture, type Mission,
} from '../../lib/backend'
import { ApiError } from '../../lib/api'
import { clientEnAttente } from '../../lib/aTraiter'
import type { User } from '../../lib/session'

// Une ligne de la liste : compte + indicateurs (calculés par le serveur via GET /users/familles)
export type ClientRow = {
  user: User
  familleId: number | null
  nbBenefs: number
  demandesEnCours: number
  missionsActives: number
  du: number
  enRetard: boolean
}
export const enAttente = (c: ClientRow) => clientEnAttente({ demandes: c.demandesEnCours, missions: c.missionsActives, eleves: c.nbBenefs, actif: c.user.is_active })
export const EN_COURS = ['soumise', 'en_cours_traitement', 'proposee']
export const facturesDues = (fs: Facture[]) => fs.filter((f) => f.statut !== 'brouillon' && f.statut !== 'annulee')

// Source principale : GET /users/familles (un seul appel, agrégats SQL).
export async function loadClients(): Promise<{ rows: ClientRow[]; legacy: boolean }> {
  try {
    const familles = await listFamilles()
    return {
      legacy: false,
      rows: familles.map((f) => ({
        user: f.user,
        familleId: f.id,
        nbBenefs: f.nombre_beneficiaires,
        demandesEnCours: f.demandes_en_cours,
        missionsActives: f.missions_actives,
        du: f.montant_du_fcfa,
        enRetard: f.a_factures_en_retard,
      })),
    }
  } catch (e) {
    // Endpoint pas encore déployé sur ce backend : on reconstruit la liste comme avant
    if (e instanceof ApiError && (e.status === 404 || e.status === 405)) return { legacy: true, rows: await loadClientsLegacy() }
    throw e
  }
}

// Secours (backend sans /users/familles) : croisement comptes + bénéficiaires + demandes + missions + factures
async function loadClientsLegacy(): Promise<ClientRow[]> {
  const [users, benefs, demandes, missions, factures] = await Promise.all([
    listUsers({ user_type: 'famille' }),
    listBeneficiairesAdmin().catch(() => [] as Beneficiaire[]),
    listDemandesAdmin().catch(() => [] as DemandeAdmin[]),
    listMissionsAdmin().catch(() => [] as Mission[]),
    listFacturesAdmin().catch(() => [] as Facture[]),
  ])
  const ids = [...new Set([...benefs, ...demandes, ...missions, ...factures].map((x) => x.famille_id))]
  const familles = await Promise.all(ids.map((id) => getFamille(id).catch(() => null)))
  const byUser = new Map(familles.filter(Boolean).map((f) => [f!.user_id, f!.id]))
  return users.map((user) => {
    const fid = byUser.get(user.id) ?? null
    const own = <T extends { famille_id: number }>(l: T[]) => (fid == null ? [] : l.filter((x) => x.famille_id === fid))
    const fs = facturesDues(own(factures))
    return {
      user,
      familleId: fid,
      nbBenefs: own(benefs).filter((b) => b.is_active).length,
      demandesEnCours: own(demandes).filter((d) => EN_COURS.includes(d.statut)).length,
      missionsActives: own(missions).filter((m) => m.status === 'active').length,
      du: fs.reduce((s, f) => s + (f.est_soldee ? 0 : f.montant_solde_du_fcfa), 0),
      enRetard: fs.some((f) => f.statut === 'en_retard'),
    }
  }).sort((a, b) => b.user.created_at.localeCompare(a.user.created_at))
}

