// Session utilisateur : jetons JWT + utilisateur courant, persistés dans localStorage.
// POST /auth/login, POST /auth/refresh, GET /auth/me, POST /auth/logout
import { useSyncExternalStore } from 'react'
import { api, ApiError, registerAuthHooks } from './api'
import { normaliserIdentifiant, normaliserMotDePasse } from './motDePasse'

export type UserType = 'famille' | 'enseignant' | 'administrateur'

export type User = {
  id: number
  username: string
  // Facultatif pour les familles
  email: string | null
  phone: string | null
  first_name: string | null
  last_name: string | null
  user_type: UserType
  is_active: boolean
  is_verified: boolean
  created_at: string
  updated_at: string
  full_name: string
  // Photo (data URL) ou « avatar:<id> » ; null = couleur par défaut. Absent tant que l'API n'est pas à jour.
  avatar?: string | null
  // Double authentification par e-mail (absent tant que l'API n'est pas à jour)
  two_factor_email?: boolean
}

type Session = { accessToken: string; refreshToken: string; user: User }
type AuthResponse = {
  access_token: string
  refresh_token: string
  user: Pick<User, 'id' | 'username' | 'email' | 'user_type'> & Partial<User>
}

const STORAGE_KEY = 'kmertude:session'
const listeners = new Set<() => void>()

let current: Session | null = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
})()

function setSession(next: Session | null) {
  current = next
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // stockage indisponible : la session reste en mémoire
  }
  listeners.forEach((l) => l())
}

export const getSession = () => current

// Un seul refresh à la fois, même si plusieurs requêtes reçoivent un 401 en parallèle
let refreshing: Promise<string | undefined> | null = null
async function refresh(): Promise<string | undefined> {
  if (!current) return undefined
  refreshing ??= api<{ access_token: string; refresh_token: string }>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: current.refreshToken }),
  })
    .then((t) => {
      if (current) setSession({ ...current, accessToken: t.access_token, refreshToken: t.refresh_token })
      return t.access_token
    })
    .catch(() => {
      setSession(null)
      return undefined
    })
    .finally(() => { refreshing = null })
  return refreshing
}

registerAuthHooks({ getToken: () => current?.accessToken, refresh })
// Utilisé par la WebSocket des notifications quand le serveur refuse un jeton expiré (code 4401)
export const refreshAccessToken = refresh

// Après login/register : on récupère le profil complet via /auth/me
async function openSession(res: AuthResponse) {
  const me = await api<User>('/auth/me', { token: res.access_token })
  setSession({ accessToken: res.access_token, refreshToken: res.refresh_token, user: me })
  return me
}

// Double authentification : le mot de passe est correct, un code a été envoyé par e-mail.
// Levée par login() ; l'écran de connexion demande alors le code puis appelle loginDeuxFacteurs().
type DefiReponse = { two_factor_required: true; challenge_token: string; email_masque: string }
export class DeuxFacteursRequis extends Error {
  challenge: string
  email: string
  constructor(challenge: string, email: string) {
    super('Code de vérification requis.')
    this.challenge = challenge
    this.email = email
  }
}

export async function loginDeuxFacteurs(challenge: string, code: string) {
  const res = await api<AuthResponse>('/auth/login/2fa', { method: 'POST', body: JSON.stringify({ challenge_token: challenge, code }) })
  return openSession(res)
}

export const renvoyerCodeConnexion = (challenge: string) =>
  api('/auth/login/2fa/resend', { method: 'POST', body: JSON.stringify({ challenge_token: challenge }) })

export { normaliserIdentifiant }

// Connexion : identifiant et mot de passe envoyés sans espaces et en minuscules (comme à l'inscription).
// Repli unique sur la saisie brute, pour les comptes créés avant cette règle.
export async function login(usernameOrEmail: string, password: string) {
  const candidats: [string, string][] = [
    [normaliserIdentifiant(usernameOrEmail), normaliserMotDePasse(password)],
    [usernameOrEmail.trim(), password],
  ]
  const vus = new Set<string>()
  const essais = candidats.filter(([u, pw]) => {
    const k = `${u}\u0000${pw}`
    if (!u || pw.length < 4 || vus.has(k)) return false
    vus.add(k)
    return true
  })
  if (essais.length === 0) throw new ApiError(401, 'Identifiant ou mot de passe incorrect.')
  for (const [u, pw] of essais) {
    try {
      const res = await api<AuthResponse | DefiReponse>('/auth/login', { method: 'POST', body: JSON.stringify({ username_or_email: u, password: pw }) })
      if ('two_factor_required' in res && res.two_factor_required) throw new DeuxFacteursRequis(res.challenge_token, res.email_masque)
      return await openSession(res as AuthResponse)
    } catch (e) {
      // 401 : mauvais couple → essai suivant ; 422 : format refusé (mot de passe trop court…) → même message
      if (e instanceof ApiError && (e.status === 401 || e.status === 422)) continue
      throw e
    }
  }
  throw new ApiError(401, 'Identifiant ou mot de passe incorrect.')
}

// Inscription : même normalisation que la connexion
const normaliserCompte = <T extends { username: string; email?: string; password: string }>(d: T): T =>
  ({ ...d, username: normaliserIdentifiant(d.username), email: d.email ? normaliserIdentifiant(d.email) : undefined, password: normaliserMotDePasse(d.password) })

// Serveur pas encore à jour : il refuse (422) une famille sans email → message clair, affiché sous le champ
export const MSG_EMAIL_EXIGE = 'Le serveur demande encore une adresse email pour créer le compte. Ajoutez-en une pour continuer.'
export const emailExige = (e: unknown, email: string | undefined) =>
  (!email && e instanceof ApiError && e.status === 422 && /email/i.test(e.message) ? new ApiError(422, MSG_EMAIL_EXIGE) : e)

export type FamilleRegistration = {
  username: string
  // Facultatif pour une famille : absent de la requête s'il n'est pas renseigné
  email?: string
  password: string
  first_name: string
  last_name: string
  phone: string
  nombre_enfants: number
}

export async function registerFamille(data: FamilleRegistration) {
  const res = await api<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...normaliserCompte(data), user_type: 'famille' }),
  }).catch((e) => { throw emailExige(e, data.email) })
  return openSession(res)
}

// Inscription enseignant courte (écran 1B) : le dossier (zones, Mobile Money, documents) se complète ensuite
export type EnseignantRegistration = Omit<FamilleRegistration, 'nombre_enfants' | 'email'> & {
  email: string
  specialites: string
  niveau_etudes: string
  tarif_horaire: number
}
export async function registerEnseignant(data: EnseignantRegistration) {
  const res = await api<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ ...normaliserCompte(data), user_type: 'enseignant' }),
  })
  return openSession(res)
}

// Ouvre une session à partir d'une inscription déjà faite ailleurs (ex. dossier enseignant)
export const adoptSession = (res: AuthResponse) => openSession(res)

export async function refreshMe() {
  if (!current) return null
  const me = await api<User>('/auth/me', { auth: true })
  if (current) setSession({ ...current, user: me })
  return me
}

export function updateStoredUser(user: User) {
  if (current) setSession({ ...current, user })
}

export async function logout() {
  try {
    if (current) await api('/auth/logout', { method: 'POST', auth: true })
  } catch {
    // jeton expiré ou serveur injoignable : on déconnecte localement quand même
  }
  setSession(null)
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSession() {
  return useSyncExternalStore(subscribe, () => current)
}

export const HOME_BY_ROLE: Record<UserType, string> = {
  famille: '/client',
  enseignant: '/enseignant',
  administrateur: '/admin',
}

export const displayName = (u: User) => u.full_name?.trim() || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username
export const ROLE_LABEL: Record<UserType, string> = { famille: 'Parent / Apprenant', enseignant: 'Enseignant', administrateur: 'Administrateur' }
