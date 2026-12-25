import type { ReactNode } from 'react'
import { Icon } from '../icons'
import { Bd, type Status as BdStatus } from '../ui'
import ContestResume from '../ContestResume'
import { fmtDuree } from '../../lib/duree'
import { coursSupprimable, type Course, type Mission } from '../../lib/backend'
import './seances-liste.css'

type Status = { label: string; tone?: string }
const h = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')
const jourSemaine = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')

// Séances d'une mission encore à traiter : à déclarer, à venir.
// Les séances passées se consultent dans l'Historique, pas ici.
export default function SeancesListe({ seances, mission, status, onDeclarer, onDetail, onSupprimer }: {
  seances: Course[]; mission: Mission; status: (c: Course) => Status
  onDeclarer: (c: Course) => void; onDetail: (c: Course) => void; onSupprimer: (c: Course) => void
}) {
  const parDate = [...seances].sort((a, b) => a.date_heure_debut.localeCompare(b.date_heure_debut))
  const aDeclarer = parDate.filter((c) => c.status === 'planifiee' && c.is_past)
  const aVenir = parDate.filter((c) => c.status === 'planifiee' && !c.is_past)

  if (seances.length === 0) {
    return (
      <div className="sl-empty">
        <span aria-hidden="true"><Icon name="calendar" size={18} /></span>
        <p><b>Aucune séance pour l’instant</b>Planifiez la première avec le formulaire ci-dessus.</p>
      </div>
    )
  }

  // Que des séances passées : rien à faire ici, la section disparaît
  if (aDeclarer.length === 0 && aVenir.length === 0) return null

  const ligne = (c: Course, mode: 'todo' | 'next') => {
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
          {mode !== 'todo' && <Bd s={s as BdStatus} />}
        </button>
        {mode === 'todo' && (
          <button type="button" className="ks-btn p sl-declare" onClick={() => onDeclarer(c)}>
            <Icon name="pen" size={15} /> Déclarer
          </button>
        )}
        {mode === 'next' && (coursSupprimable(c) ? (
          <button type="button" className="ks-btn sm er sl-suppr" onClick={() => onSupprimer(c)}><Icon name="trash" size={14} /> Supprimer</button>
        ) : (
          <small className="sl-verrou"><Icon name="lock" size={13} /> Moins de 2 h avant le cours : suppression impossible</small>
        ))}
        {(c.motif_contestation || c.resolution_admin) && (
          <div className="sl-contest"><ContestResume c={c} role="enseignant" onDetail={() => onDetail(c)} /></div>
        )}
      </li>
    )
  }

  const groupe = (titre: string, n: number, ico: 'pen' | 'calendar', items: ReactNode, tone = '') => (
    <section className={`sl-group ${tone}`}>
      <h3><Icon name={ico} size={15} /> {titre} <span>{n}</span></h3>
      <ul>{items}</ul>
    </section>
  )

  return (
    <div className="sl">
      <h2>Séances</h2>
      {aDeclarer.length > 0 && groupe('À déclarer', aDeclarer.length, 'pen', aDeclarer.map((c) => ligne(c, 'todo')), 'wn')}
      {aVenir.length > 0 && groupe('À venir', aVenir.length, 'calendar', aVenir.map((c) => ligne(c, 'next')))}
    </div>
  )
}
