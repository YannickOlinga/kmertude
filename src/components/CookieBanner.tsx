import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CONSENT_OPEN, ouvrirConsentement, setConsent, useConsent } from '../lib/consent'
import { trackPage } from '../lib/analytics'
import './CookieBanner.css'

// Bandeau de consentement : affiché à la première visite, puis à la demande (« Gérer mes préférences »).
// Accepter et Refuser ont le même poids : aucun choix n'est imposé.
export default function CookieBanner() {
  const consent = useConsent()
  const { pathname } = useLocation()
  const [rouvert, setRouvert] = useState(false)

  useEffect(() => {
    const ouvrir = () => setRouvert(true)
    window.addEventListener(CONSENT_OPEN, ouvrir)
    return () => window.removeEventListener(CONSENT_OPEN, ouvrir)
  }, [])

  if (consent && !rouvert) return null

  const choisir = (c: 'accepte' | 'refuse') => {
    setConsent(c)
    setRouvert(false)
    if (c === 'accepte') trackPage(pathname)
  }

  return (
    <section className="cb" role="region" aria-label="Préférences de confidentialité">
      <div className="cb-ico" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" /><path d="M8.5 8.5v.01" /><path d="M16 15.5v.01" /><path d="M12 12v.01" /><path d="M11 17v.01" /><path d="M7 14v.01" /></svg>
      </div>
      <div className="cb-txt">
        <b>Vos préférences de confidentialité</b>
        <p>
          Skillway n’utilise aucun cookie publicitaire. Avec votre accord, nous mesurons l’audience du site de façon anonyme
          pour l’améliorer. Votre choix est modifiable à tout moment.
        </p>
        <Link to="/cookies" className="cb-more">En savoir plus</Link>
      </div>
      <div className="cb-acts">
        <button type="button" className="cb-btn" onClick={() => choisir('refuse')}>Refuser</button>
        <button type="button" className="cb-btn cb-ok" onClick={() => choisir('accepte')}>Accepter</button>
      </div>
    </section>
  )
}

// Bouton « Gérer mes préférences » (page Cookies, hors traduction automatique) : choix actuel + réouverture du bandeau
const CHOIX = {
  fr: { label: 'Mesure d’audience :', accepte: 'acceptée', refuse: 'refusée', aucun: 'pas encore choisie', btn: 'Gérer mes préférences' },
  en: { label: 'Audience measurement:', accepte: 'accepted', refuse: 'refused', aucun: 'not chosen yet', btn: 'Manage my preferences' },
}
export function ChoixCookies({ lang }: { lang: 'fr' | 'en' }) {
  const consent = useConsent()
  const t = CHOIX[lang]
  return (
    <div className="cb-choix">
      <span>{t.label} <b>{consent === 'accepte' ? t.accepte : consent === 'refuse' ? t.refuse : t.aucun}</b></span>
      <button type="button" className="cb-btn" onClick={ouvrirConsentement}>{t.btn}</button>
    </div>
  )
}
