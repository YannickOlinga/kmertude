// Petits composants partagés par les espaces client / enseignant / admin
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './icons'
import { Illu, type IlluName } from '../components/Illu'
import './req.css'
import './cartes.css'

export { Illu, type IlluName }

export type Tone = 'ok' | 'wn' | 'er' | undefined
export type Status = { label: string; tone?: 'ok' | 'warn' | 'wn' | 'er' }

// Étiquette d'état : couleur + icône + libellé (l'état ne repose jamais sur la couleur seule)
const BD_ICO = { ok: 'check', wn: 'clock', er: 'x' } as const
export function Bd({ s }: { s: Status | undefined }) {
  if (!s) return null
  const tone = s.tone === 'warn' ? 'wn' : s.tone
  return (
    <span className={`ks-bd ${tone ?? ''}`}>
      {tone && <Icon name={BD_ICO[tone]} size={12} />}
      {s.label}
    </span>
  )
}

export function Alert({ tone, children }: { tone: 'ok' | 'wn' | 'er'; children: ReactNode }) {
  return <div className={`ks-al ${tone}`} role={tone === 'er' ? 'alert' : 'status'}>{children}</div>
}

export function Loadable({ loading, error, empty, emptyText, onRetry, children, illu }: {
  loading: boolean
  error: string
  empty?: boolean
  emptyText?: string
  onRetry?: () => void
  children: ReactNode
  illu?: IlluName | false
}) {
  if (loading) return <p className="ks-state" role="status">Chargement…</p>
  if (error) {
    return (
      <div className="ks-state-illu err" role="alert">
        <Illu name="erreur" size="sm" />
        <p className="ks-state err">
          {error} {onRetry && <button type="button" className="ks-btn sm" onClick={onRetry}>Réessayer</button>}
        </p>
      </div>
    )
  }
  if (empty) {
    const text = <p className="ks-state">{emptyText ?? 'Rien à afficher pour le moment.'}</p>
    return illu === false ? text : <div className="ks-state-illu"><Illu name={illu ?? 'vide'} size="sm" />{text}</div>
  }
  return <>{children}</>
}

// Bouton de fermeture commun à toutes les popups
export function CloseButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`ks-x ${className}`} onClick={onClick} aria-label="Fermer" title="Fermer (Échap)">
      <Icon name="x" size={16} />
    </button>
  )
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="ks-ov" onClick={onClose}>
      <div className={`ks-sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ks-sheet-head">
          <h3>{title}</h3>
          <CloseButton onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="ks-seg" role="radiogroup">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  )
}

export const OTHER = 'Autre (à préciser)'

// Liste déroulante avec dernière option « Autre (à préciser) » qui révèle un champ texte.
// value contient la valeur finale (option choisie ou texte saisi).
// Étoile des champs obligatoires : visible, et annoncée « obligatoire » aux lecteurs d'écran
export function Req() {
  return <><span className="ks-req" aria-hidden="true">*</span><span className="ks-sr"> (obligatoire)</span></>
}

export function SelectOther({ label, options, value, onChange, other = true, placeholder = 'Choisir…', required }: {
  label: string
  required?: boolean
  options: string[]
  value: string
  onChange: (v: string) => void
  other?: boolean
  placeholder?: string
}) {
  const isOther = other && value !== '' && !options.includes(value)
  const [otherMode, setOtherMode] = useState(isOther)
  return (
    <label className="ks-f">
      <span className="ks-f-lab">{label}{required && <Req />}</span>
      <select
        aria-required={required || undefined}
        value={otherMode ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) { setOtherMode(true); onChange('') }
          else { setOtherMode(false); onChange(e.target.value) }
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        {other && <option value={OTHER}>{OTHER}</option>}
      </select>
      {otherMode && <input className="oth" placeholder="Précisez…" value={value} onChange={(e) => onChange(e.target.value)} />}
    </label>
  )
}

export function Field({ label, children, required }: { label: string; children: ReactNode; required?: boolean }) {
  return <label className="ks-f"><span className="ks-f-lab">{label}{required && <Req />}</span>{children}</label>
}

export const Msg = ({ ok, error }: { ok?: string; error?: string }) => (
  <>
    {error && <p className="ks-err" role="alert">{error}</p>}
    {ok && <p className="ks-okmsg" role="status">{ok}</p>}
  </>
)

// Carte vide « + » placée en tête d'une grille de cartes (.ks-cards) pour créer un nouvel élément
export function CarteAjout({ titre, texte, to, onClick, disabled }: { titre: string; texte?: string; to?: string; onClick?: () => void; disabled?: boolean }) {
  const contenu = (
    <>
      <span className="ks-add-plus" aria-hidden="true"><Icon name="plus" size={26} /></span>
      <b>{titre}</b>
      {texte && <small>{texte}</small>}
    </>
  )
  return to
    ? <Link to={to} className="ks-add-card">{contenu}</Link>
    : <button type="button" className="ks-add-card" onClick={onClick} disabled={disabled}>{contenu}</button>
}
