// Distance à vol d'oiseau entre un cours et la zone d'intervention la plus proche de l'enseignant.
// Calculée seulement si les deux quartiers sont localisés précisément : avec un simple centre-ville,
// le résultat serait trompeur (0 km pour deux quartiers opposés).
import { geocoder, type Coord, type Lieu } from './geocode'

export function kmEntre(a: Coord, b: Coord): number {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
export const kmTexte = (km: number) => (km < 1 ? 'moins de 1 km' : `${km.toLocaleString('fr-FR', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`)

export type Origine = { nom: string; lieu: Lieu }
export type OrigineSituee = Origine & Coord
export async function situerOrigines(origines: Origine[]): Promise<OrigineSituee[]> {
  const out: OrigineSituee[] = []
  for (const o of origines) {
    const c = await geocoder(o.lieu)
    if (c?.precis) out.push({ ...o, lat: c.lat, lng: c.lng })
  }
  return out
}
export function plusProche(c: Coord, origines: OrigineSituee[]): { origine: OrigineSituee; km: number } | null {
  return origines.map((origine) => ({ origine, km: kmEntre(c, origine) })).sort((a, b) => a.km - b.km)[0] ?? null
}
export const originesDeZones = (zones: { ville: string; commune_arrondissement: string | null; quartier: string | null; actif: boolean }[]): Origine[] =>
  zones.filter((z) => z.actif !== false && z.quartier).map((z) => ({ nom: z.quartier!, lieu: { ville: z.ville, arrondissement: z.commune_arrondissement, quartier: z.quartier } }))
