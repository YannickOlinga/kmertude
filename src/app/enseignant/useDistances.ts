import { useEffect, useMemo, useState } from 'react'
import { geocoder, type Lieu } from '../../lib/geocode'
import { originesDeZones, plusProche, situerOrigines, type Origine } from '../../lib/distance'
import { listZones } from '../../lib/backend'
import { useApi } from '../../lib/useApi'

const VIDE: Origine[] = []
// Zones d'intervention de l'enseignant, comme points de départ
export function useOrigines(enseignantId: number | undefined): Origine[] {
  const zones = useApi(() => (enseignantId ? listZones(enseignantId).catch(() => []) : Promise.resolve([])), [enseignantId])
  return useMemo(() => (zones.data?.length ? originesDeZones(zones.data) : VIDE), [zones.data])
}

// Distance (km) de chaque lieu à la zone la plus proche ; absent si l'un des deux n'est pas localisé précisément
export function useDistances(lieux: { cle: string; lieu: Lieu }[], origines: Origine[]): Map<string, { km: number; zone: string }> {
  const [distances, setDistances] = useState(() => new Map<string, { km: number; zone: string }>())
  const sig = JSON.stringify([lieux, origines])
  useEffect(() => {
    let vivant = true
    const [ls, os] = JSON.parse(sig) as [typeof lieux, Origine[]]
    if (ls.length === 0 || os.length === 0) return
    void (async () => {
      const departs = await situerOrigines(os)
      const out = new Map<string, { km: number; zone: string }>()
      for (const l of ls) {
        const c = await geocoder(l.lieu)
        if (!vivant) return
        const p = c?.precis ? plusProche(c, departs) : null
        if (p) { out.set(l.cle, { km: p.km, zone: p.origine.nom }); setDistances(new Map(out)) }
      }
    })()
    return () => { vivant = false }
  }, [sig])
  return distances
}
