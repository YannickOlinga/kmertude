// Mesure d'audience anonyme : une « page vue » envoyée à chaque changement de route.
// Aucun cookie, aucune donnée personnelle : identifiants aléatoires (localStorage / sessionStorage),
// chemin sans paramètres, domaine référent. Respecte « Ne pas me suivre ».
import { API_BASE } from './api'
import { getConsent } from './consent'

const rid = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '')
function stored(storage: Storage, key: string) {
  try {
    let v = storage.getItem(key)
    if (!v) { v = rid(); storage.setItem(key, v) }
    return v
  } catch { return rid() }
}
const appareil = () => (window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1100 ? 'tablette' : 'ordinateur')
const dnt = () => navigator.doNotTrack === '1' || (window as Window & { doNotTrack?: string }).doNotTrack === '1'

// Serveur sans la mesure d'audience : on n'insiste pas de toute la session (même après rechargement)
const OFF_KEY = 'km:analytics-off'
let disabled = (() => { try { return sessionStorage.getItem(OFF_KEY) === '1' } catch { return false } })()
let dernier = ''
let premierePage = true

export function trackPage(pathname: string) {
  // Mesure seulement après accord explicite (bandeau de consentement)
  if (disabled || dnt() || getConsent() !== 'accepte' || pathname === dernier) return
  dernier = pathname
  // Le référent n'a de sens que pour la page d'arrivée sur le site
  const ref = premierePage && document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : null
  premierePage = false
  fetch(`${API_BASE}/analytics/visite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      chemin: pathname,
      visiteur_id: stored(localStorage, 'km:vid'),
      session_id: stored(sessionStorage, 'km:sid'),
      referent: ref,
      appareil: appareil(),
    }),
  }).then((r) => {
    // Serveur sans la mesure d'audience (pas encore déployée) : on n'insiste pas pour cette session
    if (r.status === 404 || r.status === 405) {
      disabled = true
      try { sessionStorage.setItem(OFF_KEY, '1') } catch { /* stockage indisponible */ }
    }
  }).catch(() => { /* hors ligne : tant pis pour cette page */ })
}
