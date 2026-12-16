import { useId, useRef, useState, type ChangeEvent } from 'react'
import { Icon } from './icons'
import { AVATARS, interpreter, preparerPhoto, teinteDe, type AvatarDef } from '../lib/avatarEleve'
import './eleve-avatar.css'

/* ---------- Avatar illustré (SVG, 64×64) ---------- */
const CALOTTE = 'M19 28c0-9 6-15 13-15s13 6 13 15c-2-5-7-8-13-8s-11 3-13 8z'
export function AvatarSvg({ def }: { def: AvatarDef }) {
  const { peau, cheveux, coiffure, haut, fond, accent = '#e46a9a' } = def
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" fill={fond} />
      {/* Cheveux derrière la tête */}
      {coiffure === 'afro' && <circle cx="32" cy="26" r="19" fill={cheveux} />}
      {coiffure === 'couettes' && <><circle cx="15" cy="20" r="7.5" fill={cheveux} /><circle cx="49" cy="20" r="7.5" fill={cheveux} /></>}
      {coiffure === 'tresses' && <><rect x="15.5" y="26" width="6" height="26" rx="3" fill={cheveux} /><rect x="42.5" y="26" width="6" height="26" rx="3" fill={cheveux} /></>}
      {coiffure === 'chignon' && <circle cx="32" cy="11" r="6.5" fill={cheveux} />}
      {/* Buste, cou, tête */}
      <path d="M9 64c0-12 10-19 23-19s23 7 23 19z" fill={haut} />
      <rect x="27" y="37" width="10" height="10" rx="3" fill={peau} />
      <circle cx="19" cy="30" r="3" fill={peau} />
      <circle cx="45" cy="30" r="3" fill={peau} />
      <ellipse cx="32" cy="29" rx="13" ry="14" fill={peau} />
      {/* Cheveux devant / couvre-chef */}
      {coiffure === 'casquette' ? (
        <><path d="M18.5 26c0-8 6-14 13.5-14s13.5 6 13.5 14z" fill={accent} /><rect x="30" y="23.5" width="22" height="4" rx="2" fill={accent} /></>
      ) : (
        <path d={CALOTTE} fill={cheveux} opacity={coiffure === 'rase' ? 0.35 : 1} />
      )}
      {coiffure === 'bandeau' && <rect x="19.5" y="19.5" width="25" height="3.6" rx="1.8" fill={accent} />}
      {/* Visage */}
      <circle cx="27" cy="30" r="1.6" fill="#1a1a1a" />
      <circle cx="37" cy="30" r="1.6" fill="#1a1a1a" />
      <circle cx="23.5" cy="34.5" r="2.2" fill="#ff7a7a" opacity=".22" />
      <circle cx="40.5" cy="34.5" r="2.2" fill="#ff7a7a" opacity=".22" />
      <path d="M28 35.5c2.2 2.1 5.8 2.1 8 0" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

/* ---------- Pastille d'un élève : photo, avatar, ou initiale sur couleur douce ---------- */
export function EleveAvatar({ avatar, prenom, graine, size = 40, className = '', texte }: {
  avatar: string | null | undefined; prenom?: string | null; graine: string | number; size?: number; className?: string
  /** Texte affiché sur la couleur par défaut (ex. initiales d'un compte) ; sinon l'initiale du prénom */
  texte?: string
}) {
  const choix = interpreter(avatar)
  const style = { width: size, height: size, fontSize: Math.round(size * (texte && texte.length > 1 ? 0.36 : 0.4)) }
  if (choix.type === 'photo') return <span className={`ea ${className}`} style={style} aria-hidden="true"><img src={choix.src} alt="" /></span>
  if (choix.type === 'avatar') return <span className={`ea ${className}`} style={style} aria-hidden="true"><AvatarSvg def={choix.def} /></span>
  const t = teinteDe(graine)
  return (
    <span className={`ea ea-init ${className}`} style={{ ...style, background: t.bg, color: t.ink }} aria-hidden="true">
      {texte ?? (prenom?.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}

/* ---------- Sélecteur dans le formulaire élève ---------- */
export function AvatarPicker({ value, onChange, prenom, graine, texte, titre = 'Photo ou avatar' }: {
  value: string | null; onChange: (v: string | null) => void; prenom: string; graine: string; texte?: string; titre?: string
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const titreId = useId()
  const choix = interpreter(value)
  const t = teinteDe(graine)

  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr(''); setBusy(true)
    try { onChange(await preparerPhoto(f)) } catch (x) { setErr(x instanceof Error ? x.message : 'Photo illisible.') } finally { setBusy(false) }
  }

  return (
    <fieldset className="ea-pick" aria-labelledby={titreId}>
      <div className="ea-pick-top">
        <EleveAvatar avatar={value} prenom={prenom} graine={graine} texte={texte} size={72} className="ea-preview" />
        <div className="ea-pick-txt">
          <span id={titreId} className="ea-pick-title">{titre} <em>(facultatif)</em></span>
          <span className="ea-pick-help">
            {choix.type === 'photo' ? 'Photo recadrée automatiquement.'
              : choix.type === 'avatar' ? `Avatar « ${choix.def.nom} ».`
                : <>Sans image, une couleur douce est attribuée : <i style={{ background: t.bg, borderColor: t.ink }} /> {t.nom.toLowerCase()}.</>}
          </span>
          <div className="ea-pick-btns">
            <button type="button" className="ks-btn sm" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Icon name="upload" size={14} /> {busy ? 'Préparation…' : choix.type === 'photo' ? 'Changer la photo' : 'Importer une photo'}
            </button>
            {choix.type !== 'couleur' && (
              <button type="button" className="ks-btn sm ea-reset" onClick={() => { setErr(''); onChange(null) }}>Retirer</button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={importer} />
        </div>
      </div>
      {err && <p className="ea-err" role="alert">{err}</p>}
      <div className="ea-grid" role="radiogroup" aria-label="Choisir un avatar">
        {AVATARS.map((a) => {
          const on = choix.type === 'avatar' && choix.def.id === a.id
          return (
            <button key={a.id} type="button" role="radio" aria-checked={on} aria-label={a.nom} title={a.nom}
              className={`ea-opt${on ? ' on' : ''}`} onClick={() => { setErr(''); onChange(on ? null : `avatar:${a.id}`) }}>
              <AvatarSvg def={a} />
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
