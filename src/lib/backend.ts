// Appels typés vers les endpoints métier du backend (tous authentifiés sauf mention contraire).
// Les listes sont filtrées côté serveur selon l'utilisateur connecté (famille / enseignant).
import { api, apiBlob, ApiError } from './api'
import { emailExige, type User } from './session'
import { normaliserIdentifiant, normaliserMotDePasse } from './motDePasse'

const get = <T>(path: string, query?: Record<string, string | number | boolean | undefined>) =>
  api<T>(path, { auth: true, query })
const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, { auth: true, method, body: body === undefined ? undefined : JSON.stringify(body) })

// Le backend plafonne limit à 100 : on enchaîne les pages jusqu'à la dernière
async function getAll<T>(path: string, query: Record<string, string | number | boolean | undefined> = {}, max = 2000): Promise<T[]> {
  const out: T[] = []
  for (let skip = 0; skip < max; skip += 100) {
    const page = await get<T[]>(path, { ...query, skip, limit: 100 })
    out.push(...page)
    if (page.length < 100) break
  }
  return out
}

/* ---------- Formatage ---------- */

export const fcfa = (n: number | null | undefined) =>
  n == null ? '—' : `${new Intl.NumberFormat('fr-FR').format(n).replace(/[\u00a0\u202f]/g, ' ')} FCFA`
export const dateFr = (iso: string | null | undefined, withTime = false) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('fr-FR', withTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' })
}

/* ---------- Référentiels (public) ---------- */

export type Referentiels = {
  // communes_et_quartiers : { ville: { arrondissement: [quartiers] } }
  geographie: { regions: string[]; villes_principales: string[]; communes_et_quartiers: Record<string, Record<string, string[]>> }
  systeme_educatif: {
    cycles: Record<string, { nom: string; classes: string[] }>
    toutes_les_classes: string[]
    series_secondaire: string[]
    matieres_courantes: string[]
    rythmes_cours?: string[]
  }
  enums_techniques: { modalites_cours: string[]; operateurs_mobile_money: string[]; types_documents: string[] }
}
let refCache: Promise<Referentiels> | null = null
export const getReferentiels = () => {
  refCache ??= api<Referentiels>('/referentiels').catch((e) => { refCache = null; throw e })
  return refCache
}

/* ---------- Utilisateur / profils ---------- */

export type UserUpdate = Partial<Pick<User, 'username' | 'email' | 'phone' | 'first_name' | 'last_name' | 'is_active' | 'avatar'>>
export const updateUser = (id: number, data: UserUpdate) => send<User>('PUT', `/users/${id}`, data)
// Sécurité du compte : mot de passe et double authentification par e-mail
export const changerMotDePasse = (current_password: string, new_password: string) =>
  send<{ message: string }>('POST', '/auth/change-password', { current_password: normaliserMotDePasse(current_password), new_password: normaliserMotDePasse(new_password) })
export type Statut2FA = { enabled: boolean; email_masque: string; disponible: boolean }
export const statut2FA = () => get<Statut2FA>('/auth/2fa')
export const demarrer2FA = (password: string) => send<{ email_masque: string }>('POST', '/auth/2fa/email/start', { password: normaliserMotDePasse(password) })
export const activer2FA = (code: string) => send<Statut2FA>('POST', '/auth/2fa/email/enable', { code })
export const desactiver2FA = (password: string) => send<Statut2FA>('POST', '/auth/2fa/email/disable', { password: normaliserMotDePasse(password) })
// Notifications par e-mail et SMS : choix par catégorie
export type CanalNotif = 'email' | 'sms'
export type CategorieNotif = { cle: string; libelle: string; description: string; email: boolean; sms: boolean }
export type PreferencesNotif = {
  categories: CategorieNotif[]; email: string | null; telephone: string | null
  telephone_valide: boolean; email_disponible: boolean; sms_disponible: boolean
}
export const preferencesNotif = () => get<PreferencesNotif>('/notifications/preferences')
export const modifierPreferencesNotif = (preferences: Record<string, Partial<Record<CanalNotif, boolean>>>) =>
  send<PreferencesNotif>('PUT', '/notifications/preferences', { preferences })
export const testerNotif = (canal: CanalNotif) => send<null>('POST', '/notifications/preferences/test', { canal })
// Admin : liste des comptes (filtrable par type), inclut les comptes désactivés sauf active_only
export const listUsers = (query?: { user_type?: User['user_type']; active_only?: boolean }) =>
  getAll<User>('/users', { active_only: false, ...query })

export type Enseignant = {
  id: number
  user_id: number
  specialites: string | null
  niveau_etudes: string | null
  experience_annees: number
  tarif_horaire: number | null
  bio: string | null
  methodologie: string | null
  disponibilites: string | null
  statut_validation: 'en_attente' | 'valide' | 'refuse' | 'suspendu'
  motif_statut_validation: string | null
  note_sur_5: number
  nombre_avis: number
  user: User
}
export type EnseignantUpdate = Partial<Pick<Enseignant, 'specialites' | 'niveau_etudes' | 'experience_annees' | 'tarif_horaire' | 'bio' | 'methodologie' | 'disponibilites'>>
export const getEnseignant = (id: number) => get<Enseignant>(`/users/enseignants/${id}`)
export const updateEnseignant = (id: number, data: EnseignantUpdate) => send<Enseignant>('PUT', `/users/enseignants/${id}`, data)

/* ---------- Bénéficiaires (famille) ---------- */

export type Beneficiaire = {
  id: number
  famille_id: number
  user_id: number | null
  prenom: string
  nom: string
  nom_complet: string
  classe_niveau: string
  serie: string | null
  etablissement_scolaire: string | null
  date_naissance: string | null
  besoins_specifiques: string | null
  is_active: boolean
  // Photo (data URL) ou « avatar:<id> » ; null = couleur par défaut. Absent tant que l'API n'est pas à jour.
  avatar?: string | null
  // Vue admin
  notes_administratives?: string | null
  est_mineur?: boolean
  created_at?: string
}
export type BeneficiaireCreate = Pick<Beneficiaire, 'prenom' | 'nom' | 'classe_niveau'> &
  Partial<Pick<Beneficiaire, 'serie' | 'etablissement_scolaire' | 'date_naissance' | 'besoins_specifiques' | 'avatar'>>
export const listBeneficiaires = () => get<Beneficiaire[]>('/beneficiaires')
export const createBeneficiaire = (data: BeneficiaireCreate) => send<Beneficiaire>('POST', '/beneficiaires', data)
// Apprenant adulte : le compte famille est lui-même bénéficiaire
export const createAutoBeneficiaire = (data: Partial<BeneficiaireCreate> & { classe_niveau: string }) =>
  send<Beneficiaire>('POST', '/beneficiaires/auto', data)
export const updateBeneficiaire = (id: number, data: Partial<BeneficiaireCreate> & { notes_administratives?: string | null }) =>
  send<Beneficiaire>('PUT', `/beneficiaires/${id}`, data)
export const deleteBeneficiaire = (id: number) => send('DELETE', `/beneficiaires/${id}`)

/* ---------- Demandes de cours (famille) ---------- */

export type Modalite = 'presentiel' | 'en_ligne' | 'hybride'
export type DemandeStatut = 'soumise' | 'en_cours_traitement' | 'proposee' | 'affectee' | 'annulee' | 'cloturee'
export type DemandeCours = {
  id: number
  famille_id: number
  beneficiaire_id: number
  matiere: string
  niveau: string
  modalite: Modalite
  localisation_ville: string
  commune_arrondissement: string | null
  localisation_quartier: string
  localisation_point_repere: string | null
  heures_semaine_souhaitees: number
  tarif_horaire_client: number | null
  disponibilites: string | null
  objectifs: string | null
  rythme: string | null
  statut: DemandeStatut
  date_soumission: string
}
export type DemandeCreate = Pick<DemandeCours, 'beneficiaire_id' | 'matiere' | 'niveau' | 'modalite' | 'localisation_ville' | 'localisation_quartier' | 'heures_semaine_souhaitees'> &
  Partial<Pick<DemandeCours, 'commune_arrondissement' | 'localisation_point_repere' | 'disponibilites' | 'objectifs' | 'rythme'>>
export const listDemandes = (statut?: DemandeStatut) => get<DemandeCours[]>('/demandes-cours', { statut })
export const createDemande = (data: DemandeCreate) => send<DemandeCours>('POST', '/demandes-cours', { pays: 'Cameroun', ...data })
export const annulerDemande = (id: number) => send<DemandeCours>('POST', `/demandes-cours/${id}/annuler`)

export const DEMANDE_STATUT: Record<DemandeStatut, { label: string; tone?: 'ok' | 'warn' }> = {
  soumise: { label: 'Soumise' },
  en_cours_traitement: { label: 'En traitement', tone: 'warn' },
  proposee: { label: 'Enseignant proposé', tone: 'warn' },
  affectee: { label: 'Enseignant affecté', tone: 'ok' },
  annulee: { label: 'Annulée' },
  cloturee: { label: 'Clôturée' },
}
// Une demande reste modifiable par la famille tant que l'équipe ne l'a pas prise en charge (statut « En traitement »)
export const demandeModifiable = (d: Pick<DemandeCours, 'statut'>) => d.statut === 'soumise'
export const MODALITE_LABEL: Record<Modalite, string> = { presentiel: 'À domicile', en_ligne: 'En ligne', hybride: 'Hybride' }

/* ---------- Propositions de mission (enseignant) ---------- */

export type PropositionStatut = 'en_attente' | 'option_posee' | 'acceptee' | 'refusee' | 'expiree' | 'annulee_admin'
export type Proposition = {
  id: number
  demande_cours_id: number
  tarif_horaire_propose: number
  date_envoi: string
  date_expiration: string | null
  statut: PropositionStatut
  message_admin: string | null
  demande: {
    prenom_eleve: string
    classe_niveau: string
    serie: string | null
    matiere: string
    modalite: Modalite
    localisation_ville: string
    localisation_quartier: string
    heures_semaine_souhaitees: number
    disponibilites: string | null
    objectifs: string | null
    rythme: string | null
  }
}
export const listMesPropositions = () => get<Proposition[]>('/propositions-missions/me')
// 'mettre_en_option' est le parcours recommandé : l'admin confirme ensuite l'affectation officielle
export const repondreProposition = (id: number, action: 'mettre_en_option' | 'accepter' | 'refuser', motif_refus?: string) =>
  send<Proposition>('POST', `/propositions-missions/${id}/repondre`, { action, motif_refus: motif_refus || null })

export const PROPOSITION_STATUT: Record<PropositionStatut, { label: string; tone?: 'ok' | 'warn' }> = {
  en_attente: { label: 'En attente de réponse', tone: 'warn' },
  option_posee: { label: 'Option posée', tone: 'warn' },
  acceptee: { label: 'Acceptée', tone: 'ok' },
  refusee: { label: 'Refusée' },
  expiree: { label: 'Expirée' },
  annulee_admin: { label: 'Annulée' },
}

/* ---------- Missions & séances ---------- */

export type MissionStatus = 'draft' | 'active' | 'paused' | 'completed' | 'cancelled' | 'expired'
export type Mission = {
  id: number
  titre: string
  matiere: string
  niveau: string | null
  date_debut: string
  date_fin: string | null
  famille_id: number
  enseignant_id: number
  beneficiaire_id: number | null
  demande_cours_id: number | null
  tarif_horaire: number
  tarif_horaire_enseignant: number | null
  nombre_heures_prevues: number | null
  nombre_heures_realisees: number
  status: MissionStatus
  beneficiaire: { prenom: string; nom: string; classe_niveau: string } | null
}
export const listMissions = () => get<Mission[]>('/missions')

export const MISSION_STATUS: Record<MissionStatus, { label: string; tone?: 'ok' | 'warn' }> = {
  draft: { label: 'Brouillon' },
  active: { label: 'Active', tone: 'ok' },
  paused: { label: 'En pause', tone: 'warn' },
  completed: { label: 'Terminée' },
  cancelled: { label: 'Annulée' },
  expired: { label: 'Expirée' },
}

export type SeanceStatut = 'planifiee' | 'declaree' | 'contestee' | 'validee' | 'annulee' | 'absence_enseignant' | 'absence_eleve'
export type Course = {
  id: number
  mission_id: number
  famille_id: number
  enseignant_id: number
  beneficiaire_id?: number | null
  date_heure_debut: string
  date_heure_fin: string
  duree_minutes: number
  sujet: string | null
  compte_rendu: string | null
  heures_declarees: number | null
  date_expiration_validation: string | null
  motif_contestation: string | null
  date_contestation: string | null
  resolution_admin: string | null
  pourcentage_facturation: number | null
  montant_cours: number | null
  remuneration_enseignant: number | null
  status: SeanceStatut
  is_past: boolean
  // Détail de la fiche de séance
  mode_cours?: string | null
  lien_visio?: string | null
  objectifs_seance?: string | null
  progres_eleve?: string | null
  devoirs_donnes?: string | null
  date_declaration?: string | null
  date_validation?: string | null
  est_tardive?: boolean
  validation_automatique?: boolean
}
export const listCourses = (query?: { mission_id?: number; status?: SeanceStatut }) => get<Course[]>('/courses', query)
export type DeclarationSeance = {
  notions_abordees: string
  // Attention : durée réelle en MINUTES (15 à 480) malgré le nom du champ côté backend
  heures_declarees?: number | null
  attitude_concentration?: string | null
  is_absence_eleve?: boolean
  niveau_assimilation?: string | null
  points_blocage?: string | null
  exercices_recommandes?: string | null
  remarques_parents?: string | null
}
export const declarerSeance = (id: number, data: DeclarationSeance) => send<Course>('POST', `/courses/${id}/declarer`, data)
export type CourseCreate = { mission_id: number; date_heure_debut: string; date_heure_fin: string; duree_minutes: number; sujet?: string | null; mode_cours?: string }
export const createCourse = (data: CourseCreate) => send<Course>('POST', '/courses', data)
// Annulation d'un cours planifié : au plus tard 2 h avant le début.
// Le serveur doit vérifier la même contrainte ; ici elle évite un envoi inutile.
export const DELAI_ANNULATION_H = 2
export const coursSupprimable = (c: Pick<Course, 'status' | 'date_heure_debut'>) =>
  c.status === 'planifiee' && new Date(c.date_heure_debut).getTime() - Date.now() >= DELAI_ANNULATION_H * 3_600_000
export async function supprimerCours(c: Course) {
  if (!coursSupprimable(c)) throw new Error('Un cours ne peut plus être supprimé moins de 2 h avant son début.')
  try { await send('DELETE', `/courses/${c.id}`) } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 405)) throw new Error('La suppression d’un cours sera disponible après la prochaine mise à jour du serveur.')
    throw e
  }
}
export const confirmerSeance = (id: number) => send<Course>('POST', `/courses/${id}/confirmer`)
export const contesterSeance = (id: number, motif: string) => send<Course>('POST', `/courses/${id}/contester`, { motif })
// Arbitrage d'une séance contestée (admin)
export type DecisionArbitrage = 'valider_totalite' | 'valider_partiel' | 'annuler' | 'absence_enseignant'
export const arbitrerSeance = (id: number, data: { decision: DecisionArbitrage; resolution: string; pourcentage?: number | null }) =>
  send<Course>('POST', `/courses/${id}/arbitrer`, data)

export const SEANCE_STATUT: Record<SeanceStatut, { label: string; tone?: 'ok' | 'warn' }> = {
  planifiee: { label: 'Planifiée' },
  declaree: { label: 'À confirmer', tone: 'warn' },
  contestee: { label: 'Contestée', tone: 'warn' },
  validee: { label: 'Validée', tone: 'ok' },
  annulee: { label: 'Annulée' },
  absence_enseignant: { label: 'Absence enseignant' },
  absence_eleve: { label: 'Absence élève' },
}

/* ---------- Facturation & paiements (famille) ---------- */

export type FactureStatut = 'brouillon' | 'emise' | 'partiellement_payee' | 'payee' | 'en_retard' | 'annulee'
export type Facture = {
  id: number
  numero_facture: string
  famille_id: number
  periode_debut: string
  periode_fin: string
  date_emission: string | null
  date_echeance: string
  statut: FactureStatut
  type_facture: 'standard' | 'avoir' | 'rectification'
  montant_total_fcfa: number
  montant_regle_fcfa: number
  montant_solde_du_fcfa: number
  est_soldee: boolean
}
export const listFactures = () => get<Facture[]>('/factures')

export const FACTURE_STATUT: Record<FactureStatut, { label: string; tone?: 'ok' | 'warn' }> = {
  brouillon: { label: 'Brouillon' },
  emise: { label: 'À payer', tone: 'warn' },
  partiellement_payee: { label: 'Partiellement payée', tone: 'warn' },
  payee: { label: 'Payée', tone: 'ok' },
  en_retard: { label: 'En retard', tone: 'warn' },
  annulee: { label: 'Annulée' },
}

export type Encours = {
  famille_id: number
  plafond_encours: number
  delai_grace_jours: number
  depassement_plafond: boolean
  a_factures_en_retard_bloquantes: boolean
  encours_net: number
  credit_disponible: number
  total_facture_non_solde: number
  peut_creer_demande: boolean
  motif_blocage: string | null
}
export const getEncours = (familleId: number) => get<Encours>(`/factures/famille/${familleId}/encours`)

export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'rapproche_manuel' | 'annule'
export type Payment = {
  id: number
  reference_interne: string | null
  moyen_paiement: string | null
  montant: number
  status: PaymentStatus
  date_paiement: string | null
  created_at: string
}
export const listPayments = () => get<Payment[]>('/payments')
export const initierMomo = (data: { famille_id: number; montant: number; moyen_paiement: 'mtn_momo' | 'orange_money'; numero_telephone: string; facture_id?: number | null }) =>
  send<Payment>('POST', '/payments/initier-momo', data)

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone?: 'ok' | 'warn' }> = {
  pending: { label: 'En attente', tone: 'warn' },
  completed: { label: 'Payé', tone: 'ok' },
  failed: { label: 'Échoué' },
  refunded: { label: 'Remboursé' },
  rapproche_manuel: { label: 'Payé (rapproché)', tone: 'ok' },
  annule: { label: 'Annulé' },
}

/* ---------- Dossier enseignant ---------- */

export type DocumentType = 'cni' | 'diplome' | 'justificatif_etudes' | 'casier_judiciaire' | 'cv' | 'rib' | 'autre'
export type DocumentEnseignant = {
  id: number
  enseignant_id: number
  type_document: DocumentType
  nom_fichier_original: string
  mime_type: string
  taille_octets: number
  statut: 'en_attente' | 'valide' | 'refuse'
  date_soumission: string
  motif_rejet: string | null
}
export const listMesDocuments = () => get<DocumentEnseignant[]>('/documents-enseignants/me')
export const uploadDocument = (type: DocumentType, file: File) => {
  const form = new FormData()
  form.append('type_document', type)
  form.append('file', file)
  return api<DocumentEnseignant>('/documents-enseignants/upload', { method: 'POST', auth: true, body: form })
}
export const downloadDocument = (id: number) => apiBlob(`/documents-enseignants/${id}/download`, { auth: true })
export const deleteDocument = (id: number) => send('DELETE', `/documents-enseignants/${id}`)

export const DOCUMENT_LABEL: Record<DocumentType, string> = {
  cni: 'Carte nationale d’identité',
  diplome: 'Diplôme',
  justificatif_etudes: 'Justificatif d’études',
  casier_judiciaire: 'Casier judiciaire',
  cv: 'CV',
  rib: 'RIB',
  autre: 'Autre document',
}
// Pièces obligatoires pour la certification : une pièce d'identité ET un diplôme ou justificatif d'études.
// Un créneau est rempli par n'importe lequel de ses types ; le meilleur statut l'emporte (validé > en attente > refusé).
export type DocumentSlot = { key: string; label: string; hint: string; types: DocumentType[] }
export const DOCS_OBLIGATOIRES: DocumentSlot[] = [
  { key: 'identite', label: 'Pièce d’identité', hint: 'CNI ou passeport, recto-verso, lisible', types: ['cni'] },
  { key: 'cv', label: 'CV', hint: 'Parcours, diplômes et expériences d’enseignement', types: ['cv'] },
  { key: 'etudes', label: 'Diplôme ou justificatif d’études', hint: 'Dernier diplôme, carte ou certificat de scolarité', types: ['diplome', 'justificatif_etudes'] },
]
export const DOCS_FACULTATIFS: DocumentType[] = ['casier_judiciaire', 'rib', 'autre']
const RANG: Record<DocumentEnseignant['statut'], number> = { valide: 3, en_attente: 2, refuse: 1 }
export function slotDocument(slot: DocumentSlot, docs: DocumentEnseignant[]): DocumentEnseignant | null {
  return docs.filter((d) => slot.types.includes(d.type_document))
    .sort((a, b) => RANG[b.statut] - RANG[a.statut] || b.date_soumission.localeCompare(a.date_soumission))[0] ?? null
}
// Dossier complet = chaque pièce obligatoire envoyée (validée ou en vérification)
export const obligatoiresEnvoyes = (docs: DocumentEnseignant[]) =>
  DOCS_OBLIGATOIRES.filter((s) => { const d = slotDocument(s, docs); return d && d.statut !== 'refuse' }).length

// Pièces envoyées pour remplacer un document rejeté, encore à vérifier : id du nouveau document → document rejeté.
// « autre » est exclu : deux fichiers de ce type n'ont pas forcément de rapport.
export function documentsRemplaces(docs: DocumentEnseignant[]): Map<number, DocumentEnseignant> {
  const out = new Map<number, DocumentEnseignant>()
  for (const d of docs) {
    if (d.statut !== 'en_attente' || d.type_document === 'autre') continue
    const rejete = docs.filter((x) => x.statut === 'refuse' && x.type_document === d.type_document && x.date_soumission < d.date_soumission)
      .sort((a, b) => b.date_soumission.localeCompare(a.date_soumission))[0]
    if (rejete) out.set(d.id, rejete)
  }
  return out
}
// Document rejeté déjà remplacé par un envoi plus récent du même type : inutile de le remontrer à l'enseignant
export const dejaRemplace = (d: DocumentEnseignant, docs: DocumentEnseignant[]) =>
  d.statut === 'refuse' && d.type_document !== 'autre' && docs.some((x) => x.type_document === d.type_document && x.date_soumission > d.date_soumission)

export const DOCUMENT_STATUT = {
  en_attente: { label: 'En vérification', tone: 'warn' },
  valide: { label: 'Validé', tone: 'ok' },
  refuse: { label: 'Refusé' },
} as const

export type Coordonnees = {
  enseignant_id: number
  operateur: 'mtn_momo' | 'orange_money'
  numero_mobile_money: string
  nom_titulaire_compte: string
  est_verifie: boolean
}
export const getCoordonnees = () => get<Coordonnees>('/coordonnees-paiement/me')
export const saveCoordonnees = (data: Pick<Coordonnees, 'operateur' | 'numero_mobile_money' | 'nom_titulaire_compte'>) =>
  send<Coordonnees>('PUT', '/coordonnees-paiement/me', data)

export type Zone = { id: number; ville: string; commune_arrondissement: string | null; quartier: string | null; rayon_km: number | null; actif: boolean }
export type ZoneInput = Pick<Zone, 'ville' | 'commune_arrondissement' | 'quartier' | 'rayon_km'>
export const listZones = (enseignantId: number) => get<Zone[]>(`/zones-intervention/enseignants/${enseignantId}`)
export const addZone = (enseignantId: number, data: ZoneInput) => send<Zone>('POST', `/zones-intervention/enseignants/${enseignantId}`, data)
export const deleteZone = (id: number) => send('DELETE', `/zones-intervention/${id}`)

/* ---------- Rémunérations (enseignant) ---------- */

export type Bordereau = {
  id: number
  reference_bordereau: string
  periode_debut: string
  periode_fin: string
  montant_total_fcfa: number
  statut: 'brouillon' | 'valide' | 'en_cours_transfert' | 'paye' | 'rejete'
  mode_reglement: string
  numero_mobile_money: string | null
  date_paiement_effectif: string | null
  lignes: unknown[]
}
export const listBordereaux = () => get<Bordereau[]>('/remunerations/bordereaux')
export type SeanceEligible = {
  course_id: number
  date_heure_debut: string
  matiere: string
  eleve_nom: string
  facture_numero: string
  facture_taux_encaissement: number
  remuneration_enseignant_totale: number
  montant_deblocable_total: number
  montant_deja_inclus: number
  reste_a_verser: number
}
export const listSeancesEligibles = (enseignantId: number) => get<SeanceEligible[]>(`/remunerations/enseignant/${enseignantId}/seances-eligibles`)

export const BORDEREAU_STATUT = {
  brouillon: { label: 'En préparation' },
  valide: { label: 'Validé', tone: 'warn' },
  en_cours_transfert: { label: 'Virement en cours', tone: 'warn' },
  paye: { label: 'Payé', tone: 'ok' },
  rejete: { label: 'Rejeté' },
} as const

/* ---------- Identifiants de profil ---------- */
// /auth/me ne renvoie pas l'id du profil enseignant/famille : on le retrouve via d'autres ressources.

let enseignantIdCache: { userId: number; id: number } | null = null
export async function resolveEnseignantId(user: User): Promise<number | null> {
  if (enseignantIdCache?.userId === user.id) return enseignantIdCache.id
  let id: number | null = null
  try {
    id = (await getCoordonnees()).enseignant_id
  } catch {
    try {
      id = (await listMesDocuments())[0]?.enseignant_id ?? null
    } catch { /* ignore */ }
    if (id == null) {
      try {
        const all = await api<Enseignant[]>('/users/enseignants', { query: { limit: 100 } })
        id = all.find((e) => e.user_id === user.id)?.id ?? null
      } catch { /* ignore */ }
    }
  }
  if (id != null) enseignantIdCache = { userId: user.id, id }
  return id
}

export async function resolveFamilleId(): Promise<number | null> {
  const sources: (() => Promise<{ famille_id: number }[]>)[] = [listBeneficiaires, listDemandes, listFactures]
  for (const load of sources) {
    try {
      const first = (await load())[0]
      if (first) return first.famille_id
    } catch { /* ignore */ }
  }
  return null
}

/* ---------- Administration ---------- */

export type Supervision = {
  demandes_en_attente: number
  enseignants_en_attente_validation: number
  missions_actives: number
  chiffre_affaires_facture_fcfa: number
  encaissements_recus_fcfa: number
  encours_clients_total_fcfa: number
  bordereaux_enseignants_payes_fcfa: number
  bordereaux_enseignants_en_attente_fcfa: number
}
export const getSupervision = () => get<Supervision>('/statistics/supervision')

export type DemandeAdmin = DemandeCours & { notes_administratives: string | null }
// Famille : tant que la demande n'est pas prise en charge ; admin : tarif, notes, statut
export const updateDemande = (id: number, data: Partial<Pick<DemandeAdmin, 'tarif_horaire_client' | 'notes_administratives' | 'statut' | 'matiere' | 'niveau' | 'modalite'
  | 'localisation_ville' | 'localisation_quartier' | 'localisation_point_repere' | 'heures_semaine_souhaitees' | 'disponibilites' | 'objectifs' | 'rythme'>>) =>
  send<DemandeAdmin>('PUT', `/demandes-cours/${id}`, data)
export const getBeneficiaire = (id: number) => get<Beneficiaire>(`/beneficiaires/${id}`)
// Lecture d'une demande : sert aussi à l'enseignant affecté (adresse et point de repère démasqués)
export const getDemande = (id: number) => get<DemandeAdmin>(`/demandes-cours/${id}`)

export type Famille = { id: number; user_id: number; nombre_enfants: number; user: User }
export const getFamille = (id: number) => get<Famille>(`/users/familles/${id}`)
// Back-office : GET /users/familles (admin) — profil + compte + indicateurs agrégés côté serveur
export type FamilleListItem = Famille & {
  created_at: string
  nombre_beneficiaires: number
  demandes_en_cours: number
  missions_actives: number
  montant_du_fcfa: number
  a_factures_en_retard: boolean
}
export const listFamilles = (query?: { q?: string; active_only?: boolean; impayes_only?: boolean }) =>
  getAll<FamilleListItem>('/users/familles', query)

export const listEnseignants = (query?: { verified_only?: boolean; specialite?: string }) =>
  getAll<Enseignant>('/users/enseignants', query)
export const listBeneficiairesAdmin = () => getAll<Beneficiaire>('/beneficiaires')
export const listDemandesAdmin = () => getAll<DemandeAdmin>('/demandes-cours')
export const listMissionsAdmin = (query?: { famille_id?: number; enseignant_id?: number }) => getAll<Mission>('/missions', query)
export const validerEnseignant = (id: number, statut_validation: Enseignant['statut_validation'], motif?: string) =>
  send<Enseignant>('PUT', `/users/enseignants/${id}/validation`, { statut_validation, motif: motif || null })
export const listDocumentsEnseignant = (id: number) => get<DocumentEnseignant[]>(`/documents-enseignants/enseignants/${id}`)
export const setDocumentStatut = (id: number, statut: 'valide' | 'refuse', motif_rejet?: string) =>
  send<DocumentEnseignant>('PUT', `/documents-enseignants/${id}/statut`, { statut, motif_rejet: motif_rejet || null })
export const getCoordonneesEnseignant = (id: number) => get<Coordonnees>(`/coordonnees-paiement/enseignants/${id}`)

export type PropositionAdmin = {
  id: number
  demande_cours_id: number
  enseignant_id: number
  tarif_horaire_propose: number
  date_expiration: string | null
  statut: PropositionStatut
  motif_refus: string | null
}
export const createProposition = (data: { demande_cours_id: number; enseignant_id: number; tarif_horaire_propose: number; duree_validite_heures?: number; message_admin?: string | null }) =>
  send<PropositionAdmin>('POST', '/propositions-missions', data)
export const getProposition = (id: number) => get<PropositionAdmin>(`/propositions-missions/${id}`)
export const confirmerAffectation = (id: number, notes_admin?: string) =>
  send<PropositionAdmin>('POST', `/propositions-missions/${id}/confirmer-affectation`, { notes_admin: notes_admin || null })
// Refus par l'admin de l'accord donné par l'enseignant (motif transmis à l'enseignant)
export const refuserAffectation = (id: number, motif: string) =>
  send<PropositionAdmin>('POST', `/propositions-missions/${id}/refuser-affectation`, { motif })

export const listFacturesAdmin = (query?: { famille_id?: number; statut?: FactureStatut }) => getAll<Facture>('/factures', query)
export const rapprochementManuel = (data: {
  famille_id: number
  montant: number
  moyen_paiement: 'mtn_momo' | 'orange_money'
  reference_sms_recu: string
  note_rapprochement: string
  numero_telephone_payeur?: string | null
}) => send<Payment & { allocations: { facture_id: number; montant_alloue: number; numero_facture: string | null }[] }>('POST', '/payments/rapprochement-manuel', data)

export const listBordereauxAdmin = (query?: { enseignant_id?: number; statut?: Bordereau['statut'] }) =>
  get<(Bordereau & { enseignant_id: number })[]>('/remunerations/bordereaux', query)
export const genererBordereau = (data: { enseignant_id: number; periode_debut: string; periode_fin: string }) =>
  send<Bordereau>('POST', '/remunerations/bordereaux/generer', data)
export const validerBordereau = (id: number) => send<Bordereau>('POST', `/remunerations/bordereaux/${id}/valider`)
export const confirmerVersement = (id: number, reference_transaction_transfert: string) =>
  send<Bordereau>('POST', `/remunerations/bordereaux/${id}/confirmer-versement`, { reference_transaction_transfert })

// Présentation commerciale de l'enseignant pour la famille (prénom, bio, note…)
export type PresentationEnseignant = { id: number; prenom: string; bio: string | null; specialites: string | null; experience_annees: number; note_sur_5: number; nombre_avis: number
  // Photo ou avatar illustré du compte ; absent tant que l'API ne l'expose pas
  avatar?: string | null }
export const getPresentationEnseignant = (id: number) => get<PresentationEnseignant>(`/users/enseignants/${id}/presentation-famille`)

// Heures restantes avant une échéance (ex. validation 72 h)
export const heuresRestantes = (iso: string | null | undefined) =>
  iso ? Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000)) : null

export const genererFacturesMensuelles = (data: { periode_debut: string; periode_fin: string; famille_id?: number | null; delai_echeance_jours?: number }) =>
  send<Facture[]>('POST', '/factures/generer-mensuelle', { delai_echeance_jours: 10, ...data })
export const emettreFacture = (id: number) => send<Facture>('POST', `/factures/${id}/emettre`)


/* ---------- Gestion d'une famille par l'admin (fiche client) ---------- */

// Création pour le compte d'une famille : famille_id obligatoire côté admin
export const createBeneficiaireFor = (familleId: number, data: BeneficiaireCreate) =>
  send<Beneficiaire>('POST', '/beneficiaires', { ...data, famille_id: familleId })
export const createAutoBeneficiaireFor = (familleId: number, data: Partial<BeneficiaireCreate> & { classe_niveau: string }) =>
  send<Beneficiaire>('POST', '/beneficiaires/auto', { ...data, famille_id: familleId })
export const reactiverBeneficiaire = (id: number) => send<Beneficiaire>('PUT', `/beneficiaires/${id}`, { is_active: true })
export const createDemandeFor = (familleId: number, data: DemandeCreate & { tarif_horaire_client?: number | null }) =>
  send<DemandeCours>('POST', '/demandes-cours', { pays: 'Cameroun', ...data, famille_id: familleId })

export type FamilleReglages = { plafond_encours?: number; delai_grace_jours?: number; preferences?: string | null }
export const updateFamille = (id: number, data: FamilleReglages) =>
  send<Famille & { plafond_encours?: number; delai_grace_jours?: number; preferences: string | null }>('PUT', `/users/familles/${id}`, data)

export type MissionAdminUpdate = Partial<Pick<Mission, 'status' | 'nombre_heures_prevues' | 'tarif_horaire' | 'tarif_horaire_enseignant'>> & { notes?: string | null }
export const updateMission = (id: number, data: MissionAdminUpdate) => send<Mission>('PUT', `/missions/${id}`, data)

export const annulerFacture = (id: number, motif: string) => api<Facture>(`/factures/${id}/annuler`, { auth: true, method: 'POST', query: { motif } })
export const creerAvoir = (id: number, motif: string, montant_avoir_fcfa?: number | null) =>
  send<Facture>('POST', `/factures/${id}/avoir`, { motif, montant_avoir_fcfa: montant_avoir_fcfa ?? null })

export type PaymentAdmin = Payment & { famille_id: number | null; reference_sms_recu?: string | null; note_rapprochement?: string | null }
export const listPaymentsAdmin = (familleId: number) => getAll<PaymentAdmin>('/payments', { famille_id: familleId })

// Création d'un compte famille par l'admin : n'ouvre PAS de session (l'admin reste connecté)
export const createCompteFamille = (data: { username: string; email?: string; password: string; first_name: string; last_name: string; phone: string }) =>
  api<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify({ ...data, username: normaliserIdentifiant(data.username), email: data.email ? normaliserIdentifiant(data.email) : undefined, password: normaliserMotDePasse(data.password), user_type: 'famille', nombre_enfants: 0 }) }).catch((e) => { throw emailExige(e, data.email) })

/* ---------- Matching (suivi des propositions) ---------- */
// GET /propositions-missions (admin) — branche feat/propositions-liste-admin.
// Repli : null si le serveur ne propose pas encore cette route (405/404) → l'appelant utilise son cache local.
export async function listPropositionsAdmin(query: { demande_cours_id?: number; enseignant_id?: number; statut?: PropositionStatut }): Promise<PropositionAdmin[] | null> {
  try {
    return await getAll<PropositionAdmin>('/propositions-missions', query)
  } catch (e) {
    if (e instanceof ApiError && [404, 405].includes(e.status)) return null
    throw e
  }
}
// Enseignants certifiés et actifs. Filtré côté front : verified_only renvoyait une liste vide
// (anciens booléens) tant que fix/enseignants-verified-only n'est pas déployé.
export const listEnseignantsCertifies = async () =>
  (await listEnseignants()).filter((e) => e.statut_validation === 'valide' && e.user.is_active !== false)

// Tous les paiements (admin), paginés
export const listAllPaymentsAdmin = () => getAll<Payment>('/payments')

/* ---------- Suivi pédagogique (comptes rendus & bilans) ---------- */

export type CompteRendu = {
  id: number
  course_id: number | null
  mission_id: number
  enseignant_id: number
  titre: string
  contenu: string
  notions_abordees: string | null
  niveau_assimilation: string | null
  attitude_concentration: string | null
  points_blocage: string | null
  exercices_recommandes: string | null
  remarques_parents: string | null
  progres_eleve: string | null
  points_forts: string | null
  points_amelioration: string | null
  recommandations: string | null
  date_soumission: string | null
  created_at: string
  visible_famille: boolean
  status?: RapportStatut
  date_validation?: string | null
  commentaires_validation?: string | null
}
export type RapportStatut = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'revision_requested'
export const RAPPORT_STATUT: Record<RapportStatut, { label: string; tone?: 'ok' | 'wn' | 'er' }> = {
  draft: { label: 'Brouillon' },
  submitted: { label: 'À relire', tone: 'wn' },
  under_review: { label: 'En relecture', tone: 'wn' },
  approved: { label: 'Validé', tone: 'ok' },
  rejected: { label: 'Rejeté', tone: 'er' },
  revision_requested: { label: 'Correction demandée', tone: 'er' },
}
// Admin : relecture des rapports transmis par les enseignants
export const listRapportsAdmin = () => getAll<CompteRendu>('/reports')
export const validerRapport = (id: number, commentaires?: string) => send<CompteRendu>('POST', `/reports/${id}/validate`, { commentaires: commentaires || null })
export const rejeterRapport = (id: number, commentaires: string) => send<CompteRendu>('POST', `/reports/${id}/reject`, { commentaires })
export const setRapportVisible = (id: number, visible_famille: boolean) => send<CompteRendu>('PUT', `/reports/${id}`, { visible_famille })
// Cloisonné par le serveur : famille → ses missions, enseignant → les siens, admin → tout
export const listComptesRendus = (query: { mission_id?: number }) => getAll<CompteRendu>('/reports', query)

export type BilanPeriodique = {
  id: number
  mission_id: number
  beneficiaire_id: number
  numero_bilan: number
  periode_debut: string
  periode_fin: string
  nombre_seances_realisees: number
  heures_totales_realisees: number
  synthese_progression: string | null
  competences_acquises: string | null
  points_vigilance: string | null
  conseils_parents: string | null
  objectifs_prochain_cycle: string | null
  statut: string
  date_validation: string | null
  accuse_reception_famille: boolean
}
// Famille : uniquement les bilans validés / publiés (filtré par le serveur)
export const listBilans = (query: { beneficiaire_id?: number; mission_id?: number }) => getAll<BilanPeriodique>('/bilans-periodiques', query)

// Avis des familles sur les enseignants : note en étoiles (1 à 5, stockée ×100) et commentaire facultatif
export type Avis = {
  id: number; famille_id: number; enseignant_id: number; mission_id: number | null
  note_globale: number; note_sur_5: number; commentaire: string | null; created_at: string; est_visible: boolean
}
export const listAvis = (query: { enseignant_id?: number; famille_id?: number }) => get<Avis[]>('/reviews', { ...query, limit: 100 })
export const creerAvis = (data: { famille_id: number; enseignant_id: number; mission_id: number; note_globale: number; commentaire?: string | null }) =>
  send<Avis>('POST', '/reviews', data)
export const modifierAvis = (id: number, data: { note_globale: number; commentaire: string | null }) => send<Avis>('PUT', `/reviews/${id}`, data)
