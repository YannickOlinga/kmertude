import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CENTRE_DEFAUT, geocoder, type Coord, type Lieu } from '../../lib/geocode'
import { kmTexte, plusProche, situerOrigines, type Origine, type OrigineSituee } from '../../lib/distance'
import './ens-carte.css'

// proposition / élève : carte de l'enseignant ; enseignant / famille : carte du réseau (admin)
export type TypePoint = 'proposition' | 'eleve' | 'enseignant' | 'famille'
const CLASSE: Record<TypePoint, string> = { proposition: 'prop', eleve: 'eleve', enseignant: 'prof', famille: 'fam' }
const ETIQUETTE: Record<TypePoint, string> = { proposition: 'Proposition en attente', eleve: 'Élève actuel', enseignant: 'Enseignant', famille: 'Famille' }
const LIEN: Record<TypePoint, string> = { proposition: 'Voir la proposition →', eleve: 'Ouvrir le suivi →', enseignant: 'Ouvrir la fiche →', famille: 'Ouvrir la fiche →' }
const TITRE: Record<TypePoint, string> = { proposition: 'Proposition', eleve: 'Élève', enseignant: 'Enseignant', famille: 'Famille' }

export type PointCarte = {
  cle: string
  type: TypePoint
  titre: string
  detail: string
  lien: string
  lieu: Lieu
  // Étiquette de la bulle (sinon « Proposition en attente » / « Élève actuel »)
  etiquette?: string
}

// Pastilles : forme ET couleur différentes (losange orange = proposition, rond bleu = élève)
const icone = (type: TypePoint, nouveau: boolean) => L.divIcon({
  className: 'ec-pin-wrap', html: `<span class="ec-pin ${CLASSE[type]}${nouveau ? ' ec-new' : ''}"></span>`,
  iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12],
})
const TYPES: TypePoint[] = ['proposition', 'eleve', 'enseignant', 'famille']
const ICONES = Object.fromEntries(TYPES.map((t) => [t, icone(t, false)])) as Record<TypePoint, L.DivIcon>
const ICONES_NOUVEAUX = Object.fromEntries(TYPES.map((t) => [t, icone(t, true)])) as Record<TypePoint, L.DivIcon>
// Empreinte des points : la carte n'est redessinée que si la base a réellement changé
const empreinte = (ps: PointCarte[]) => JSON.stringify(ps.map((p) => [p.cle, p.type, p.titre, p.detail, p.etiquette ?? '', p.lieu.ville, p.lieu.arrondissement ?? '', p.lieu.quartier ?? '']))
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
function bulle(p: PointCarte, approx: boolean, distance: string, aller: (to: string) => void) {
  const el = document.createElement('div')
  el.className = 'ec-pop'
  const tag = document.createElement('span')
  tag.className = `ec-pop-tag ${CLASSE[p.type]}`
  tag.textContent = p.etiquette ?? ETIQUETTE[p.type]
  const b = document.createElement('b')
  b.textContent = p.titre
  const s = document.createElement('small')
  s.textContent = p.detail
  const lieu = document.createElement('small')
  lieu.textContent = [p.lieu.quartier, p.lieu.ville].filter(Boolean).join(', ') + (approx ? ' (position approximative)' : '')
  const a = document.createElement('a')
  a.href = p.lien
  a.textContent = LIEN[p.type]
  a.addEventListener('click', (e) => { e.preventDefault(); aller(p.lien) })
  el.append(tag, b, s, lieu)
  if (distance) {
    const km = document.createElement('small')
    km.className = 'ec-pop-km'
    km.textContent = distance
    el.append(km)
  }
  el.append(a)
  return el
}

const AUCUNE: Origine[] = []
const iconeZone = L.divIcon({ className: 'ec-pin-wrap', html: '<span class="ec-pin zone"></span>', iconSize: [22, 22], iconAnchor: [11, 11] })
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function EnsCarte({ points, label = 'Carte des propositions en attente et des élèves actuels', origines = AUCUNE }: { points: PointCarte[]; label?: string; origines?: Origine[] }) {
  const navigate = useNavigate()
  const boite = useRef<HTMLDivElement>(null)
  const carte = useRef<L.Map | null>(null)
  const couche = useRef<L.LayerGroup | null>(null)
  const [restants, setRestants] = useState(points.length)
  const [introuvables, setIntrouvables] = useState(0)
  const [aide, setAide] = useState<string | null>(null)
  const bornesRef = useRef<L.LatLngExpression[]>([])
  // Mise à jour en direct : mêmes données → rien ne bouge ; nouveaux points → mis en évidence
  const sig = useMemo(() => empreinte(points) + JSON.stringify(origines), [points, origines])
  const originesRef = useRef(origines)
  originesRef.current = origines
  const pointsRef = useRef(points)
  pointsRef.current = points
  const clesVues = useRef<Set<string> | null>(null)
  const clesCadrees = useRef('')

  // Carte et fond
  useEffect(() => {
    if (!boite.current) return
    // Tactile : un doigt fait défiler la page, deux doigts déplacent et zooment la carte
    const tactile = L.Browser.mobile
    const m = L.map(boite.current, {
      zoomControl: true, scrollWheelZoom: false, attributionControl: true, dragging: !tactile,
      minZoom: 6, maxZoom: 17, zoomSnap: 0.5, zoomDelta: 1, wheelPxPerZoomLevel: 120,
    }).setView([CENTRE_DEFAUT.lat, CENTRE_DEFAUT.lng], 12)
    L.tileLayer(TUILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m)
    couche.current = L.layerGroup().addTo(m)
    carte.current = m

    let minuterie: number | undefined
    const montrer = (t: string) => { setAide(t); window.clearTimeout(minuterie); minuterie = window.setTimeout(() => setAide(null), 1400) }
    // Molette : Ctrl (⌘ sur Mac) + molette zoome autour du curseur ; sans touche, la page défile et une aide s'affiche
    const conteneur = m.getContainer()
    const surMolette = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const z = m.getZoom() + (e.deltaY < 0 ? 0.5 : -0.5)
        m.setZoomAround(m.mouseEventToContainerPoint(e as unknown as MouseEvent), Math.max(m.getMinZoom(), Math.min(m.getMaxZoom(), z)))
      } else montrer(`${MAC ? '⌘' : 'Ctrl'} + molette pour zoomer sur la carte`)
    }
    const surToucher = (e: TouchEvent) => { if (tactile && e.touches.length === 1) montrer('Utilisez deux doigts pour déplacer la carte') }
    const surDeuxDoigts = (e: TouchEvent) => { if (tactile) { if (e.touches.length > 1) m.dragging.enable(); else m.dragging.disable() } }
    conteneur.addEventListener('wheel', surMolette, { passive: false })
    conteneur.addEventListener('touchmove', surToucher, { passive: true })
    conteneur.addEventListener('touchstart', surDeuxDoigts, { passive: true })

    // Bouton « Recentrer » : revient sur l'ensemble des points
    const Recentrer = L.Control.extend({
      onAdd() {
        const b = L.DomUtil.create('button', 'ec-recentrer leaflet-bar')
        b.type = 'button'
        b.title = 'Recentrer sur tous les points'
        b.setAttribute('aria-label', 'Recentrer la carte sur tous les points')
        b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>'
        L.DomEvent.disableClickPropagation(b)
        L.DomEvent.on(b, 'click', () => {
          const bs = bornesRef.current
          if (bs.length === 1) m.setView(bs[0]!, 14)
          else if (bs.length > 1) m.fitBounds(L.latLngBounds(bs), { padding: [36, 36], maxZoom: 14 })
          else m.setView([CENTRE_DEFAUT.lat, CENTRE_DEFAUT.lng], 12)
        })
        return b
      },
    })
    new Recentrer({ position: 'topleft' }).addTo(m)

    return () => {
      window.clearTimeout(minuterie)
      conteneur.removeEventListener('wheel', surMolette)
      conteneur.removeEventListener('touchmove', surToucher)
      conteneur.removeEventListener('touchstart', surDeuxDoigts)
      m.remove(); carte.current = null; couche.current = null
    }
  }, [])

  // Points : géocodage progressif, les marqueurs apparaissent au fur et à mesure
  useEffect(() => {
    let vivant = true
    const m = carte.current
    const g = couche.current
    if (!m || !g) return
    const points = pointsRef.current
    const precedents = clesVues.current
    const nouveaux = new Set(precedents ? points.map((p) => p.cle).filter((k) => !precedents.has(k)) : [])
    // Recadrage seulement quand l'ensemble des points change (pas quand un détail est mis à jour)
    const cles = points.map((p) => p.cle).sort().join(',')
    const recadrer = cles !== clesCadrees.current
    const ouverte = (m as L.Map & { _popup?: L.Popup })._popup
    const cleOuverte = ouverte && m.hasLayer(ouverte) ? (ouverte.options as { cle?: string }).cle : undefined
    ;(async () => {
      const coords: ((Coord & { precis: boolean }) | null)[] = []
      let manquants = 0
      // Zones de l'enseignant : point de départ des distances
      const departs: OrigineSituee[] = points.length ? await situerOrigines(originesRef.current) : []
      if (!vivant) return
      for (let i = 0; i < points.length; i++) {
        const c = await geocoder(points[i]!.lieu)
        if (!vivant) return
        coords.push(c)
        if (!c) manquants++
        setRestants(points.length - i - 1)
        setIntrouvables(manquants)
        // Premier affichage : progressif ; mise à jour : on remplace une fois tout géocodé (pas de clignotement)
        if (precedents && i < points.length - 1) continue
        g.clearLayers()
        const places = etaler(coords)
        const bornes: L.LatLngExpression[] = []
        departs.forEach((o) => {
          L.marker([o.lat, o.lng], { icon: iconeZone, title: `Votre zone : ${o.nom}`, keyboard: false, interactive: false }).addTo(g)
          bornes.push([o.lat, o.lng])
        })
        places.forEach((pos, j) => {
          if (!pos) return
          const p = points[j]!
          const c = coords[j]!
          const proche = c.precis ? plusProche(c, departs) : null
          if (proche && proche.km >= 0.3) L.polyline([[proche.origine.lat, proche.origine.lng], [pos.lat, pos.lng]], { className: 'ec-trait', weight: 2, dashArray: '5 6', interactive: false }).addTo(g)
          const distance = proche ? `À ${kmTexte(proche.km)} de votre zone ${proche.origine.nom} (à vol d’oiseau)` : ''
          const mk = L.marker([pos.lat, pos.lng], { icon: (nouveaux.has(p.cle) ? ICONES_NOUVEAUX : ICONES)[p.type], title: `${TITRE[p.type]} : ${p.titre}`, keyboard: true, riseOnHover: true })
            .bindPopup(bulle(p, !c.precis, distance, navigate), { closeButton: true, maxWidth: 260, cle: p.cle } as L.PopupOptions)
            .addTo(g)
          // La bulle ouverte avant la mise à jour reste ouverte
          if (i === points.length - 1 && p.cle === cleOuverte) mk.openPopup()
          bornes.push([pos.lat, pos.lng])
        })
        bornesRef.current = bornes
        if (!recadrer) continue
        // Sans animation : Leaflet ignore un recadrage demandé pendant un zoom animé
        if (bornes.length === 1) m.setView(bornes[0]!, 13, { animate: false })
        else if (bornes.length > 1) m.fitBounds(L.latLngBounds(bornes), { padding: [36, 36], maxZoom: 14, animate: false })
      }
      if (points.length === 0) { g.clearLayers(); bornesRef.current = []; setRestants(0); setIntrouvables(0) }
      // Mémorisé seulement une fois le dessin terminé (un dessin interrompu sera refait en entier)
      if (vivant) { clesVues.current = new Set(points.map((p) => p.cle)); clesCadrees.current = cles }
    })()
    return () => { vivant = false }
  }, [sig, navigate])

  return (
    <div className="ec">
      <div ref={boite} className="ec-map" role="region" aria-label={label} />
      <p className={`ec-aide ${aide ? 'on' : ''}`} aria-hidden="true">{aide}</p>
      {restants > 0 && <p className="ec-load" role="status">Localisation des quartiers… ({restants})</p>}
      {restants === 0 && introuvables > 0 && <p className="ec-note">{introuvables} adresse{introuvables > 1 ? 's' : ''} introuvable{introuvables > 1 ? 's' : ''} sur la carte.</p>}
    </div>
  )
}
