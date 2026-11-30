// Données du matching (enseignants certifiés, zones, charge) — partagées par l'écran Demandes
// et le matching depuis la fiche d'un enseignant. Mises en cache 2 minutes.
import { listEnseignantsCertifies, listMissionsAdmin, listZones, type Enseignant, type Zone } from './backend'

export type MatchingContext = { certifies: Enseignant[]; zones: Map<number, Zone[]>; charge: Map<number, number> }

let cache: { at: number; p: Promise<MatchingContext> } | null = null

export function loadMatchingContext(force = false): Promise<MatchingContext> {
  if (!force && cache && Date.now() - cache.at < 120_000) return cache.p
  const p = (async () => {
    const [certifies, missions] = await Promise.all([listEnseignantsCertifies(), listMissionsAdmin().catch(() => [])])
    const zones = new Map<number, Zone[]>(await Promise.all(certifies.map(async (e) => [e.id, await listZones(e.id).catch(() => [])] as const)))
    const charge = new Map<number, number>()
    for (const m of missions) if (m.status === 'active') charge.set(m.enseignant_id, (charge.get(m.enseignant_id) ?? 0) + 1)
    return { certifies, zones, charge }
  })()
  p.catch(() => { cache = null })
  cache = { at: Date.now(), p }
  return p
}
