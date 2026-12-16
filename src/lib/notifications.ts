// Notifications in-app en temps réel.
// Une seule WebSocket par onglet (singleton), partagée par tous les composants via subscribe().
// Repli automatique sur une interrogation toutes les 30 s si la WebSocket est indisponible
// (proxy qui bloque, backend pas encore à jour…).
import { api, API_BASE, ApiError } from './api'
import { getSession, refreshAccessToken } from './session'

// Événement DOM relayé aux autres écrans (ex. la messagerie se met à jour quand un message arrive)
export const NOTIF_EVENT = 'kmertude:notification'

export type AppNotification = {
  id: number
  type: string
  titre: string
  message: string | null
  lien: string | null
  lu: boolean
  created_at: string | null
}

const get = <T>(path: string, query?: Record<string, string | number | boolean | undefined>) => api<T>(path, { auth: true, query })
const post = <T>(path: string) => api<T>(path, { auth: true, method: 'POST' })

export const listNotifications = (limit = 20) => get<AppNotification[]>('/notifications', { limit })
export const countUnread = () => get<{ unread: number }>('/notifications/non-lues').then((r) => r.unread)
export const markRead = (id: number) => post<AppNotification>(`/notifications/${id}/lu`)
export const markAllRead = () => post<{ updated: number }>('/notifications/tout-lire')

/* ---------- Temps réel ---------- */

export type RealtimeEvent =
  | { kind: 'notification'; notification: AppNotification; unread: number }
  | { kind: 'unread'; unread: number }
  | { kind: 'status'; live: boolean }
  // Le serveur ne propose pas (encore) les notifications : 404 sur /notifications
  | { kind: 'unavailable' }

type Listener = (e: RealtimeEvent) => void
const listeners = new Set<Listener>()
const emit = (e: RealtimeEvent) => listeners.forEach((l) => l(e))

let ws: WebSocket | null = null
let pingTimer = 0
let retryTimer = 0
let pollTimer = 0
let attempts = 0
let stopped = true
let lastPolledIds = new Set<number>()
let probeTimer = 0
let stopGrace = 0
let unavailable = false
export const notificationsUnavailable = () => unavailable

const PROBE_RETRY_MS = 5 * 60_000
const isMissing = (e: unknown) => e instanceof ApiError && (e.status === 404 || e.status === 405)

// Vérification légère avant d'ouvrir la WebSocket : si le backend n'a pas la fonctionnalité,
// on ne tente rien (pas d'erreurs en boucle dans la console) et on revérifie toutes les 5 min.
// Absence mémorisée 5 min dans la session : un rechargement de page ne relance pas la requête (404 en console)
const ABSENT_KEY = 'km:notifs-absentes'
const absentRecemment = () => { try { return Date.now() - Number(sessionStorage.getItem(ABSENT_KEY) ?? 0) < PROBE_RETRY_MS } catch { return false } }
const noterAbsence = (absent: boolean) => { try { if (absent) sessionStorage.setItem(ABSENT_KEY, String(Date.now())); else sessionStorage.removeItem(ABSENT_KEY) } catch { /* stockage indisponible */ } }

async function probeThenConnect() {
  if (stopped || !getSession()) return
  if (absentRecemment()) {
    unavailable = true
    emit({ kind: 'unavailable' })
    window.clearTimeout(probeTimer)
    probeTimer = window.setTimeout(probeThenConnect, PROBE_RETRY_MS)
    return
  }
  try {
    const n = await countUnread()
    noterAbsence(false)
    unavailable = false
    emit({ kind: 'unread', unread: n })
    connect()
  } catch (e) {
    if (isMissing(e)) {
      noterAbsence(true)
      unavailable = true
      emit({ kind: 'unavailable' })
      window.clearTimeout(probeTimer)
      probeTimer = window.setTimeout(probeThenConnect, PROBE_RETRY_MS)
    } else {
      scheduleRetry()
    }
  }
}

const wsUrl = () => `${API_BASE.replace(/^http/, 'ws')}/notifications/ws`

function startPolling() {
  if (pollTimer) return
  // Sert aussi à détecter les nouvelles notifications quand la WebSocket est coupée
  const poll = async () => {
    if (document.visibilityState !== 'visible' || !getSession()) return
    try {
      const list = await listNotifications(10)
      const fresh = list.filter((n) => !n.lu && !lastPolledIds.has(n.id))
      if (lastPolledIds.size > 0) fresh.reverse().forEach((n) => emit({ kind: 'notification', notification: n, unread: -1 }))
      lastPolledIds = new Set(list.map((n) => n.id))
      emit({ kind: 'unread', unread: await countUnread() })
    } catch (e) {
      if (isMissing(e)) { stopPolling(); void probeThenConnect() }
    }
  }
  void poll()
  pollTimer = window.setInterval(poll, 30_000)
}
function stopPolling() { window.clearInterval(pollTimer); pollTimer = 0 }

function connect() {
  if (stopped || ws || !getSession() || typeof WebSocket === 'undefined') return
  let socket: WebSocket
  try { socket = new WebSocket(wsUrl()) } catch { scheduleRetry(); return }
  ws = socket
  socket.onopen = () => {
    socket.send(JSON.stringify({ type: 'auth', token: getSession()?.accessToken ?? '' }))
  }
  socket.onmessage = (ev) => {
    if (ev.data === 'pong') return
    let data: { type?: string; unread?: number; notification?: AppNotification }
    try { data = JSON.parse(String(ev.data)) } catch { return }
    if (data.type === 'ready') {
      attempts = 0
      stopPolling()
      emit({ kind: 'status', live: true })
      emit({ kind: 'unread', unread: data.unread ?? 0 })
      window.clearInterval(pingTimer)
      pingTimer = window.setInterval(() => { if (socket.readyState === WebSocket.OPEN) socket.send('ping') }, 25_000)
    } else if (data.type === 'notification' && data.notification) {
      emit({ kind: 'notification', notification: data.notification, unread: data.unread ?? -1 })
    } else if (data.type === 'unread') {
      emit({ kind: 'unread', unread: data.unread ?? 0 })
    }
  }
  socket.onclose = async (ev) => {
    window.clearInterval(pingTimer)
    if (ws === socket) ws = null
    emit({ kind: 'status', live: false })
    if (stopped) return
    // 4401 : jeton expiré → on le rafraîchit avant de se reconnecter
    if (ev.code === 4401) {
      const token = await refreshAccessToken().catch(() => undefined)
      if (!token) { stop(); return }
    }
    scheduleRetry()
  }
  socket.onerror = () => { /* onclose suit */ }
}

function scheduleRetry() {
  if (stopped) return
  attempts += 1
  // Après 3 échecs, on passe en interrogation périodique en attendant le retour de la WebSocket
  if (attempts >= 3) startPolling()
  const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempts, 5)) + Math.random() * 1000
  window.clearTimeout(retryTimer)
  retryTimer = window.setTimeout(probeThenConnect, delay)
}

function onVisible() {
  if (document.visibilityState === 'visible' && !ws && !stopped && !unavailable) { window.clearTimeout(retryTimer); void probeThenConnect() }
}

export function start() {
  window.clearTimeout(stopGrace)
  if (!stopped) return
  stopped = false
  attempts = 0
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', onVisible)
  void probeThenConnect()
}

export function stop() {
  stopped = true
  window.clearTimeout(retryTimer)
  window.clearTimeout(probeTimer)
  window.clearInterval(pingTimer)
  stopPolling()
  document.removeEventListener('visibilitychange', onVisible)
  window.removeEventListener('online', onVisible)
  const s = ws
  ws = null
  s?.close(1000)
}

// Abonnement : démarre la connexion au premier abonné, la ferme au dernier
export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  if (unavailable) listener({ kind: 'unavailable' })
  start()
  return () => {
    listeners.delete(listener)
    // Petit délai avant de fermer : un démontage/remontage immédiat (navigation, StrictMode)
    // réutilise la connexion au lieu de la couper en pleine ouverture
    if (listeners.size === 0) { window.clearTimeout(stopGrace); stopGrace = window.setTimeout(() => { if (listeners.size === 0) stop() }, 1500) }
  }
}
