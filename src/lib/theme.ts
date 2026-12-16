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

// Bascule animée : le nouveau thème se dévoile en cercle à partir du point cliqué (View Transitions).
// Repli sans animation si le navigateur ne la gère pas ou si l'utilisateur limite les animations.
type DocVT = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
export function setThemeAnime(t: Theme, x: number, y: number, rendu: (maj: () => void) => void = (maj) => maj()) {
  const doc = document as DocVT
  if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTheme(t); return }
  const rayon = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const vt = doc.startViewTransition(() => rendu(() => setTheme(t)))
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
      { duration: 550, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => { /* transition interrompue : le thème est déjà appliqué */ })
}
