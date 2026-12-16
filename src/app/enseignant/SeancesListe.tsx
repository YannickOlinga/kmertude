import { useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import ContestResume from '../ContestResume'
import { fmtDuree } from '../../lib/duree'
import type { Course, Mission } from '../../lib/backend'
import './seances-liste.css'

type Status = { label: string; tone?: string }
const h = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')
const jourSemaine = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
const PLIEES = 5

// Séances d'une mission, rangées par ce qu'elles demandent : à déclarer, à venir, passées
export default function SeancesListe({ seances, mission, status, onDeclarer, onDetail }: {
  seances: Course[]; mission: Mission; status: (c: Course) => Status
  onDeclarer: (c: Course) => void; onDetail: (c: Course) => void
}) {
  const [tout, setTout] = useState(false)
  const parDate = [...seances].sort((a, b) => a.date_heure_debut.localeCompare(b.date_heure_debut))
  const aDeclarer = parDate.filter((c) => c.status === 'planifiee' && c.is_past)
  const aVenir = parDate.filter((c) => c.status === 'planifiee' && !c.is_past)
  const passees = parDate.filter((c) => c.status !== 'planifiee').reverse()
  const visibles = tout ? passees : passees.slice(0, PLIEES)

  if (seances.length === 0) {
    return (
      <div className="sl-empty">
        <span aria-hidden="true"><Icon name="calendar" size={18} /></span>
        <p><b>Aucune séance pour l’instant</b>Planifiez la première avec le formulaire ci-dessus.</p>
      </div>
    )
  }

  const ligne = (c: Course, mode: 'todo' | 'next' | 'past') => {
    const s = mode === 'next' ? { label: 'Planifiée', tone: '' } : status(c)
    const titre = c.sujet?.trim() ? c.sujet.trim()[0].toUpperCase() + c.sujet.trim().slice(1) : `Séance de ${mission.matiere}`
    const absent = c.status === 'absence_eleve'
    return (
      <li key={c.id} className={`sl-item ${mode}${absent ? ' abs' : ''}`}>
        <button type="button" className="sl-main" onClick={() => onDetail(c)} aria-label={`${titre}, ${new Date(c.date_heure_debut).toLocaleDateString('fr-FR', { dateStyle: 'full' })} — voir la fiche`}>
          <span className="sl-date" aria-hidden="true">
            <small>{jourSemaine(c.date_heure_debut)}</small>
            <b>{new Date(c.date_heure_debut).getDate()}</b>
            <small>{new Date(c.date_heure_debut).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</small>
          </span>
          <span className="sl-txt">
            <b>{titre}</b>
            <small>
              <Icon name="clock" size={13} /> {h(c.date_heure_debut)}
              <i aria-hidden="true">·</i>{fmtDuree(c.duree_minutes)}
            </small>
          </span>
          {mode !== 'todo' && <span className={`sl-bd ${s.tone ?? ''}`}>{s.label}</span>}
          {mode !== 'todo' && <span className="sl-chev" aria-hidden="true"><Icon name="arrow" size={15} /></span>}
        </button>
        {mode === 'todo' && (
          <button type="button" className="ks-btn p sl-declare" onClick={() => onDeclarer(c)}>
            <Icon name="pen" size={15} /> Déclarer
          </button>
        )}
        {(c.motif_contestation || c.resolution_admin) && (
          <div className="sl-contest"><ContestResume c={c} role="enseignant" onDetail={() => onDetail(c)} /></div>
        )}
      </li>
    )
  }

  const groupe = (titre: string, n: number, ico: 'pen' | 'calendar' | 'clock', items: ReactNode, tone = '') => (
    <section className={`sl-group ${tone}`}>
      <h3><Icon name={ico} size={15} /> {titre} <span>{n}</span></h3>
      <ul>{items}</ul>
    </section>
  )

  return (
    <div className="sl">
      {aDeclarer.length > 0 && groupe('À déclarer', aDeclarer.length, 'pen', aDeclarer.map((c) => ligne(c, 'todo')), 'wn')}
      {aVenir.length > 0 && groupe('À venir', aVenir.length, 'calendar', aVenir.map((c) => ligne(c, 'next')))}
      {passees.length > 0 && groupe('Passées', passees.length, 'clock', <>
        {visibles.map((c) => ligne(c, 'past'))}
        {passees.length > PLIEES && (
          <li className="sl-more">
            <button type="button" onClick={() => setTout((v) => !v)} aria-expanded={tout}>
              {tout ? 'Afficher moins' : `Afficher les ${passees.length - PLIEES} plus anciennes`}
            </button>
          </li>
        )}
      </>)}
    </div>
  )
}
