import { useCallback, useEffect, useState, type RefObject } from 'react'

// Carrousel mobile partagé (« Ils nous font confiance », avis) : la liste défile au doigt
// (scroll-snap en CSS) ; ce hook suit la carte centrée, permet d'y aller par les points
// et fait avancer seul tant que l'utilisateur n'a pas touché le carrousel.
export const CARROUSEL_MOBILE = '(max-width: 768px)'

// `ref` : l'élément qui défile (créé par le composant, posé sur la liste)
export function useCarrousel(ref: RefObject<HTMLElement | null>, total: number, delai = 3500) {
  const [actif, setActif] = useState(0)
  const [pause, setPause] = useState(false)

  const allerA = useCallback((i: number) => {
    const el = ref.current
    const carte = el?.children[i] as HTMLElement | undefined
    if (el && carte) el.scrollTo({ left: carte.offsetLeft - el.offsetLeft - (el.clientWidth - carte.clientWidth) / 2, behavior: 'smooth' })
  }, [ref])

  // Carte la plus proche du centre = point actif
  const onScroll = useCallback(() => {
    const el = ref.current
    if (!el) return
    const centre = el.scrollLeft + el.clientWidth / 2
    let meilleur = 0
    let ecart = Infinity
    Array.from(el.children).forEach((c, i) => {
      const carte = c as HTMLElement
      const d = Math.abs(carte.offsetLeft - el.offsetLeft + carte.clientWidth / 2 - centre)
      if (d < ecart) { ecart = d; meilleur = i }
    })
    setActif(meilleur)
  }, [ref])

  useEffect(() => {
    if (pause || total < 2 || !window.matchMedia(CARROUSEL_MOBILE).matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => {
      const r = ref.current?.getBoundingClientRect()
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return // hors écran : on n'avance pas
      allerA((actif + 1) % total)
    }, delai)
    return () => window.clearInterval(t)
  }, [actif, pause, total, delai, allerA, ref])

  const arreter = useCallback(() => setPause(true), [])
  return {
    actif,
    liste: { onScroll, onPointerDown: arreter, onFocus: arreter },
    choisir: (i: number) => { setPause(true); allerA(i) },
  }
}
