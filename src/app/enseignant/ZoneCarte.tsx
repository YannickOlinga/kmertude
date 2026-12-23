import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CENTRE_DEFAUT, geocoder, type Coord, type Lieu } from '../../lib/geocode'
import type { Zone } from '../../lib/backend'
import './ens-carte.css'
import './zone-carte.css'

const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const COULEUR_ZONE = '#0b3d2e'
const COULEUR_APERCU = '#f7b500'
// Déplacements et zooms animés : courts, sans à-coup
const ZOOM_DOUX = { animate: true, duration: 0.6, easeLinearity: 0.2 }

const lieuZone = (z: Zone): Lieu => ({ ville: z.ville, arrondissement: z.commune_arrondissement, quartier: z.quartier })
const cleLieu = (l: Lieu | null) => (l ? [l.ville, l.arrondissement ?? '', l.quartier ?? ''].map((x) => x.trim().toLowerCase()).join('|') : '')

// Carte des zones d'intervention : zones enregistrées (violet) + aperçu de la zone en cours d'ajout (jaune),
// dont le cercle suit le curseur du rayon en direct.
export default function ZoneCarte({ zones, apercu, rayonKm, focus }: {
  zones: Zone[]
  apercu: Lieu | null
  rayonKm: number
  focus: number | null
}) {
  const boite = useRef<HTMLDivElement>(null)
  const carte = useRef<L.Map | null>(null)
  const coucheZones = useRef<L.LayerGroup | null>(null)
  const cercles = useRef(new Map<number, L.Circle>())
  const apercuCercle = useRef<L.Circle | null>(null)
  const apercuCentre = useRef<L.CircleMarker | null>(null)
  // true tant qu'aucun quartier n'est choisi : le cercle d'aperçu suit le centre de la carte
  const libre = useRef(true)
  const [centreApercu, setCentreApercu] = useState<(Coord & { precis: boolean }) | null>(null)
  const [recherche, setRecherche] = useState(false)

  // Carte
  useEffect(() => {
    if (!boite.current) return
    const m = L.map(boite.current, { scrollWheelZoom: false, minZoom: 6, maxZoom: 17, zoomSnap: 0.25, zoomDelta: 0.5, fadeAnimation: true, zoomAnimation: true, markerZoomAnimation: true, dragging: !L.Browser.mobile })
      .setView([CENTRE_DEFAUT.lat, CENTRE_DEFAUT.lng], 11)
    L.tileLayer(TUILES, { attribution: ATTRIBUTION, maxZoom: 19, keepBuffer: 6, updateWhenZooming: false, updateWhenIdle: true }).addTo(m)
    coucheZones.current = L.layerGroup().addTo(m)
    carte.current = m
    const surMolette = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      m.setZoomAround(m.mouseEventToContainerPoint(e as unknown as MouseEvent), m.getZoom() + (e.deltaY < 0 ? 0.5 : -0.5))
    }
    const c = m.getContainer()
    c.addEventListener('wheel', surMolette, { passive: false })
    return () => {
      c.removeEventListener('wheel', surMolette); m.remove()
      // Les calques appartenaient à cette carte : on repart de zéro au remontage
      carte.current = null; coucheZones.current = null; apercuCercle.current = null; apercuCentre.current = null; cercles.current = new Map()
    }
  }, [])

  // Zones enregistrées : un cercle par zone, à la taille de son rayon
  const sigZones = zones.map((z) => `${z.id}:${cleLieu(lieuZone(z))}:${z.rayon_km}`).join(',')
  useEffect(() => {
    const m = carte.current
    const g = coucheZones.current
    if (!m || !g) return
    let vivant = true
    ;(async () => {
      const bornes: L.LatLngBounds[] = []
      const nouveaux = new Map<number, L.Circle>()
      for (const z of zones) {
        const c = await geocoder(lieuZone(z))
        if (!vivant) return
        if (!c) continue
        const cercle = L.circle([c.lat, c.lng], { radius: (z.rayon_km ?? 10) * 1000, color: COULEUR_ZONE, weight: 2, fillColor: COULEUR_ZONE, fillOpacity: 0.12 })
          .bindTooltip(`${z.quartier || z.commune_arrondissement || z.ville} · ${z.rayon_km ?? '—'} km`, { direction: 'top', sticky: true })
        nouveaux.set(z.id, cercle)
        bornes.push(L.latLng(c.lat, c.lng).toBounds((z.rayon_km ?? 10) * 2000))
      }
      if (!vivant) return
      g.clearLayers()
      nouveaux.forEach((c) => { c.addTo(g); L.circleMarker(c.getLatLng(), { radius: 4, color: '#fff', weight: 2, fillColor: COULEUR_ZONE, fillOpacity: 1 }).addTo(g) })
      cercles.current = nouveaux
      if (bornes.length && libre.current) {
        const b = bornes.reduce((acc, x) => acc.extend(x), L.latLngBounds(bornes[0]!.getSouthWest(), bornes[0]!.getNorthEast()))
        m.flyToBounds(b, { padding: [24, 24], maxZoom: 13, ...ZOOM_DOUX })
      }
    })()
    return () => { vivant = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- redessin seulement quand les zones changent réellement
  }, [sigZones])

  // Zone mise en avant depuis la liste
  useEffect(() => {
    const m = carte.current
    cercles.current.forEach((c, id) => c.setStyle({ weight: id === focus ? 3.5 : 2, fillOpacity: id === focus ? 0.22 : 0.12 }))
    const c = focus != null ? cercles.current.get(focus) : undefined
    if (m && c) m.flyToBounds(c.getBounds(), { padding: [30, 30], maxZoom: 14, ...ZOOM_DOUX })
  }, [focus])

  // Aperçu : géocodage du quartier saisi (attente de 600 ms après la dernière frappe)
  const cle = cleLieu(apercu)
  useEffect(() => {
    if (!apercu || !apercu.ville.trim()) { setCentreApercu(null); return }
    let vivant = true
    const t = window.setTimeout(async () => {
      setRecherche(true)
      const c = await geocoder(apercu)
      if (!vivant) return
      setRecherche(false)
      setCentreApercu(c)
    }, 600)
    return () => { vivant = false; window.clearTimeout(t) }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dépend du lieu saisi, pas de l'identité de l'objet
  }, [cle])

  // Cercle d'aperçu : créé au premier centre trouvé, puis rayon mis à jour en direct
  useEffect(() => {
    const m = carte.current
    if (!m) return
    const pos: L.LatLngExpression = centreApercu ? [centreApercu.lat, centreApercu.lng] : m.getCenter()
    if (!apercuCercle.current) {
      apercuCercle.current = L.circle(pos, { radius: rayonKm * 1000, color: COULEUR_APERCU, weight: 2.5, dashArray: '6 6', fillColor: COULEUR_APERCU, fillOpacity: 0.18, interactive: false }).addTo(m)
      apercuCentre.current = L.circleMarker(pos, { radius: 6, color: '#fff', weight: 2.5, fillColor: COULEUR_APERCU, fillOpacity: 1, interactive: false }).addTo(m)
    } else {
      apercuCercle.current.setLatLng(pos)
      apercuCentre.current?.setLatLng(pos)
    }
    if (centreApercu) {
      libre.current = false
      m.flyToBounds(apercuCercle.current.getBounds(), { padding: [30, 30], maxZoom: 14, ...ZOOM_DOUX })
      return
    }
    // Pas encore de quartier : le cercle reste au centre de la carte et suit ses déplacements
    libre.current = true
    const suivre = () => { const c = m.getCenter(); apercuCercle.current?.setLatLng(c); apercuCentre.current?.setLatLng(c) }
    m.on('move', suivre)
    return () => { m.off('move', suivre) }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- le rayon est suivi par l'effet suivant
  }, [centreApercu])

  useEffect(() => {
    const m = carte.current
    const c = apercuCercle.current
    if (!m || !c) return
    // Le cercle suit le curseur immédiatement ; le zoom ne s'ajuste qu'une fois le curseur posé,
    // en douceur, et seulement si le cercle sort du cadre ou y devient trop petit
    c.setRadius(rayonKm * 1000)
    const t = window.setTimeout(() => {
      if (!carte.current) return
      const cible = Math.min(14, m.getBoundsZoom(c.getBounds(), false, L.point(60, 60)))
      if (Math.abs(cible - m.getZoom()) >= 0.5) m.flyTo(c.getLatLng(), cible, ZOOM_DOUX)
    }, 220)
    return () => window.clearTimeout(t)
  }, [rayonKm])

  return (
    <div className="zc">
      <div ref={boite} className="ec-map zc-map" role="region" aria-label="Carte de vos zones d’intervention" />
      <ul className="zc-legend" aria-hidden="true">
        <li><i className="zc-dot z" />Vos zones</li>
        <li><i className="zc-dot a" />Nouvelle zone</li>
      </ul>
      {recherche && <p className="ec-load" role="status">Localisation du quartier…</p>}
      {!recherche && centreApercu && !centreApercu.precis && <p className="ec-note">Quartier introuvable : cercle centré sur l’arrondissement ou la ville.</p>}
      {!recherche && !centreApercu && <p className="ec-note">Réglez le rayon, puis choisissez une ville et un quartier pour placer la zone.</p>}
    </div>
  )
}
