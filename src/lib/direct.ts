// Mise à jour en direct d'un écran à partir de la base :
// - immédiatement quand une notification temps réel pertinente arrive (WebSocket partagée) ;
// - au retour sur l'onglet ;
// - et toutes les `intervalle` ms tant que l'onglet est visible (changements sans notification :
//   proposition expirée, mission terminée…).
import { useEffect, useRef, useState } from 'react'
import { subscribe, type AppNotification } from './notifications'

type Options = {
  // Types de notification qui déclenchent une mise à jour (préfixes acceptés, ex. 'proposition')
  types?: string[]
  intervalle?: number
  actif?: boolean
}

const correspond = (n: AppNotification, types?: string[]) => !types || types.some((t) => n.type === t || n.type.startsWith(t))

export function useDirect(refresh: () => Promise<unknown>, { types, intervalle = 60_000, actif = true }: Options = {}) {
  const [majA, setMajA] = useState<Date | null>(null)
  const ref = useRef(refresh)
  useEffect(() => { ref.current = refresh })
  const typesCle = types?.join('|')

  useEffect(() => {
    if (!actif) return
    let dernier = Date.now()
    let attente = 0
    const lancer = () => {
      dernier = Date.now()
      void ref.current().then(() => setMajA(new Date()))
    }
    // Plusieurs notifications d'affilée (ex. confirmation + annulation des concurrentes) : une seule mise à jour
    const bientot = () => { window.clearTimeout(attente); attente = window.setTimeout(lancer, 400) }
    const filtre = typesCle?.split('|')
    const desabonner = subscribe((e) => { if (e.kind === 'notification' && correspond(e.notification, filtre)) bientot() })
    const auRetour = () => { if (document.visibilityState === 'visible' && Date.now() - dernier > 15_000) bientot() }
    const minuterie = window.setInterval(() => { if (document.visibilityState === 'visible') lancer() }, intervalle)
    document.addEventListener('visibilitychange', auRetour)
    window.addEventListener('focus', auRetour)
    return () => {
      desabonner()
      window.clearTimeout(attente)
      window.clearInterval(minuterie)
      document.removeEventListener('visibilitychange', auRetour)
      window.removeEventListener('focus', auRetour)
    }
  }, [actif, intervalle, typesCle])

  return majA
}

// Notifications qui modifient la carte d'un enseignant
export const TYPES_CARTE_ENSEIGNANT = ['proposition', 'affectation', 'mission']
