import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CENTRE_DEFAUT, geocoder, type Coord, type Lieu } from '../../lib/geocode'
import './ens-carte.css'

export type PointCarte = {
  cle: string
  type: 'proposition' | 'eleve'
  titre: string
  detail: string
  lien: string
  lieu: Lieu
}

// Pastilles : forme ET couleur différentes (losange orange = proposition, rond bleu = élève)
const ICONES = {
  proposition: L.divIcon({ className: 'ec-pin-wrap', html: '<span class="ec-pin prop"></span>', iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12] }),
  eleve: L.divIcon({ className: 'ec-pin-wrap', html: '<span class="ec-pin eleve"></span>', iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12] }),
}
// Fond OpenStreetMap ; désaturé (et inversé en mode sombre) en CSS pour rester sobre
const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

// Plusieurs points dans le même quartier : on les dispose en petit cercle pour qu'ils restent cliquables
function etaler(coords: (Coord | null)[]): (Coord | null)[] {
  const vus = new Map<string, number>()
  return coords.map((c) => {
    if (!c) return c
    const k = `${c.lat.toFixed(4)},${c.lng.toFixed(4)}`
    const n = vus.get(k) ?? 0
    vus.set(k, n + 1)
    if (n === 0) return c
    const a = (n * 2 * Math.PI) / 6
    const r = 0.0018 * Math.ceil(n / 6)
    return { lat: c.lat + r * Math.sin(a), lng: c.lng + r * Math.cos(a) }
  })
}

// Contenu des bulles : construit en DOM (textContent), jamais en HTML brut
function bulle(p: PointCarte, approx: boolean, aller: (to: string) => void) {
  const el = document.createElement('div')
  el.className = 'ec-pop'
  const tag = document.createElement('span')
  tag.className = `ec-pop-tag ${p.type === 'proposition' ? 'prop' : 'eleve'}`
  tag.textContent = p.type === 'proposition' ? 'Proposition en attente' : 'Élève actuel'
  const b = document.createElement('b')
  b.textContent = p.titre
  const s = document.createElement('small')
  s.textContent = p.detail
  const lieu = document.createElement('small')
  lieu.textContent = [p.lieu.quartier, p.lieu.ville].filter(Boolean).join(', ') + (approx ? ' (position approximative)' : '')
  const a = document.createElement('a')
  a.href = p.lien
  a.textContent = p.type === 'proposition' ? 'Voir la proposition →' : 'Ouvrir le suivi →'
  a.addEventListener('click', (e) => { e.preventDefault(); aller(p.lien) })
  el.append(tag, b, s, lieu, a)
  return el
}

export default function EnsCarte({ points }: { points: PointCarte[] }) {
  const navigate = useNavigate()
  const boite = useRef<HTMLDivElement>(null)
  const carte = useRef<L.Map | null>(null)
  const couche = useRef<L.LayerGroup | null>(null)
  const [restants, setRestants] = useState(points.length)
  const [introuvables, setIntrouvables] = useState(0)

  // Carte et fond
  useEffect(() => {
    if (!boite.current) return
    const m = L.map(boite.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([CENTRE_DEFAUT.lat, CENTRE_DEFAUT.lng], 12)
    L.tileLayer(TUILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m)
    couche.current = L.layerGroup().addTo(m)
    carte.current = m
    // Zoom à la molette seulement après un clic dans la carte (la page reste défilable)
    m.on('click', () => m.scrollWheelZoom.enable())
    m.on('mouseout', () => m.scrollWheelZoom.disable())
    return () => { m.remove(); carte.current = null; couche.current = null }
  }, [])

  // Points : géocodage progressif, les marqueurs apparaissent au fur et à mesure
  useEffect(() => {
    let vivant = true
    const m = carte.current
    const g = couche.current
    if (!m || !g) return
    g.clearLayers()
    ;(async () => {
      const coords: ((Coord & { precis: boolean }) | null)[] = []
      let manquants = 0
      for (let i = 0; i < points.length; i++) {
        const c = await geocoder(points[i]!.lieu)
        if (!vivant) return
        coords.push(c)
        if (!c) manquants++
        setRestants(points.length - i - 1)
        setIntrouvables(manquants)
        g.clearLayers()
        const places = etaler(coords)
        const bornes: L.LatLngExpression[] = []
        places.forEach((pos, j) => {
          if (!pos) return
          const p = points[j]!
          L.marker([pos.lat, pos.lng], { icon: ICONES[p.type], title: `${p.type === 'proposition' ? 'Proposition' : 'Élève'} : ${p.titre}`, keyboard: true, riseOnHover: true })
            .bindPopup(bulle(p, !coords[j]!.precis, navigate), { closeButton: true, maxWidth: 260 })
            .addTo(g)
          bornes.push([pos.lat, pos.lng])
        })
        // Sans animation : Leaflet ignore un recadrage demandé pendant un zoom animé
        if (bornes.length === 1) m.setView(bornes[0]!, 13, { animate: false })
        else if (bornes.length > 1) m.fitBounds(L.latLngBounds(bornes), { padding: [36, 36], maxZoom: 14, animate: false })
      }
    })()
    return () => { vivant = false }
  }, [points, navigate])

  return (
    <div className="ec">
      <div ref={boite} className="ec-map" role="region" aria-label="Carte des propositions en attente et des élèves actuels" />
      {restants > 0 && <p className="ec-load" role="status">Localisation des quartiers… ({restants})</p>}
      {restants === 0 && introuvables > 0 && <p className="ec-note">{introuvables} adresse{introuvables > 1 ? 's' : ''} introuvable{introuvables > 1 ? 's' : ''} sur la carte.</p>}
    </div>
  )
}
