import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TOURS, TOUR_EVENT, isTourDone, markTourDone } from './tourSteps'
import type { UserType } from '../lib/session'
import { Icon } from './icons'
import { CloseButton } from './ui'
import './tour.css'

// Tutoriel de première connexion : carte de bienvenue → bulles sur chaque entrée du menu → carte finale.
// Mémorisé par utilisateur dans localStorage ; relançable via le bouton « ? » (restartTour).

// L'élément ciblé visible (le menu existe en double : onglets en haut sur desktop, barre en bas sur mobile)
function findTarget(name: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(name)}"]`)]
  return all.find((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) ?? null
}

const PAD = 6
const GAP = 14

export default function Tour({ role, userId }: { role: UserType; userId: number }) {
  const script = TOURS[role]
  const navigate = useNavigate()
  // -1 = bienvenue · 0..n-1 = étapes · n = fin · null = fermé
  const [step, setStep] = useState<number | null>(() => (isTourDone(userId) ? null : -1))
  const rootRef = useRef<HTMLDivElement>(null)
  const holeRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const n = script.steps.length
  const current = step != null && step >= 0 && step < n ? script.steps[step] : null

  const close = useCallback(() => { markTourDone(userId); setStep(null) }, [userId])

  // Relance manuelle
  useEffect(() => {
    const open = () => setStep(-1)
    window.addEventListener(TOUR_EVENT, open)
    return () => window.removeEventListener(TOUR_EVENT, open)
  }, [])

  // Placement (manipulation directe du DOM, recalculée au redimensionnement / défilement) :
  // halo autour de la cible, bulle dessous si la place le permet sinon au-dessus, jamais hors écran.
  // Sans cible visible, la bulle est centrée.
  useLayoutEffect(() => {
    const target = current?.target
    if (!target) return
    const root = rootRef.current
    const hole = holeRef.current
    const tip = tipRef.current
    if (!root || !hole || !tip) return
    findTarget(target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const layout = () => {
      const el = findTarget(target)
      root.classList.toggle('no-target', !el)
      if (!el) { tip.style.top = ''; tip.style.left = ''; return }
      const r = el.getBoundingClientRect()
      const box = { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
      Object.assign(hole.style, { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` })
      const { innerWidth: vw, innerHeight: vh } = window
      const { offsetWidth: w, offsetHeight: h } = tip
      const below = box.top + box.height + GAP + h <= vh - 8
      tip.style.top = `${below ? box.top + box.height + GAP : Math.max(8, box.top - GAP - h)}px`
      tip.style.left = `${Math.min(Math.max(8, box.left + box.width / 2 - w / 2), vw - w - 8)}px`
    }
    layout()
    window.addEventListener('resize', layout)
    window.addEventListener('scroll', layout, true)
    return () => { window.removeEventListener('resize', layout); window.removeEventListener('scroll', layout, true) }
  }, [current])

  // Clavier : Échap pour passer, flèches pour naviguer
  useEffect(() => {
    if (step == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') setStep((s) => (s == null ? s : Math.min(n, s + 1)))
      if (e.key === 'ArrowLeft') setStep((s) => (s == null ? s : Math.max(-1, s - 1)))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, n, close])

  useEffect(() => { tipRef.current?.focus() }, [step])

  if (step == null) return null

  const dots = (
    <div className="tr-dots" aria-hidden="true">
      {script.steps.map((s, i) => <i key={s.title} className={i === step ? 'on' : i < (step ?? 0) ? 'done' : ''} />)}
    </div>
  )

  // Carte de bienvenue
  if (step === -1) {
    return (
      <div className="tr-ov" role="dialog" aria-modal="true" aria-labelledby="tr-title">
        <div className="tr-card" ref={tipRef} tabIndex={-1}>
          <CloseButton className="tr-x" onClick={close} />
          <span className="tr-hand">Première visite ?</span>
          <h2 id="tr-title">{script.intro.title}</h2>
          <p>{script.intro.lead}</p>
          <ol className="tr-flow">
            {script.intro.flow.map(([ico, label], i) => (
              <li key={label}><span className="tr-flow-ico"><Icon name={ico} size={18} /></span><b>{i + 1}</b><span>{label}</span></li>
            ))}
          </ol>
          <div className="tr-actions">
            <button type="button" className="tr-skip" onClick={close}>Passer</button>
            <button type="button" className="ks-btn dk" onClick={() => setStep(0)}>Faire le tour · {n} étapes →</button>
          </div>
        </div>
      </div>
    )
  }

  // Carte finale
  if (step >= n) {
    return (
      <div className="tr-ov" role="dialog" aria-modal="true" aria-labelledby="tr-title">
        <div className="tr-card tr-end" ref={tipRef} tabIndex={-1}>
          <CloseButton className="tr-x" onClick={close} />
          <span className="tr-big" aria-hidden="true"><Icon name="checkCircle" size={40} /></span>
          <h2 id="tr-title">{script.finish.title}</h2>
          <p>{script.finish.text}</p>
          <p className="ks-sm ks-mu">Vous pourrez revoir ce tutoriel à tout moment avec le bouton <b>?</b> en haut de l’écran.</p>
          <div className="tr-actions">
            <button type="button" className="tr-skip" onClick={() => setStep(n - 1)}>← Retour</button>
            <button type="button" className="ks-btn dk" onClick={() => { close(); navigate(script.finish.to) }}>{script.finish.cta}</button>
          </div>
        </div>
      </div>
    )
  }

  // Étape accrochée à un élément du menu
  const s = current!
  return (
    <div className="tr-root" ref={rootRef} role="dialog" aria-modal="true" aria-labelledby="tr-title">
      <div className="tr-dim" />
      <div className="tr-hole" ref={holeRef} />
      <div ref={tipRef} tabIndex={-1} className="tr-tip">
        <div className="tr-tip-head">
          <span className="tr-emoji" aria-hidden="true">{s.icon && <Icon name={s.icon} size={20} />}</span>
          <span className="tr-count">{step + 1} / {n}</span>
          <CloseButton className="tr-x-inline" onClick={close} />
        </div>
        <h3 id="tr-title">{s.title}</h3>
        <p>{s.text}</p>
        {dots}
        <div className="tr-actions">
          <button type="button" className="tr-skip" onClick={close}>Passer</button>
          <span>
            <button type="button" className="ks-btn sm" onClick={() => setStep(step - 1)} aria-label="Étape précédente">←</button>
            <button type="button" className="ks-btn sm dk" onClick={() => setStep(step + 1)}>{step === n - 1 ? 'Terminer' : 'Suivant →'}</button>
          </span>
        </div>
      </div>
    </div>
  )
}
