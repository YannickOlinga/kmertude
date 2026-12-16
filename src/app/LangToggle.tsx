import { flushSync } from 'react-dom'
import { setLang, useLang, type Lang } from '../lib/i18n'
import './lang-toggle.css'

type DocVT = Document & { startViewTransition?: (cb: () => Promise<void> | void) => { finished: Promise<void> } }

// Sélecteur Français / English : pastille qui glisse sous la langue active,
// la page change de langue avec un léger fondu flouté.
export default function LangToggle({ className = '' }: { className?: string }) {
  const [lang] = useLang()
  const choisir = (l: Lang) => {
    if (l === lang) return
    const doc = document as DocVT
    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { void setLang(l); return }
    const html = document.documentElement
    html.classList.add('vt-lang')
    const vt = doc.startViewTransition(async () => { await setLang(l); flushSync(() => undefined) })
    vt.finished.finally(() => html.classList.remove('vt-lang'))
  }
  return (
    <div className={`lang-toggle${lang === 'en' ? ' is-en' : ''} ${className}`} role="radiogroup" aria-label="Langue / Language" translate="no">
      <span className="lt-knob" aria-hidden="true" />
      <button type="button" role="radio" aria-checked={lang === 'fr'} lang="fr" title="Français" onClick={() => choisir('fr')}>FR</button>
      <button type="button" role="radio" aria-checked={lang === 'en'} lang="en" title="English" onClick={() => choisir('en')}>EN</button>
    </div>
  )
}
