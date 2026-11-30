// Thème clair / sombre. Préférence mémorisée (localStorage « km:theme ») ; par défaut, celle du système.
// Appliqué sur <html data-theme="light|dark"> — aussi avant le premier rendu (script inline d'index.html).
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'km:theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function stored(): Theme | null {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null } catch { return null }
}
export const currentTheme = (): Theme => stored() ?? (media().matches ? 'dark' : 'light')

function apply() {
  document.documentElement.dataset.theme = currentTheme()
  listeners.forEach((l) => l())
}
export function setTheme(t: Theme) {
  try { localStorage.setItem(KEY, t) } catch { /* navigation privée */ }
  apply()
}
// Suit le système tant que l'utilisateur n'a rien choisi
media().addEventListener?.('change', () => { if (!stored()) apply() })

export function useTheme(): [Theme, (t: Theme) => void] {
  const t = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, currentTheme, () => 'light' as Theme)
  return [t, setTheme]
}
