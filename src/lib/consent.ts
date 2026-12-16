// Consentement à la mesure d'audience (seul usage soumis à accord : le site n'a aucun cookie).
// Choix mémorisé dans localStorage « km:consent » ; tant que rien n'est choisi, rien n'est mesuré.
import { useSyncExternalStore } from 'react'

export type Consent = 'accepte' | 'refuse' | null
const KEY = 'km:consent'
export const CONSENT_OPEN = 'kmertude:consent-open'
const listeners = new Set<() => void>()

function lire(): Consent {
  try { const v = localStorage.getItem(KEY); return v === 'accepte' || v === 'refuse' ? v : null } catch { return null }
}
let courant: Consent = lire()
export const getConsent = () => courant

export function setConsent(c: Exclude<Consent, null>) {
  courant = c
  try {
    localStorage.setItem(KEY, c)
    // Refus : on efface l'identifiant de mesure déjà créé
    if (c === 'refuse') { localStorage.removeItem('km:vid'); sessionStorage.removeItem('km:sid') }
  } catch { /* navigation privée */ }
  listeners.forEach((l) => l())
}

// Rouvre le bandeau (lien « Gérer mes préférences »)
export const ouvrirConsentement = () => window.dispatchEvent(new Event(CONSENT_OPEN))

export function useConsent(): Consent {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, getConsent, () => null)
}
