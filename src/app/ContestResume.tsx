import { Icon } from './icons'
import type { Course } from '../lib/backend'
import './contest.css'

// Résumé compact d'une séance contestée : un titre (état + part retenue) et la décision sur une ligne.
// Le motif complet et la décision entière sont dans la fiche de séance (bouton « Voir le détail »).
// pourcentage_facturation : part facturée à la famille et rémunérée à l'enseignant (0, 50, 100…)
function libellePart(pct: number, role: 'famille' | 'enseignant') {
  if (role === 'famille') return pct >= 100 ? 'Facturée en totalité' : pct <= 0 ? 'Non facturée' : `Facturée à ${pct} %`
  return pct >= 100 ? 'Rémunérée en totalité' : pct <= 0 ? 'Non rémunérée' : `Rémunérée à ${pct} %`
}

export default function ContestResume({ c, role, onDetail }: { c: Course; role: 'famille' | 'enseignant'; onDetail: () => void }) {
  if (!c.motif_contestation && !c.resolution_admin) return null
  const tranchee = !!c.resolution_admin
  const pct = c.pourcentage_facturation
  const partiel = pct != null && pct < 100
  return (
    <div className={`ct-res ${tranchee ? 'done' : 'open'}`}>
      <span className="ct-ico" aria-hidden="true"><Icon name={tranchee ? 'scale' : 'flag'} size={15} /></span>
      <div className="ct-main">
        <div className="ct-title">
          <b>{tranchee ? 'Contestation tranchée' : 'Contestation en cours d’examen'}</b>
          {tranchee && <span className={`ct-pill ${partiel ? 'part' : ''}`}>{libellePart(pct ?? 100, role)}</span>}
        </div>
        <p className="ct-line">
          {tranchee
            ? <><span>Décision :</span> {c.resolution_admin}</>
            : <><span>{role === 'famille' ? 'Votre motif :' : 'Motif de la famille :'}</span> {c.motif_contestation}</>}
        </p>
      </div>
      <button type="button" className="ct-more" onClick={onDetail}>
        Voir le détail <Icon name="arrow" size={14} />
      </button>
    </div>
  )
}
