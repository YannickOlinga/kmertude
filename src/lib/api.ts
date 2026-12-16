import { nettoyerCorps } from './securite'

// Client HTTP du backend FastAPI (repo plateforme-educative-backend).
// L'URL vient de VITE_API_URL (.env.development / .env.production), préfixe /api/v1 inclus.
const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')
export const API_BASE = BASE

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// FastAPI renvoie { detail: "..." } ou, pour une erreur de validation (422),
// { detail: [{ loc: [...], msg: "..." }] }
// Un email (casse ignorée) ou un téléphone (format ignoré) ne sert qu'à un seul compte
export const MSG_EMAIL_PRIS = 'Un compte existe déjà avec cet email. Connectez-vous ou utilisez un autre email.'
export const MSG_TEL_PRIS = 'Ce numéro de téléphone est déjà associé à un compte. Connectez-vous ou utilisez un autre numéro.'
export const MSG_USERNAME_PRIS = 'Ce nom d’utilisateur est déjà pris. Choisissez-en un autre.'

// Messages d'authentification renvoyés en anglais par le backend
const DETAIL_FR: Record<string, string> = {
  'Username already registered': MSG_USERNAME_PRIS,
  'Username already taken': MSG_USERNAME_PRIS,
  'Email already registered': MSG_EMAIL_PRIS,
  'Email already taken': MSG_EMAIL_PRIS,
  'Phone already registered': MSG_TEL_PRIS,
  'Incorrect username/email or password': 'Identifiant ou mot de passe incorrect.',
  'Inactive user': 'Ce compte est désactivé. Contactez l’équipe Kmertude.',
  'Could not validate credentials': 'Votre session a expiré. Reconnectez-vous.',
  'Invalid refresh token': 'Votre session a expiré. Reconnectez-vous.',
  'Registration as administrator is not allowed': 'L’inscription en tant qu’administrateur n’est pas autorisée.',
}

function readDetail(body: unknown): string {
  const detail = (body as { detail?: unknown })?.detail
  if (typeof detail === 'string') return DETAIL_FR[detail] ?? detail
  if (Array.isArray(detail)) {
    return detail
      .map((d: { loc?: (string | number)[]; msg?: string }) => {
        const field = d.loc?.filter((l) => l !== 'body').join('.')
        return field ? `${field} : ${d.msg}` : d.msg
      })
      .join(' · ')
  }
  return ''
}

// Fournisseur de jeton enregistré par lib/session (évite un import circulaire).
type AuthHooks = { getToken: () => string | undefined; refresh: () => Promise<string | undefined> }
let authHooks: AuthHooks | null = null
export const registerAuthHooks = (hooks: AuthHooks) => { authHooks = hooks }

type ApiInit = RequestInit & {
  token?: string
  // true : ajoute le jeton de la session courante et retente une fois après refresh sur 401
  auth?: boolean
  query?: Record<string, string | number | boolean | null | undefined>
}

const buildUrl = (path: string, query?: ApiInit['query']) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  const s = qs.toString()
  return `${BASE}${path}${s ? `?${s}` : ''}`
}

// Corps JSON : chaînes nettoyées (caractères piégés retirés) avant envoi, mots de passe intacts
function corpsSur(body: BodyInit | null | undefined): BodyInit | null | undefined {
  if (typeof body !== 'string') return body
  try { return JSON.stringify(nettoyerCorps(JSON.parse(body))) } catch { return body }
}

async function rawFetch(path: string, init: ApiInit, token: string | undefined): Promise<Response> {
  // token / auth sont propres à ce client : on ne les transmet pas à fetch
  const { headers, query, ...rest } = init
  rest.body = corpsSur(rest.body)
  delete (rest as ApiInit).token
  delete (rest as ApiInit).auth
  try {
    return await fetch(buildUrl(path, query), {
      ...rest,
      headers: {
        ...(rest.body instanceof FormData || rest.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    })
  } catch {
    throw new ApiError(0, 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.')
  }
}

async function send(path: string, init: ApiInit): Promise<Response> {
  const token = init.token ?? (init.auth ? authHooks?.getToken() : undefined)
  let res = await rawFetch(path, init, token)
  if (res.status === 401 && init.auth && !init.token && authHooks) {
    const fresh = await authHooks.refresh()
    if (fresh) res = await rawFetch(path, init, fresh)
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(res.status, readDetail(body) || `Erreur serveur (${res.status}).`)
  }
  return res
}

export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const res = await send(path, init)
  if (res.status === 204) return null as T
  return (await res.json().catch(() => null)) as T
}

// Téléchargement authentifié (ex. documents enseignants) : renvoie le fichier en Blob
export async function apiBlob(path: string, init: ApiInit = {}): Promise<Blob> {
  const res = await send(path, init)
  return res.blob()
}
