// Espace famille › Missions : suivi des demandes de cours (recherche, filtre d'état, tri, détail, annulation).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../icons'
import { Bd, CarteAjout, Loadable } from '../ui'
import {
  DEMANDE_STATUT, MODALITE_LABEL, annulerDemande, dateFr, demandeModifiable, fcfa, listBeneficiaires, listDemandes,
  type Beneficiaire, type DemandeCours, type DemandeStatut,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import DemandeDetail from './DemandeDetail'
import '../space.css'

const PROGRESS: DemandeStatut[] = ['soumise', 'en_cours_traitement', 'proposee', 'affectee']
const PROGRESS_LABEL = ['Envoyée', 'Qualifiée', 'Enseignant proposé', 'Affectée']

type Tri = 'recentes' | 'anciennes' | 'avancement' | 'eleve' | 'matiere'
const TRIS: [Tri, string][] = [['recentes', 'Plus récentes'], ['anciennes', 'Plus anciennes'], ['avancement', 'Avancement'], ['eleve', 'Par élève'], ['matiere', 'Par matière']]
type Etat = 'toutes' | 'en_cours' | 'affectee' | 'fermees'
const ETATS: [Etat, string][] = [['toutes', 'Tous les états'], ['en_cours', 'En cours'], ['affectee', 'Enseignant affecté'], ['fermees', 'Annulées / clôturées']]
const etatDe = (d: DemandeCours): Etat => (d.statut === 'affectee' ? 'affectee' : d.statut === 'annulee' || d.statut === 'cloturee' ? 'fermees' : 'en_cours')
const sansAccents = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
// Ordre d'avancement : les demandes à suivre d'abord, les fermées à la fin
const RANG: Record<DemandeStatut, number> = { proposee: 0, en_cours_traitement: 1, soumise: 2, affectee: 3, cloturee: 4, annulee: 5 }

export default function MesDemandes({ nouvelle }: { nouvelle?: number }) {
  const data = useApi(async () => {
    const [demandes, benefs] = await Promise.all([listDemandes(), listBeneficiaires().catch(() => [] as Beneficiaire[])])
    return { demandes, benefs }
  })
  const [q, setQ] = useState('')
  const [tri, setTri] = useState<Tri>('recentes')
  const [etat, setEtat] = useState<Etat>('toutes')
  const [ouverte, setOuverte] = useState<DemandeCours | null>(null)

  const demandes = data.data?.demandes ?? []
  const benefs = data.data?.benefs ?? []
  const nomEleve = (d: DemandeCours) => {
    const e = benefs.find((b) => b.id === d.beneficiaire_id)
    return e ? (e.user_id != null ? 'Moi-même' : e.prenom) : ''
  }
  const recherche = sansAccents(q.trim())
  const listees = demandes
    .filter((d) => etat === 'toutes' || etatDe(d) === etat)
    .filter((d) => !recherche || [
      `d-${d.id}`, d.matiere, d.niveau, nomEleve(d), d.localisation_quartier, d.localisation_ville, MODALITE_LABEL[d.modalite], DEMANDE_STATUT[d.statut].label, d.objectifs ?? '',
    ].some((t) => sansAccents(t).includes(recherche)))
    .sort((a, b) => {
      const recent = b.date_soumission.localeCompare(a.date_soumission)
      if (tri === 'anciennes') return -recent
      if (tri === 'avancement') return RANG[a.statut] - RANG[b.statut] || recent
      if (tri === 'eleve') return nomEleve(a).localeCompare(nomEleve(b), 'fr') || recent
      if (tri === 'matiere') return a.matiere.localeCompare(b.matiere, 'fr') || recent
      return recent
    })
  const filtresActifs = recherche !== '' || etat !== 'toutes'

  const cancel = async (id: number) => {
    if (!window.confirm('Annuler cette demande ?')) return
    try { await annulerDemande(id); await data.reload() } catch (err) { window.alert(errorMessage(err)) }
  }

  return (
    <section className="md" id="demandes" aria-labelledby="md-titre">
      <div className="ch-head md-head">
        <h2 id="md-titre">Mes demandes{demandes.length > 0 && <span className="cd-count">{filtresActifs ? `${listees.length} / ${demandes.length}` : demandes.length}</span>}</h2>
        <Link to="/client/demande" className="ks-sm">Nouvelle demande →</Link>
      </div>
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        {demandes.length === 0 && <p className="ks-mu ks-sm">Vos demandes apparaîtront ici avec leur avancement.</p>}
        {demandes.length > 1 && (
          <div className="cd-tools md-tools">
            <label className="cd-search">
              <Icon name="search" size={15} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Matière, élève, quartier, D-12…" aria-label="Rechercher une demande" />
            </label>
            <div className="cd-tools-row">
              <select className="ks-input" value={etat} onChange={(e) => setEtat(e.target.value as Etat)} aria-label="Filtrer par état">
                {ETATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <select className="ks-input" value={tri} onChange={(e) => setTri(e.target.value as Tri)} aria-label="Trier">
                {TRIS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
          </div>
        )}
        {demandes.length > 0 && listees.length === 0 && (
          <p className="ks-mu ks-sm cd-none">
            Aucune demande ne correspond. <button type="button" className="cd-link" onClick={() => { setQ(''); setEtat('toutes') }}>Effacer les filtres</button>
          </p>
        )}
        <div className="ks-cards md-grid">
          {demandes.length > 0 && <CarteAjout titre="Nouvelle demande" texte="Demander un cours pour un de vos élèves" to="/client/demande" />}
          {listees.map((d) => {
            const step = PROGRESS.indexOf(d.statut)
            return (
              <article key={d.id} className={`ks-card ks-tile cd-dem ${d.id === nouvelle ? 'cd-new' : ''}`}>
                <div className="ks-sp">
                  <b>{d.matiere}{d.id === nouvelle && <em className="cd-new-tag">Nouvelle</em>}</b>
                  <Bd s={DEMANDE_STATUT[d.statut]} />
                </div>
                <div className="ks-mu ks-sm">
                  {nomEleve(d) ? `${nomEleve(d)} · ` : ''}{d.niveau} · {MODALITE_LABEL[d.modalite]} · {d.localisation_quartier}, {d.localisation_ville}
                </div>
                {step >= 0 && (
                  <ol className="cd-progress" aria-label="Avancement">
                    {PROGRESS_LABEL.map((l, i) => <li key={l} className={i <= step ? 'on' : ''} title={l} />)}
                  </ol>
                )}
                <div className="ks-sp ks-sm">
                  <span className="ks-mu">D-{d.id} · envoyée le {dateFr(d.date_soumission)}</span>
                  {d.tarif_horaire_client ? <b>{fcfa(d.tarif_horaire_client)}/h</b> : null}
                </div>
                <div className="cd-dem-acts ks-tile-acts">
                  <button type="button" className="cd-link" onClick={() => setOuverte(d)}>
                    <Icon name="eye" size={14} /> {demandeModifiable(d) ? 'Voir / modifier' : 'Voir le détail'}
                  </button>
                  {['soumise', 'en_cours_traitement'].includes(d.statut) && (
                    <button type="button" className="cd-cancel" onClick={() => cancel(d.id)}><Icon name="x" size={14} /> Annuler</button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </Loadable>
      {ouverte && (
        <DemandeDetail demande={ouverte} eleve={benefs.find((b) => b.id === ouverte.beneficiaire_id)}
          onClose={() => setOuverte(null)} onSaved={() => { void data.reload() }} />
      )}
    </section>
  )
}
