// Géocodage d'un quartier camerounais → coordonnées approximatives (centre du quartier).
// Source : Nominatim (OpenStreetMap). Seuls « quartier, arrondissement, ville, Cameroun » sont envoyés :
// jamais de nom, de téléphone ni de point de repère. Résultats gardés dans le navigateur
// (un quartier ne bouge pas) et requêtes espacées d'1 s (règles d'usage de Nominatim).

export type Coord = { lat: number; lng: number }
export type Lieu = { ville: string; arrondissement?: string | null; quartier?: string | null }

// Centres-villes : repli immédiat quand le quartier est introuvable ou que le service ne répond pas
export const VILLES: Record<string, Coord> = {
  yaounde: { lat: 3.848, lng: 11.5021 },
  douala: { lat: 4.0511, lng: 9.7679 },
  bafoussam: { lat: 5.4781, lng: 10.4176 },
  garoua: { lat: 9.3017, lng: 13.3921 },
  bamenda: { lat: 5.9631, lng: 10.1591 },
  maroua: { lat: 10.5956, lng: 14.3247 },
  ngaoundere: { lat: 7.3277, lng: 13.5847 },
  bertoua: { lat: 4.5774, lng: 13.6846 },
  kribi: { lat: 2.9395, lng: 9.9101 },
  limbe: { lat: 4.0167, lng: 9.2 },
  buea: { lat: 4.1527, lng: 9.241 },
  ebolowa: { lat: 2.9, lng: 11.15 },
  kumba: { lat: 4.6363, lng: 9.4469 },
  dschang: { lat: 5.45, lng: 10.0667 },
  edea: { lat: 3.8, lng: 10.1333 },
}
export const CENTRE_DEFAUT = VILLES.yaounde!

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
const CLE = (q: string) => `km:geo:v1:${norm(q)}`

function lireCache(q: string): Coord | null | undefined {
  try {
    const v = localStorage.getItem(CLE(q))
    return v == null ? undefined : (JSON.parse(v) as Coord | null)
  } catch { return undefined }
}
function ecrireCache(q: string, c: Coord | null) {
  try { localStorage.setItem(CLE(q), JSON.stringify(c)) } catch { /* quota / navigation privée */ }
}

// File d'attente : une requête par seconde au maximum, quelle que soit la page qui demande
let file: Promise<unknown> = Promise.resolve()
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))
function enFile<T>(job: () => Promise<T>): Promise<T> {
  const suite = file.then(job, job)
  file = suite.then(() => attendre(1100), () => attendre(1100))
  return suite
}

const enVol = new Map<string, Promise<Coord | null>>()
async function chercher(q: string): Promise<Coord | null> {
  const cache = lireCache(q)
  if (cache !== undefined) return cache
  const deja = enVol.get(norm(q))
  if (deja) return deja
  const p = enFile(async () => {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=cm&accept-language=fr&q=${encodeURIComponent(q)}`
    const r = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!r.ok) throw new Error(`geocode ${r.status}`)
    const [hit] = (await r.json()) as { lat: string; lon: string }[]
    const c = hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
    ecrireCache(q, c)
    return c
  }).catch(() => null) // service indisponible : pas mis en cache, on réessaiera plus tard
  enVol.set(norm(q), p)
  try { return await p } finally { enVol.delete(norm(q)) }
}

// Du plus précis au plus large : quartier → arrondissement → ville. `precis` = trouvé au niveau du quartier.
export async function geocoder(l: Lieu): Promise<(Coord & { precis: boolean }) | null> {
  const ville = l.ville?.trim()
  if (!ville) return null
  const essais: [string, boolean][] = []
  if (l.quartier?.trim()) essais.push([[l.quartier, l.arrondissement, ville, 'Cameroun'].filter(Boolean).join(', '), true])
  if (l.arrondissement?.trim()) essais.push([[l.arrondissement, ville, 'Cameroun'].join(', '), false])
  for (const [q, precis] of essais) {
    const c = await chercher(q)
    if (c) return { ...c, precis }
  }
  const connue = VILLES[norm(ville).replace(/[^a-z]/g, '')]
  if (connue) return { ...connue, precis: false }
  const c = await chercher(`${ville}, Cameroun`)
  return c ? { ...c, precis: false } : null
}
