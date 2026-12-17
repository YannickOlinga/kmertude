import { useState } from 'react'
import { Loadable } from './ui'
import { dateFr, listComptesRendus, type CompteRendu } from '../lib/backend'
import { useApi } from '../lib/useApi'

// Rapports (comptes rendus) de l'enseignant pour une mission, du plus récent au plus ancien.
// Le serveur cloisonne : la famille ne voit que les rapports qui lui sont destinés.
const CHAMPS: [keyof CompteRendu, string, string?][] = [
  ['notions_abordees', 'Notions abordées'],
  ['progres_eleve', 'Progrès de l’élève', 'ok'],
  ['points_forts', 'Points forts', 'ok'],
  ['points_blocage', 'Points de blocage', 'wn'],
  ['points_amelioration', 'À améliorer', 'wn'],
  ['exercices_recommandes', 'Exercices recommandés'],
  ['recommandations', 'Recommandations'],
  ['remarques_parents', 'Message aux parents', 'ok'],
]

export function RapportItem({ r }: { r: CompteRendu }) {
  const [open, setOpen] = useState(false)
  const champs = CHAMPS.filter(([k]) => r[k])
  return (
    <li className={`mr-item ${open ? 'open' : ''}`}>
      <button type="button" className="mr-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <b>{r.titre || 'Compte rendu de séance'}</b>
          <small>{dateFr(r.date_soumission ?? r.created_at)}{r.niveau_assimilation ? ` · assimilation : ${r.niveau_assimilation}` : ''}</small>
        </span>
        <span className={`su-chev ${open ? 'on' : ''}`} aria-hidden="true">›</span>
      </button>
      {!open && r.contenu && <p className="mr-extrait">{r.contenu}</p>}
      {open && (
        <div className="mr-body">
          {r.contenu && <p>{r.contenu}</p>}
          {champs.length > 0 && (
            <dl>
              {champs.map(([k, l, tone]) => <div key={k} className={tone}><dt>{l}</dt><dd>{String(r[k])}</dd></div>)}
            </dl>
          )}
        </div>
      )}
    </li>
  )
}

export default function MissionRapports({ missionId, limite }: { missionId: number; limite?: number }) {
  const data = useApi(async () => (await listComptesRendus({ mission_id: missionId }))
    .sort((a, b) => (b.date_soumission ?? b.created_at).localeCompare(a.date_soumission ?? a.created_at)), [missionId])
  const [tout, setTout] = useState(false)
  const list = data.data ?? []
  const shown = limite && !tout ? list.slice(0, limite) : list
  return (
    <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={list.length === 0}
      emptyText="Aucun rapport pour l’instant : ils apparaissent après chaque séance déclarée par l’enseignant.">
      <ol className="mr-list">{shown.map((r) => <RapportItem key={r.id} r={r} />)}</ol>
      {limite && list.length > limite && (
        <button type="button" className="cd-link mr-more" onClick={() => setTout(!tout)}>
          {tout ? 'Afficher moins' : `Voir les ${list.length} rapports`}
        </button>
      )}
    </Loadable>
  )
}
