import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import ContactConseiller from '../ContactConseiller'
import { BadgeCertifie } from '../Certifie'
import { Icon } from '../icons'
import { Loadable } from '../ui'
import { useEnseignant } from './useEnseignant'
import { useOrigines } from './useDistances'
import { DOCS_OBLIGATOIRES, getCoordonnees, getDemande, obligatoiresEnvoyes, listCourses, listMesDocuments, listMesPropositions, listMissions, listZones } from '../../lib/backend'
import type { PointCarte } from './EnsCarte'

// Leaflet n'est chargé que sur cette page
const EnsCarte = lazy(() => import('./EnsCarte'))
import { useSession } from '../../lib/session'
import { useApi } from '../../lib/useApi'
import { TYPES_CARTE_ENSEIGNANT, useDirect } from '../../lib/direct'
import '../space.css'
import './ens.css'
import './ens-carte.css'

const STATUT = {
  en_attente: { tone: 'wn', ico: 'clock' as const, title: 'Profil en attente de validation', text: 'Notre équipe vérifie votre dossier. Vous pourrez accepter des missions dès sa certification.' },
  valide: { tone: 'ok', ico: 'checkCircle' as const, title: 'Profil certifié', text: 'Vous êtes prêt à recevoir des propositions de mission.' },
  refuse: { tone: 'er', ico: 'ban' as const, title: 'Dossier refusé', text: 'Contactez l’équipe Skillway pour en savoir plus.' },
  suspendu: { tone: 'er', ico: 'ban' as const, title: 'Compte suspendu', text: 'Contactez l’équipe Skillway.' },
} as const

const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')
function quand(iso: string) {
  const d = new Date(iso), auj = new Date()
  const j = Math.round((new Date(d.toDateString()).getTime() - new Date(auj.toDateString()).getTime()) / 86_400_000)
  if (j === 0) return 'Aujourd’hui'
  if (j === 1) return 'Demain'
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s[0].toUpperCase() + s.slice(1)
}

// 3A — Tableau de bord : le statut de validation est le premier élément visible
export default function EnsHome() {
  const session = useSession()
  const ens = useEnseignant()
  const origines = useOrigines(ens.data?.id)
  const counts = useApi(async () => {
    const [props, missions, courses] = await Promise.all([
      listMesPropositions().catch(() => []),
      listMissions().catch(() => []),
      listCourses({ status: 'planifiee' }).catch(() => []),
    ])
    const prochaine = courses.filter((c) => !c.is_past).sort((a, b) => a.date_heure_debut.localeCompare(b.date_heure_debut))[0]
    const mission = prochaine ? missions.find((m) => m.id === prochaine.mission_id) : undefined
    return {
      propositions: props.filter((p) => p.statut === 'en_attente').length,
      missions: missions.filter((m) => m.status === 'active').length,
      aDeclarer: courses.filter((c) => c.is_past).length,
      aVenir: courses.filter((c) => !c.is_past).length,
      prochaine: prochaine ? { c: prochaine, matiere: mission?.matiere ?? prochaine.sujet ?? 'Séance', eleve: mission?.beneficiaire?.prenom ?? null } : null,
    }
  })
  // Carte : propositions en attente de confirmation + élèves des missions actives (cours en présentiel)
  const carte = useApi(async () => {
    const [props, missions] = await Promise.all([listMesPropositions().catch(() => []), listMissions().catch(() => [])])
    const points: PointCarte[] = []
    let enLigne = 0
    for (const p of props.filter((x) => x.statut === 'en_attente' || x.statut === 'option_posee')) {
      if (p.demande.modalite === 'en_ligne') { enLigne++; continue }
      points.push({
        cle: `p${p.id}`, type: 'proposition', lien: '/enseignant/propositions',
        titre: `${p.demande.matiere} · ${p.demande.prenom_eleve}`,
        detail: `${p.demande.classe_niveau} · ${p.statut === 'option_posee' ? 'accord donné, en attente de l’équipe' : 'réponse attendue'}`,
        lieu: { ville: p.demande.localisation_ville, quartier: p.demande.localisation_quartier },
      })
    }
    const actives = missions.filter((m) => m.status === 'active')
    const demandes = await Promise.all(actives.map((m) => (m.demande_cours_id ? getDemande(m.demande_cours_id).catch(() => null) : Promise.resolve(null))))
    actives.forEach((m, i) => {
      const d = demandes[i]
      if (!d || d.modalite === 'en_ligne') { enLigne++; return }
      const eleve = m.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}` : m.titre
      points.push({
        cle: `m${m.id}`, type: 'eleve', lien: '/enseignant/seance', titre: eleve,
        detail: `${m.matiere}${m.beneficiaire?.classe_niveau ? ` · ${m.beneficiaire.classe_niveau}` : ''}`,
        lieu: { ville: d.localisation_ville, arrondissement: d.commune_arrondissement, quartier: d.localisation_quartier },
      })
    })
    return { points, enLigne, nbProps: points.filter((x) => x.type === 'proposition').length, nbEleves: points.filter((x) => x.type === 'eleve').length }
  })
  // Carte et compteurs synchronisés avec la base : notifications temps réel + rafraîchissement régulier
  const majCarte = useDirect(() => Promise.all([carte.refresh(), counts.refresh()]), { types: TYPES_CARTE_ENSEIGNANT })
  const dossier = useApi(async () => {
    const id = ens.data?.id
    const [zones, coord, docs] = await Promise.all([
      id ? listZones(id).catch(() => []) : Promise.resolve([]),
      getCoordonnees().catch(() => null),
      listMesDocuments().catch(() => []),
    ])
    return { zones: zones.length, momo: Boolean(coord), docs: obligatoiresEnvoyes(docs) }
  }, [ens.data?.id])

  const code = ens.data?.statut_validation ?? 'en_attente'
  const statut = STATUT[code]
  const certifie = code === 'valide'
  const prenom = session?.user.first_name?.trim() || ''
  const c = counts.data
  const checklist = dossier.data ? [
    { done: dossier.data.zones > 0, ico: 'pin' as const, label: 'Zones d’intervention', hint: dossier.data.zones > 0 ? `${dossier.data.zones} zone${dossier.data.zones > 1 ? 's' : ''} renseignée${dossier.data.zones > 1 ? 's' : ''}` : 'Où pouvez-vous vous déplacer ?' },
    { done: dossier.data.momo, ico: 'mobile' as const, label: 'Numéro Mobile Money', hint: dossier.data.momo ? 'Prêt à recevoir vos rémunérations' : 'Pour recevoir vos rémunérations' },
    { done: dossier.data.docs >= DOCS_OBLIGATOIRES.length, ico: 'idcard' as const, label: 'Documents obligatoires', hint: `${dossier.data.docs}/${DOCS_OBLIGATOIRES.length} envoyés · pièce d’identité, CV et diplôme` },
  ] : []
  const nbDone = checklist.filter((x) => x.done).length
  const complet = checklist.length > 0 && nbDone === checklist.length

  // Actions qui attendent l'enseignant, par ordre d'urgence
  const todos: { to: string; ico: 'pen' | 'inbox' | 'folder'; titre: string; texte: string; tone: 'wn' | 'ac' }[] = []
  if (certifie && (c?.aDeclarer ?? 0) > 0) todos.push({ to: '/enseignant/seance', ico: 'pen', tone: 'wn', titre: `${c!.aDeclarer} séance${c!.aDeclarer > 1 ? 's' : ''} à déclarer`, texte: 'Envoyez le compte rendu pour être rémunéré.' })
  if (certifie && (c?.propositions ?? 0) > 0) todos.push({ to: '/enseignant/propositions', ico: 'inbox', tone: 'ac', titre: `${c!.propositions} proposition${c!.propositions > 1 ? 's' : ''} de mission`, texte: 'Répondez avant l’expiration de l’offre.' })
  if (checklist.length > 0 && !complet) todos.push({ to: '/enseignant/dossier', ico: 'folder', tone: 'ac', titre: 'Dossier à compléter', texte: `${checklist.length - nbDone} élément${checklist.length - nbDone > 1 ? 's' : ''} manquant${checklist.length - nbDone > 1 ? 's' : ''} : ${checklist.filter((x) => !x.done).map((x) => x.label.toLowerCase()).join(', ')}.` })

  return (
    <AppShell>
      <PageHero eyebrow="Espace enseignant" title={<>Bonjour{prenom ? ` ${prenom}` : ''}{ens.data && certifie && <BadgeCertifie label size={26} className="eh-cert" />}</>}
        text="Retrouvez vos propositions, vos séances et vos rémunérations."
      />

      <Loadable loading={ens.loading} error={ens.error} onRetry={ens.reload}>
        {!certifie && (
          <div className={`eh-status ${statut.tone}`}>
            <span className="eh-status-ico" aria-hidden="true"><Icon name={statut.ico} size={22} /></span>
            <div>
              <b>{statut.title}</b>
              <p>{statut.text}</p>
              {ens.data?.motif_statut_validation && <p><b>Motif :</b> {ens.data.motif_statut_validation}</p>}
            </div>
          </div>
        )}

        <div className="eh-grid">
          <div className="eh-main">
            <section className="eh-panel" aria-labelledby="eh-todo-t">
              <h2 id="eh-todo-t" className="eh-h">À faire</h2>
              {counts.loading && !c ? <p className="eh-empty">Chargement…</p> : todos.length === 0 ? (
                <p className="eh-empty"><span className="eh-empty-ico" aria-hidden="true"><Icon name="check" size={16} /></span> Tout est à jour. Rien ne vous attend pour l’instant.</p>
              ) : (
                <ul className="eh-todos">
                  {todos.map((t) => (
                    <li key={t.to + t.titre}>
                      <Link to={t.to} className={`eh-todo ${t.tone}`}>
                        <span className="eh-todo-ico" aria-hidden="true"><Icon name={t.ico} size={17} /></span>
                        <span className="eh-todo-txt"><b>{t.titre}</b><small>{t.texte}</small></span>
                        <span className="eh-go" aria-hidden="true"><Icon name="arrow" size={16} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {certifie && (
              <section className="eh-panel" aria-labelledby="eh-next-t">
                <div className="eh-panel-head">
                  <h2 id="eh-next-t" className="eh-h">Prochaine séance</h2>
                  {(c?.aVenir ?? 0) > 1 && <Link to="/enseignant/seance" className="eh-more">{c!.aVenir} à venir <Icon name="arrow" size={14} /></Link>}
                </div>
                {c?.prochaine ? (
                  <Link to="/enseignant/seance" className="eh-next">
                    <span className="eh-next-date" aria-hidden="true">
                      <small>{new Date(c.prochaine.c.date_heure_debut).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</small>
                      <b>{new Date(c.prochaine.c.date_heure_debut).getDate()}</b>
                    </span>
                    <span className="eh-next-txt">
                      <b>{c.prochaine.matiere}{c.prochaine.eleve ? <> · avec {c.prochaine.eleve}</> : null}</b>
                      <small>{quand(c.prochaine.c.date_heure_debut)}, {heure(c.prochaine.c.date_heure_debut)} – {heure(c.prochaine.c.date_heure_fin)}</small>
                    </span>
                    <span className="eh-go" aria-hidden="true"><Icon name="arrow" size={16} /></span>
                  </Link>
                ) : (
                  <p className="eh-empty"><span className="eh-empty-ico mu" aria-hidden="true"><Icon name="calendar" size={16} /></span> Aucune séance planifiée. Planifiez la suivante depuis l’onglet Séance.</p>
                )}
              </section>
            )}

            {certifie && (
              <section className="eh-panel" aria-labelledby="eh-map-t">
                <div className="eh-panel-head">
                  <h2 id="eh-map-t" className="eh-h">Ma carte</h2>
                  <ul className="ec-legend" aria-label="Légende">
                    <li><span className="ec-pin prop" aria-hidden="true" /> Propositions en attente <b>{carte.data?.nbProps ?? '…'}</b></li>
                    <li><span className="ec-pin eleve" aria-hidden="true" /> Élèves actuels <b>{carte.data?.nbEleves ?? '…'}</b></li>
                    {origines.length > 0 && <li><span className="ec-pin zone" aria-hidden="true" /> Mes zones</li>}
                    <li className="ec-direct" title={majCarte ? `Mis à jour à ${majCarte.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Synchronisée avec vos propositions et missions'}><i aria-hidden="true" /> En direct</li>
                  </ul>
                </div>
                {carte.data && carte.data.points.length === 0 ? (
                  <p className="eh-empty"><span className="eh-empty-ico mu" aria-hidden="true"><Icon name="pin" size={16} /></span> Aucun cours à domicile pour l’instant : vos élèves et propositions apparaîtront ici.</p>
                ) : (
                  <Suspense fallback={<div className="ec-map" aria-busy="true" />}>
                    {carte.data && <EnsCarte points={carte.data.points} origines={origines} />}
                  </Suspense>
                )}
                {(carte.data?.enLigne ?? 0) > 0 && <p className="ec-online">+ {carte.data!.enLigne} cours en ligne (sans adresse, non affichés sur la carte).</p>}
              </section>
            )}

            <div className="eh-stats">
              <StatLink enabled={certifie} to="/enseignant/propositions" ico="inbox" value={c?.propositions ?? '…'} label="Propositions en attente" tone={(c?.propositions ?? 0) > 0 ? 'wn' : undefined} />
              <StatLink enabled={certifie} to="/enseignant/seance" ico="book" value={c?.missions ?? '…'} label="Missions actives" />
              <StatLink enabled={certifie} to="/enseignant/seance" ico="pen" value={c?.aDeclarer ?? '…'} label="Séances à déclarer" tone={(c?.aDeclarer ?? 0) > 0 ? 'wn' : undefined} />
            </div>
          </div>

          <aside className="eh-side">
            {checklist.length > 0 && (
              <section className="eh-panel eh-dossier" aria-labelledby="eh-dos-t">
                <div className="eh-panel-head">
                  <h2 id="eh-dos-t" className="eh-h">Mon dossier</h2>
                  <span className={`eh-count ${complet ? 'ok' : ''}`}>{nbDone}/{checklist.length}</span>
                </div>
                <div className="eh-meter" role="progressbar" aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={nbDone} aria-label="Dossier complété">
                  {checklist.map((x) => <i key={x.label} className={x.done ? 'on' : ''} />)}
                </div>
                <ul className="eh-steps">
                  {checklist.map((x) => (
                    <li key={x.label} className={x.done ? 'done' : ''}>
                      <span className="eh-step-ico" aria-hidden="true">{x.done ? <Icon name="check" size={13} /> : <Icon name={x.ico} size={14} />}</span>
                      <span><b>{x.label}</b><small>{x.hint}</small></span>
                      <span className="eh-sr">{x.done ? '(fait)' : '(à faire)'}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/enseignant/dossier" className={`ks-btn ${complet ? '' : 'p'} eh-dos-btn`}>{complet ? 'Voir mon dossier' : 'Compléter mon dossier'}</Link>
              </section>
            )}

            <nav className="eh-panel eh-links" aria-label="Raccourcis">
              <Link to="/enseignant/gains"><Icon name="wallet" size={16} /> Mes gains <span className="eh-go" aria-hidden="true"><Icon name="arrow" size={14} /></span></Link>
              <Link to="/enseignant/historique"><Icon name="clock" size={16} /> Historique des séances <span className="eh-go" aria-hidden="true"><Icon name="arrow" size={14} /></span></Link>
              <ContactConseiller className="" />
            </nav>
          </aside>
        </div>
      </Loadable>
    </AppShell>
  )
}

function StatLink({ enabled, to, ico, value, label, tone }: { enabled: boolean; to: string; ico: 'inbox' | 'book' | 'pen'; value: number | string; label: string; tone?: 'wn' }) {
  const body = <><span className="eh-stat-l"><Icon name={ico} size={14} /> {label}</span><b>{value}</b></>
  return enabled
    ? <Link to={to} className={`eh-stat ${tone ?? ''}`}>{body}</Link>
    : <div className="eh-stat is-off" title="Disponible après la certification de votre profil">{body}</div>
}
