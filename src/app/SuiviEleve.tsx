import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AppShell from './AppShell'
import PageHero from './PageHero'
import { Icon } from './icons'
import { EleveAvatar } from './EleveAvatar'
import { avatarDe, graineDe } from '../lib/avatarEleve'
import { Loadable } from './ui'
import { ChartCard, LineChart, RankedBars, type Serie } from './charts/Charts'
import { listBeneficiaires, type Mission } from '../lib/backend'
import { ASSIMILATION, ATTITUDE, libelle, loadProgression, type Evaluation } from '../lib/progression'
import { exporterCsv, exporterPdf } from '../lib/exportProgression'
import ExportMenu from './ExportMenu'
import { useSession } from '../lib/session'
import { useApi } from '../lib/useApi'
import './space.css'
import './charts/charts.css'
import './suivi.css'
import './history.css'

const ECHELLE_ASSIM = { max: 4, graduations: ASSIMILATION.map(([, l, v]) => [v, l] as [number, string]).reverse() }
const dateCourte = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '')
const dateLongue = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).replace('.', '')
const ton = (n: number | null) => (n == null ? '' : n >= 3.5 ? 'top' : n >= 2.5 ? 'ok' : n >= 1.5 ? 'mid' : 'low')
const TENDANCE = {
  hausse: { label: 'En progrès', icon: 'trend' as const, cls: 'up' },
  stable: { label: 'Stable', icon: 'back' as const, cls: 'eq' },
  baisse: { label: 'En baisse', icon: 'trend' as const, cls: 'down' },
}

function Niveau({ n, echelle }: { n: number | null; echelle: typeof ASSIMILATION }) {
  if (n == null) return <span className="su-lvl">—</span>
  return (
    <span className={`su-lvl ${ton(n)}`} title={`${libelle(echelle, n)} (${n}/4)`}>
      <span className="su-dots" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= Math.round(n) ? 'on' : ''} />)}</span>
      {libelle(echelle, n)}
    </span>
  )
}

function Seance({ e }: { e: Evaluation }) {
  const [open, setOpen] = useState(false)
  const details = Boolean(e.notions || e.blocages || e.exercices || e.message)
  return (
    <li className={`su-item ${e.absence ? 'abs' : ''}`}>
      <button type="button" className="su-item-main" onClick={() => details && setOpen(!open)} aria-expanded={details ? open : undefined} disabled={!details}>
        <span className="su-date"><b>{new Date(e.date).getDate()}</b><span>{new Date(e.date).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span></span>
        <span className="su-what">
          <b>{e.matiere}{e.absence && <em className="su-tag">Élève absent</em>}</b>
          <small>{e.notions ?? (e.absence ? 'Séance non réalisée' : 'Pas de compte rendu détaillé')}</small>
        </span>
        {!e.absence && (
          <span className="su-notes">
            <span><small>Assimilation</small><Niveau n={e.assimilation} echelle={ASSIMILATION} /></span>
            <span><small>Attitude</small><Niveau n={e.attitude} echelle={ATTITUDE} /></span>
          </span>
        )}
        {details && <span className={`su-chev ${open ? 'on' : ''}`} aria-hidden="true">›</span>}
      </button>
      {open && (
        <div className="su-details">
          <p className="ks-sm ks-mu">{dateLongue(e.date)}</p>
          {e.notions && <div><span>Notions abordées</span><p>{e.notions}</p></div>}
          {e.blocages && <div className="wn"><span>Points de blocage</span><p>{e.blocages}</p></div>}
          {e.exercices && <div><span>Exercices recommandés</span><p>{e.exercices}</p></div>}
          {e.message && <div className="ok"><span>Message de l’enseignant aux parents</span><p>{e.message}</p></div>}
        </div>
      )}
    </li>
  )
}

// Filtres de la liste des appréciations : type de séance, recherche, matière, mois
type FiltreSeance = 'toutes' | 'evaluees' | 'surveiller' | 'absences'
const FILTRES_SEANCE: [FiltreSeance, string, string][] = [
  ['toutes', 'Toutes', ''], ['evaluees', 'Évaluées', 'green'], ['surveiller', 'À surveiller', 'amber'], ['absences', 'Absences', 'gray'],
]
const evaluee = (e: Evaluation) => !e.absence && (e.assimilation != null || e.attitude != null)
const matchSeance = (e: Evaluation, f: FiltreSeance) =>
  f === 'toutes' ? true
    : f === 'evaluees' ? evaluee(e)
      : f === 'surveiller' ? !e.absence && ((e.assimilation != null && e.assimilation <= 2) || (e.attitude != null && e.attitude <= 2) || Boolean(e.blocages))
        : e.absence
const moisCle = (iso: string) => iso.slice(0, 7)
const moisLabel = (cle: string) => {
  const t = new Date(`${cle}-01T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const sansAccents = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function ListeSeances({ evaluations, missions }: { evaluations: Evaluation[]; missions: Mission[] }) {
  const [filtre, setFiltre] = useState<FiltreSeance>('toutes')
  const [mission, setMission] = useState('all')
  const [q, setQ] = useState('')
  const [matiere, setMatiere] = useState('all')
  const [mois, setMois] = useState('all')

  const recentes = [...evaluations].reverse()
  const matieres = [...new Set(recentes.map((e) => e.matiere))].sort((a, b) => a.localeCompare(b, 'fr'))
  const moisDispo = [...new Set(recentes.map((e) => moisCle(e.date)))]
  const terme = sansAccents(q.trim())
  const base = recentes
    .filter((e) => mission === 'all' || String(e.missionId) === mission)
    .filter((e) => matiere === 'all' || e.matiere === matiere)
    .filter((e) => mois === 'all' || moisCle(e.date) === mois)
    .filter((e) => !terme || sansAccents([e.matiere, e.notions, e.blocages, e.exercices, e.message].filter(Boolean).join(' ')).includes(terme))
  const shown = base.filter((e) => matchSeance(e, filtre))
  const nbFiltres = [mission !== 'all', matiere !== 'all', mois !== 'all', terme !== ''].filter(Boolean).length
  const reset = () => { setMission('all'); setMatiere('all'); setMois('all'); setQ('') }

  return (
    <section className="su-section">
      <h2>Appréciations séance par séance</h2>
      <div className="sh-bar su-bar">
        <div className="sh-filters" role="tablist" aria-label="Filtrer les séances">
          {FILTRES_SEANCE.map(([f, l, tone]) => {
            const n = base.filter((e) => matchSeance(e, f)).length
            return (
              <button key={f} type="button" role="tab" aria-selected={filtre === f}
                className={`sh-filter ${filtre === f ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setFiltre(f)}>
                {tone && <i className={`sh-dot ${tone}`} aria-hidden="true" />}
                <span>{l}</span>
                <em>{n}</em>
              </button>
            )
          })}
        </div>
        <div className="sh-tools">
          <label className="sh-search">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Rechercher une notion, un conseil…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher dans les appréciations" />
          </label>
          {missions.length > 0 && (
            <select className="ks-input sh-select" value={mission} onChange={(e) => setMission(e.target.value)} aria-label="Mission">
              <option value="all">Mission globale (toutes)</option>
              {missions.map((m) => <option key={m.id} value={m.id}>{m.matiere}{m.date_debut ? ` · depuis ${dateCourte(m.date_debut)}` : ''}</option>)}
            </select>
          )}
          {matieres.length > 1 && (
            <select className="ks-input sh-select" value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label="Matière">
              <option value="all">Toutes les matières</option>
              {matieres.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          )}
          {moisDispo.length > 1 && (
            <select className="ks-input sh-select" value={mois} onChange={(e) => setMois(e.target.value)} aria-label="Mois">
              <option value="all">Tous les mois</option>
              {moisDispo.map((m) => <option key={m} value={m}>{moisLabel(m)}</option>)}
            </select>
          )}
          {nbFiltres > 0 && <button type="button" className="sh-reset" onClick={reset}>Effacer les filtres ({nbFiltres})</button>}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="ks-mu ks-sm su-vide">Aucune séance ne correspond à ces filtres.</p>
      ) : (
        <ol className="su-list">
          {shown.map((e) => <Seance key={`${e.courseId ?? 'r'}-${e.missionId}-${e.date}`} e={e} />)}
        </ol>
      )}
    </section>
  )
}

// Suivi d'un élève : famille (/client/progression), enseignant (/enseignant/progression/:id), admin (/admin/beneficiaires/:id/progression)
export default function SuiviEleve() {
  const session = useSession()
  const role = session?.user.user_type ?? 'famille'
  const { beneficiaireId } = useParams()
  const [params, setParams] = useSearchParams()

  // Famille : choix parmi ses élèves
  const eleves = useApi(() => (role === 'famille' ? listBeneficiaires().then((l) => l.filter((b) => b.is_active)) : Promise.resolve([])), [role])
  const id = Number(beneficiaireId) || Number(params.get('eleve')) || eleves.data?.[0]?.id || null
  const data = useApi(() => (id ? loadProgression(id, role) : Promise.resolve(null)), [id, role])
  const p = data.data
  const r = p?.resume
  const notees = (p?.evaluations ?? []).filter((e) => !e.absence && (e.assimilation != null || e.attitude != null))
  const labels = notees.map((e) => dateLongue(e.date))
  const courts = notees.map((e) => dateCourte(e.date))
  const series: Serie[] = [
    { nom: 'Assimilation', valeurs: notees.map((e) => e.assimilation ?? NaN), couleur: 1 },
    { nom: 'Attitude', valeurs: notees.map((e) => e.attitude ?? NaN), couleur: 2 },
  ]
  const prenom = p?.eleve?.prenom ?? ''
  const retour = role === 'enseignant' ? '/enseignant/seance' : role === 'administrateur' ? (id ? `/admin/beneficiaires/${id}` : '/admin/beneficiaires') : '/client'

  return (
    <AppShell wide>
      <PageHero eyebrow={role === 'famille' ? 'Espace famille' : role === 'enseignant' ? 'Espace enseignant' : 'Back-office'}
        title={prenom ? `Progression de ${prenom}` : 'Progression'}
        text="Les appréciations de l’enseignant après chaque séance : niveau d’assimilation, attitude, notions travaillées et conseils."
        action={
          <div className="su-hero-acts">
            <ExportMenu className="ch-hero-cta" desactive={!p || p.resume.nbSeances === 0} raison="Rien à exporter pour l’instant" choix={p ? [
              { label: 'Bilan PDF', aide: 'Mis en page, à imprimer ou partager', icone: 'receipt', action: () => exporterPdf(p) },
              { label: 'Tableur (CSV)', aide: 'Une ligne par séance, pour Excel', icone: 'folder', action: () => exporterCsv(p) },
            ] : []} />
            {role !== 'famille' && <Link to={retour} className="ks-btn ch-hero-cta"><Icon name="back" size={16} /> Retour</Link>}
          </div>
        } />

      {role === 'famille' && (eleves.data?.length ?? 0) > 1 && (
        <div className="su-eleves" role="tablist" aria-label="Choisir l’élève">
          {eleves.data!.map((b) => {
            const on = b.id === id
            return (
              <button key={b.id} type="button" role="tab" aria-selected={on} className={`su-eleve${on ? ' on' : ''}`}
                onClick={() => setParams({ eleve: String(b.id) })}>
                <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={30} />
                <span>
                  <b>{b.user_id != null ? `${b.prenom} (moi)` : b.prenom}</b>
                  <small>{b.classe_niveau}</small>
                </span>
              </button>
            )
          })}
        </div>
      )}

      <Loadable loading={(eleves.loading && role === 'famille') || (data.loading && !p)} error={eleves.error || data.error} onRetry={data.reload}
        empty={!id} emptyText="Ajoutez d’abord un élève pour suivre sa progression.">
        {p && r && (
          <>
            {r.nbSeances === 0 ? (
              <div className="ks-card cp-empty">
                <span className="cp-empty-ico"><Icon name="trend" size={24} /></span>
                <b>Pas encore de séance évaluée</b>
                <p className="ks-mu ks-sm">La progression apparaît ici après les premières séances, dès que l’enseignant envoie son compte rendu.</p>
              </div>
            ) : (
              <>
                <div className="su-tiles">
                  <div className="viz-tile">
                    <span className="viz-tile-l">Assimilation moyenne</span>
                    <b className="viz-tile-v">{libelle(ASSIMILATION, r.assimilationMoy)}</b>
                    <span className="viz-tile-f"><small className="viz-delta eq">{r.assimilationMoy != null ? `${String(r.assimilationMoy).replace('.', ',')} / 4` : 'Non renseignée'}</small></span>
                  </div>
                  <div className="viz-tile">
                    <span className="viz-tile-l">Attitude moyenne</span>
                    <b className="viz-tile-v">{libelle(ATTITUDE, r.attitudeMoy)}</b>
                    <span className="viz-tile-f"><small className="viz-delta eq">{r.attitudeMoy != null ? `${String(r.attitudeMoy).replace('.', ',')} / 4` : 'Non renseignée'}</small></span>
                  </div>
                  <div className="viz-tile">
                    <span className="viz-tile-l">Tendance</span>
                    {r.tendance ? (
                      <b className={`viz-tile-v su-trend ${TENDANCE[r.tendance].cls}`}><Icon name={TENDANCE[r.tendance].icon} size={22} /> {TENDANCE[r.tendance].label}</b>
                    ) : <b className="viz-tile-v">—</b>}
                    <span className="viz-tile-f"><small className="viz-delta eq">{r.tendance ? '3 dernières séances vs 3 précédentes' : 'Disponible après 4 séances évaluées'}</small></span>
                  </div>
                  <div className="viz-tile">
                    <span className="viz-tile-l">Séances suivies</span>
                    <b className="viz-tile-v">{r.nbSeances}</b>
                    <span className="viz-tile-f"><small className="viz-delta eq">{String(r.heures).replace('.', ',')} h de cours · {r.nbEvaluees} évaluée{r.nbEvaluees > 1 ? 's' : ''}</small></span>
                  </div>
                </div>

                <div className="su-grid">
                  <ChartCard titre="Évolution au fil des séances" sousTitre="Appréciations de l’enseignant, de Insuffisant (1) à Excellent (4)"
                    series={series} labels={labels} formatTable={(n) => `${n} / 4`}
                    vide={notees.length === 0 ? 'Les comptes rendus ne contiennent pas encore d’appréciation.' : null}>
                    <LineChart series={series} labels={labels} labelsCourts={courts} echelle={ECHELLE_ASSIM} aire={false}
                      format={(n) => `${libelle(ASSIMILATION, n)} (${n}/4)`} hauteur={240} />
                  </ChartCard>
                  {r.parMatiere.length > 0 && (
                    <ChartCard titre="Par matière" sousTitre="Assimilation moyenne">
                      <RankedBars items={r.parMatiere.map((m) => ({ label: m.matiere, valeur: m.moyenne }))} format={(n) => `${String(n).replace('.', ',')} / 4`} />
                      <p className="ks-sm ks-mu su-note">{r.parMatiere.map((m) => `${m.matiere} : ${m.nb} séance${m.nb > 1 ? 's' : ''}`).join(' · ')}</p>
                    </ChartCard>
                  )}
                </div>

                {p.bilans.length > 0 && (
                  <section className="su-section">
                    <h2>Bilans périodiques</h2>
                    <div className="su-bilans">
                      {p.bilans.map((b) => (
                        <article key={b.id} className="ks-card su-bilan">
                          <div className="ks-sp">
                            <b>Bilan n°{b.numero_bilan}</b>
                            <span className="ks-sm ks-mu">{dateCourte(b.periode_debut)} → {dateCourte(b.periode_fin)} · {b.nombre_seances_realisees} séance(s), {b.heures_totales_realisees} h</span>
                          </div>
                          {b.synthese_progression && <p>{b.synthese_progression}</p>}
                          <dl>
                            {b.competences_acquises && <div className="ok"><dt>Compétences acquises</dt><dd>{b.competences_acquises}</dd></div>}
                            {b.points_vigilance && <div className="wn"><dt>Points de vigilance</dt><dd>{b.points_vigilance}</dd></div>}
                            {b.conseils_parents && <div><dt>Conseils aux parents</dt><dd>{b.conseils_parents}</dd></div>}
                            {b.objectifs_prochain_cycle && <div><dt>Objectifs suivants</dt><dd>{b.objectifs_prochain_cycle}</dd></div>}
                          </dl>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                <ListeSeances evaluations={p.evaluations} missions={p.missions} />
              </>
            )}
          </>
        )}
      </Loadable>
    </AppShell>
  )
}
