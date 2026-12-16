import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useSession } from '../lib/session'
import ProfileFormModal, { type Profile } from './ProfileFormModal'
import { getSearch, type SavedSearch } from '../lib/savedSearches'
import { img } from '../lib/asset'
import './AcadomiaInspiredSection.css'

const PROFILES: { id: Profile; title: string; titleSuffix?: string; subtitle: string }[] = [
  { id: 'parent', title: 'PARENT', subtitle: 'souhaitant des cours pour mon enfant' },
  { id: 'eleve', title: 'ÉLÈVE', subtitle: 'souhaitant des cours' },
  { id: 'etudiant', title: 'ÉTUDIANT', titleSuffix: 'du supérieur', subtitle: 'souhaitant des cours' },
  { id: 'adulte', title: 'ADULTE', subtitle: 'souhaitant des cours ou une formation' },
]

export default function AcadomiaInspiredSection() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [initial, setInitial] = useState<SavedSearch | undefined>()
  const [open, setOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const relaunchId = searchParams.get('relaunch')
  const session = useSession()
  const navigate = useNavigate()
  const connecte = Boolean(session)

  useEffect(() => {
    if (!relaunchId) return
    const saved = getSearch(relaunchId)
    if (saved && connecte) {
      // Connecté : la demande se fait dans l'espace (/demande redirige selon le rôle)
      navigate(saved.subjects?.length ? `/demande?subjects=${encodeURIComponent(saved.subjects.join(','))}` : '/demande')
      return
    }
    if (saved) {
      setProfile(saved.profile ?? 'parent')
      setInitial(saved)
      setOpen(true)
      document.getElementById('km-academia-title')?.scrollIntoView({ block: 'start' })
    }
    setSearchParams((prev) => { prev.delete('relaunch'); return prev }, { replace: true })
  }, [relaunchId, setSearchParams, connecte, navigate])

  const selectProfile = (item: (typeof PROFILES)[number]) => {
    if (connecte) { navigate('/demande'); return }
    setProfile(item.id)
    setInitial(undefined)
    setOpen(true)
  }

  return (
    <section className="km-academia-section" aria-labelledby="km-academia-title">
      {open && profile && <ProfileFormModal profile={profile} initial={initial} onClose={() => setOpen(false)} />}
      <img className="km-academia-bg" {...img('/h.jpg', '100vw')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      <div className="km-academia-overlay" aria-hidden="true" />

      <div className="km-academia-inner">
        <h2 id="km-academia-title">
          Remplissez le formulaire pour échanger avec un conseiller pédagogique
        </h2>

        <div className="km-academia-card" role="radiogroup" aria-label="Sélectionnez votre profil">
          <p className="km-academia-card-title">Sélectionnez votre profil</p>
          {PROFILES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={profile === item.id}
              className={`km-academia-option${profile === item.id ? ' selected' : ''}`}
              onClick={() => selectProfile(item)}
            >
              <span className="km-academia-radio" aria-hidden="true" />
              <span className="km-academia-option-text">
                <strong>
                  {item.title}
                  {item.titleSuffix && <span className="km-academia-suffix"> {item.titleSuffix}</span>}
                </strong>
                <span>{item.subtitle}</span>
              </span>
            </button>
          ))}
        </div>

        <a className="km-academia-chevron" href="#km-offres" aria-label="Voir la suite">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </section>
  )
}
