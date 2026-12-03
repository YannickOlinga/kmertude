import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../icons'
import { Modal, Msg } from '../ui'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import { deleteBeneficiaire, reactiverBeneficiaire, type Beneficiaire, type DemandeCours, type Mission } from '../../lib/backend'
import { errorMessage } from '../../lib/useApi'
import './gestion-eleves.css'

// Demandes encore ouvertes : retirer l'élève les laisserait sans objet
const DEMANDES_OUVERTES = ['soumise', 'en_cours_traitement', 'proposee']
const nomDe = (b: Beneficiaire) => (b.user_id != null ? 'votre profil apprenant' : b.prenom)

/* ---------- Menu « ⋯ » d'une carte élève ---------- */
export function EleveMenu({ b, onEdit, onRetirer }: { b: Beneficiaire; onEdit: () => void; onRetirer: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const choisir = (f: () => void) => () => { setOpen(false); f() }
  return (
    <div className="ge-menu" ref={ref}>
      <button type="button" className="ge-trigger" aria-haspopup="menu" aria-expanded={open}
        aria-label={`Gérer la fiche de ${b.prenom}`} title="Gérer" onClick={() => setOpen((v) => !v)}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor" /><circle cx="12" cy="12" r="1.7" fill="currentColor" /><circle cx="19" cy="12" r="1.7" fill="currentColor" /></svg>
      </button>
      {open && (
        <div className="ge-pop" role="menu">
          <button type="button" role="menuitem" onClick={choisir(onEdit)}><Icon name="pen" size={15} /> Modifier la fiche</button>
          <Link role="menuitem" to={`/client/progression?eleve=${b.id}`}><Icon name="trend" size={15} /> Voir la progression</Link>
          <Link role="menuitem" to="/client/historique"><Icon name="clock" size={15} /> Historique des séances</Link>
          <hr />
          <button type="button" role="menuitem" className="danger" onClick={choisir(onRetirer)}>
            <Icon name="trash" size={15} /> {b.user_id != null ? 'Retirer mon profil apprenant' : 'Retirer cet élève'}
          </button>
        </div>
      )}
    </div>
  )
}

/* ---------- Confirmation de retrait (bloquée si un cours ou une demande est en cours) ---------- */
export function RetirerEleve({ b, missions, demandes, onClose, onDone }: {
  b: Beneficiaire; missions: Mission[]; demandes: DemandeCours[]; onClose: () => void; onDone: (b: Beneficiaire) => void
}) {
  const actives = missions.filter((m) => m.beneficiaire_id === b.id && (m.status === 'active' || m.status === 'paused'))
  const ouvertes = demandes.filter((d) => d.beneficiaire_id === b.id && DEMANDES_OUVERTES.includes(d.statut))
  const bloque = actives.length + ouvertes.length > 0
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const retirer = async () => {
    setBusy(true); setErr('')
    try { await deleteBeneficiaire(b.id); onDone(b) } catch (x) { setErr(errorMessage(x)); setBusy(false) }
  }

  return (
    <Modal title={b.user_id != null ? 'Retirer mon profil apprenant' : `Retirer ${b.prenom} ?`} onClose={onClose}>
      <div className="ge-who">
        <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={40} />
        <div><b>{b.nom_complet}</b><span>{[b.classe_niveau, b.etablissement_scolaire].filter(Boolean).join(' · ')}</span></div>
      </div>

      {bloque ? (
        <>
          <div className="ge-block" role="alert">
            <b>Impossible pour l’instant</b>
            <p>Des cours sont encore en cours pour {nomDe(b)} :</p>
            <ul>
              {actives.map((m) => <li key={`m${m.id}`}><Icon name="book" size={14} /> Cours de {m.matiere} {m.status === 'paused' ? '(en pause)' : 'en cours'}</li>)}
              {ouvertes.map((d) => <li key={`d${d.id}`}><Icon name="inbox" size={14} /> Demande de {d.matiere} en traitement</li>)}
            </ul>
            <p>Pour arrêter un cours ou annuler une demande, écrivez à votre conseiller : il s’occupe de la clôture et de la facturation.</p>
          </div>
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={onClose}>Fermer</button>
            <Link to="/messages" className="ks-btn p"><Icon name="chat" size={15} /> Écrire à mon conseiller</Link>
          </div>
        </>
      ) : (
        <>
          <ul className="ge-facts">
            <li><Icon name="ban" size={15} /> {b.user_id != null ? 'Vous ne pourrez plus demander de cours pour vous-même.' : `Plus aucune demande de cours ne pourra être faite pour ${b.prenom}.`}</li>
            <li><Icon name="lock" size={15} /> L’historique est conservé : séances, comptes rendus, factures.</li>
            <li><Icon name="refresh" size={15} /> Vous pourrez rétablir la fiche à tout moment depuis « Élèves retirés ».</li>
          </ul>
          <Msg error={err} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={onClose}>Annuler</button>
            <button type="button" className="ks-btn ge-danger" disabled={busy} onClick={retirer}>
              <Icon name="trash" size={15} /> {busy ? 'Retrait…' : 'Retirer'}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}

/* ---------- Élèves retirés (repliable) ---------- */
export function ElevesRetires({ list, onRestored }: { list: Beneficiaire[]; onRestored: (b: Beneficiaire) => void }) {
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')
  if (list.length === 0) return null
  const retablir = async (b: Beneficiaire) => {
    setBusy(b.id); setErr('')
    try { await reactiverBeneficiaire(b.id); onRestored(b) } catch (x) { setErr(errorMessage(x)) } finally { setBusy(null) }
  }
  return (
    <details className="ge-arch">
      <summary>
        <Icon name="folder" size={15} /> Élèves retirés <span>{list.length}</span>
        <svg className="ge-chev" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <ul>
        {list.map((b) => (
          <li key={b.id}>
            <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={32} className="ge-off" />
            <div><b>{b.user_id != null ? `${b.nom_complet} (moi)` : b.nom_complet}</b><span>{b.classe_niveau}</span></div>
            <button type="button" className="ks-btn sm" disabled={busy === b.id} onClick={() => retablir(b)}>
              <Icon name="refresh" size={14} /> {busy === b.id ? 'Rétablissement…' : 'Rétablir'}
            </button>
          </li>
        ))}
      </ul>
      <Msg error={err} />
    </details>
  )
}

/* ---------- Message après retrait, avec annulation ---------- */
export function RetraitToast({ b, onUndo, onClose }: { b: Beneficiaire; onUndo: () => void; onClose: () => void }) {
  useEffect(() => { const t = window.setTimeout(onClose, 8000); return () => window.clearTimeout(t) }, [b.id, onClose])
  return (
    <div className="ge-toast" role="status">
      <Icon name="check" size={16} />
      <span>{b.user_id != null ? 'Profil apprenant retiré.' : `${b.prenom} a été retiré(e) de vos élèves.`}</span>
      <button type="button" onClick={onUndo}>Annuler</button>
    </div>
  )
}
