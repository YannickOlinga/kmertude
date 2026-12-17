import { useCallback, useEffect, useRef, useState } from 'react'

// Charge une ressource au montage ; reload() relance l'appel (après une action par ex.)
export function useApi<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const loadRef = useRef(load)
  loadRef.current = load

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await loadRef.current())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement.')
    } finally {
      setLoading(false)
    }
  }, [])

  // Rafraîchissement silencieux (mise à jour en direct) : pas d'état « Chargement… », les données
  // affichées restent en place et une erreur passagère ne remplace pas l'écran
  const refresh = useCallback(async () => {
    try { setData(await loadRef.current()); setError('') } catch { /* on garde les dernières données */ }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload() }, deps)

  return { data, error, loading, reload, refresh, setData }
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.')
