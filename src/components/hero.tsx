import './hero.css'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { saveSearch } from '../lib/savedSearches'
import { asset } from '../lib/asset'

const LEVELS: { group: string; options: string[] }[] = [
  { group: 'Primaire', options: ['SIL', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'] },
  { group: 'Collège', options: ['6e', '5e', '4e', '3e'] },
  { group: 'Lycée', options: ['2nde', '1ère', 'Tle'] },
]

const SMALL_SCREEN = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches

function shouldPlayVideo() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (c?.saveData) return false
  if (c?.effectiveType && /(^|-)2g$|^3g$/.test(c.effectiveType)) return false
  return true
}

export default function Hero() {
  const navigate = useNavigate()
  const [offerType, setOfferType] = useState<'individual' | 'group'>('individual')
  const [city, setCity] = useState('')
  const [level, setLevel] = useState('')
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  // Vidéo de fond chargée APRÈS l'affichage de la page (l'affiche WebP s'affiche tout de suite) :
  // 720p sur mobile, 1080p sinon, et rien du tout en mode économie de données / réseau lent / mouvement réduit.
  useEffect(() => {
    const video = videoRef.current
    if (!video || !shouldPlayVideo()) return
    let idle = 0
    const start = () => {
      video.src = asset(SMALL_SCREEN ? '/video/hero-1280.mp4' : '/video/hero-1920.mp4')
      video.play().catch(() => { /* lecture auto refusée : l'affiche reste */ })
    }
    const schedule = () => {
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300))
      idle = ric(start) as number
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      window.removeEventListener('load', schedule)
      ;(window.cancelIdleCallback ?? window.clearTimeout)(idle)
    }
  }, [])

  // Parallaxe : la vidéo défile plus lentement et le contenu s'estompe en quittant l'écran
  useEffect(() => {
    const el = sectionRef.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const update = () => {
      frame = 0
      const y = Math.max(0, Math.min(window.scrollY, el.offsetHeight))
      el.style.setProperty('--hero-scroll', String(y))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll) }
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    saveSearch({ profile: 'parent', offerType, city, level })
    const params = new URLSearchParams({ profile: 'parent', offer: offerType })
    if (city.trim()) params.set('city', city.trim())
    if (level) params.set('level', level)
    navigate(`/demande?${params.toString()}`)
  }

  return (
    <section ref={sectionRef} className="main-hero" aria-labelledby="hero-title">
      <video
        ref={videoRef}
        className="hero-video"
        muted
        loop
        playsInline
        preload="none"
        poster={asset(SMALL_SCREEN ? '/img/hero-poster-960.webp' : '/img/hero-poster-1920.webp')}
        aria-hidden="true"
      />

      <div className="hero-inner">
        <div className="hero-headline">
          <h1 id="hero-title">
            Avec <span>des enseignants vérifiés près de chez vous</span>, combien me coûte 1h de cours particulier ?
          </h1>
          <svg className="hero-arrow" viewBox="0 0 40 80" aria-hidden="true">
            <path d="M8 6c18 4 26 24 18 62" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M14 56l12 14 8-17" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="hero-search">
          <div className="hero-tabs" role="tablist" aria-label="Type d'accompagnement">
            <button
              type="button"
              role="tab"
              aria-selected={offerType === 'individual'}
              className={`hero-tab${offerType === 'individual' ? ' active' : ''}`}
              onClick={() => setOfferType('individual')}
            >
              Cours particuliers à domicile
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={offerType === 'group'}
              className={`hero-tab${offerType === 'group' ? ' active' : ''}`}
              onClick={() => setOfferType('group')}
            >
              Stages intensifs
            </button>
          </div>

          <form className="hero-form" onSubmit={submit}>
            <label className="hero-sr" htmlFor="hero-city">Lieu des cours</label>
            <input
              id="hero-city"
              type="text"
              placeholder="Lieu des cours*"
              className="hero-field"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              autoComplete="address-level2"
            />
            <label className="hero-sr" htmlFor="hero-level">Classe</label>
            <select id="hero-level" className="hero-field hero-select" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">Classe*</option>
              {LEVELS.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </optgroup>
              ))}
            </select>
            <button className="hero-submit" type="submit">Voir mon tarif</button>
          </form>
        </div>
      </div>
    </section>
  )
}
