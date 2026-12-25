import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import AdminCarte from './AdminCarte'
import { Icon, type IconName } from '../icons'
import { Illu, Loadable } from '../ui'
import DossierReview from './DossierReview'
import MatieresTags from './MatieresTags'
import { enAttente, loadClients } from './clientsData'
import { actualiserATraiter } from '../../lib/aTraiter'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte } from '../../lib/avatarEleve'
import { dateFr, documentsRemplaces, fcfa, getSupervision, heuresRestantes, listCourses, listDemandesAdmin, listDocumentsEnseignant, listEnseignants, listPropositionsAdmin, type Enseignant } from '../../lib/backend'
import { LienEnseignant, LienEleve } from './Liens'
import AccordDecision, { type Decision } from './AccordDecision'
import { useAnnuaire } from './annuaire'
import { Bd } from '../ui'
import { useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'

type Kpi = { label: string; value: number; money?: boolean; icon: IconName; to?: string; alert?: boolean }

function KpiCard({ k }: { k: Kpi }) {
  const n = new Intl.NumberFormat('fr-FR').format(k.value).replace(/[\u00a0\u202f]/g, ' ')
  const body = (
    <>
      <span className="ad-kpi-ico"><Icon name={k.icon} /></span>
      <span className="ad-kpi-label">{k.label}</span>
      <p className="ad-kpi-value"><b>{n}</b>{k.money && <span>FCFA</span>}</p>
      {k.to && <span className="ad-kpi-go" aria-hidden="true">→</span>}
    </>
  )
  const cls = `ad-kpi ${k.alert ? 'alert' : ''}`
  if (!k.to) return <div className={cls}>{body}</div>
  return k.to.startsWith('#') ? <a href={k.to} className={cls}>{body}</a> : <Link to={k.to} className={cls}>{body}</Link>
}

const initiales = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

// 4A — Cockpit : 8 KPIs en FCFA entiers + file des profs à valider
export default function AdminCockpit() {
  const kpi = useApi(getSupervision)
  const profs = useApi(async () => (await listEnseignants()).filter((e) => e.statut_validation === 'en_attente'))
  // Enseignants qui ont remplacé un document rejeté : leur carte le signale
  const docs = useApi(async () => {
    const ids = (await listEnseignants()).filter((e) => e.statut_validation === 'en_attente').map((e) => e.id)
    const l = await Promise.all(ids.map(async (id) => [id, documentsRemplaces(await listDocumentsEnseignant(id).catch(() => [])).size] as const))
    return new Set(l.filter(([, n]) => n > 0).map(([id]) => id))
  })
  const remplaces = docs.data ?? new Set<number>()
  // Clients en attente : demande à traiter ou compte sans élève, et aucun cours en route
  const clients = useApi(async () => (await loadClients()).rows.filter(enAttente))
  const litiges = useApi(() => listCourses({ status: 'contestee' }).then((l) => l.length).catch(() => 0))
  const [review, setReview] = useState<Enseignant | null>(null)
  // Enseignants qui ont donné leur accord (option posée) : l'affectation attend la confirmation de l'admin
  const accords = useApi(async () => {
    const props = await listPropositionsAdmin({ statut: 'option_posee' })
    if (!props) return null
    const demandes = props.length ? await listDemandesAdmin() : []
    const parId = new Map(demandes.map((d) => [d.id, d]))
    return props.map((p) => ({ p, d: parId.get(p.demande_cours_id) ?? null }))
  })
  const annuaire = useAnnuaire()
  // Fenêtre de décision ouverte sur un accord : confirmer ou refuser (avec motif)
  const [decision, setDecision] = useState<{ id: number; decision: Decision } | null>(null)
  const [retour, setRetour] = useState('')
  // Lien direct vers une section (#accords, #profs) depuis les notifications : défilement une fois chargée
  const { hash } = useLocation()
  const pret = !accords.loading && !profs.loading && !clients.loading
  useEffect(() => {
    if (!hash || !pret) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash, pret])
  const nomProf = (id: number) => annuaire.data?.enseignants.get(id)?.user.full_name ?? `Enseignant #${id}`
  const decide = (d: Decision) => {
    setDecision(null)
    setRetour(d === 'confirmer' ? 'Affectation confirmée : la mission est créée.' : 'Accord refusé : l’enseignant est prévenu et la demande revient en traitement.')
    void accords.reload()
    void kpi.reload()
    void actualiserATraiter(true)
  }
  const ouverte = decision ? accords.data?.find(({ p }) => p.id === decision.id) : undefined

  // Accords à confirmer : en tête du cockpit dès qu'il y en a un, sinon à leur place habituelle
  const enEvidence = (accords.data?.length ?? 0) > 0
  const k = kpi.data
  const activite: Kpi[] = k ? [
    { label: 'Demandes en attente', value: k.demandes_en_attente, icon: 'list', to: '/admin/demandes', alert: k.demandes_en_attente > 0 },
    { label: 'Accords à confirmer', value: accords.data?.length ?? 0, icon: 'users', to: '#accords', alert: enEvidence },
    { label: 'Clients en attente', value: clients.data?.length ?? 0, icon: 'home', to: '#clients', alert: (clients.data?.length ?? 0) > 0 },
    { label: 'Profs à valider', value: k.enseignants_en_attente_validation, icon: 'user', to: '/admin/enseignants', alert: k.enseignants_en_attente_validation > 0 },
    { label: 'Missions actives', value: k.missions_actives, icon: 'book' },
    { label: 'Litiges à arbitrer', value: litiges.data ?? 0, icon: 'flag', to: '/admin/litiges', alert: (litiges.data ?? 0) > 0 },
  ] : []
  const finance: Kpi[] = k ? [
    { label: 'CA facturé', value: k.chiffre_affaires_facture_fcfa, money: true, icon: 'receipt' },
    { label: 'Encaissements MoMo / OM', value: k.encaissements_recus_fcfa, money: true, icon: 'wallet', to: '/admin/finance' },
    { label: 'Encours clients', value: k.encours_clients_total_fcfa, money: true, icon: 'chart', to: '/admin/finance' },
    { label: 'Bordereaux profs payés', value: k.bordereaux_enseignants_payes_fcfa, money: true, icon: 'check' },
    { label: 'Bordereaux profs en attente', value: k.bordereaux_enseignants_en_attente_fcfa, money: true, icon: 'calendar', to: '/admin/finance', alert: k.bordereaux_enseignants_en_attente_fcfa > 0 },
  ] : []
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

  const blocAccords = accords.data !== null && (
    <section className={enEvidence ? 'ad-urgent' : ''}>
      <div className="ch-head" id="accords">
        <h2>Accords des enseignants à confirmer {accords.data && accords.data.length > 0 && <span className="ad-count">{accords.data.length}</span>}</h2>
        <Link to="/admin/demandes" className="ks-sm">Toutes les demandes →</Link>
      </div>
      {retour && <p className="ks-okmsg ad-accord-ok" role="status">{retour}</p>}
      <Loadable loading={accords.loading} error={accords.error} onRetry={accords.reload}>
        {accords.data?.length === 0 ? (
          <div className="ks-card cp-empty cp-empty-row">
            <Illu name="termine" size="sm" />
            <div>
              <b>Aucun accord en attente</b>
              <p className="ks-mu ks-sm">Quand un enseignant accepte une proposition, elle apparaît ici pour confirmer l’affectation.</p>
            </div>
          </div>
        ) : (
          <div className="ks-card ad-accords">
            {accords.data?.map(({ p, d }) => {
              const h = heuresRestantes(p.date_expiration)
              return (
                <div key={p.id} className="ad-accord">
                  <span className="ad-accord-main">
                    <b><LienEnseignant id={p.enseignant_id} /></b>
                    <small>
                      {d ? <>{d.matiere} · {d.niveau} · <LienEleve id={d.beneficiaire_id} avatar={false} /> · {d.localisation_quartier}</> : `Demande D-${p.demande_cours_id}`}
                    </small>
                  </span>
                  <span className="ad-accord-tarif">
                    <b>{fcfa(p.tarif_horaire_propose)}/h</b>
                    <small>{d?.tarif_horaire_client ? `client ${fcfa(d.tarif_horaire_client)}/h` : ''}</small>
                  </span>
                  <Bd s={{ label: h == null ? 'Accord donné' : h > 0 ? `Expire dans ${h} h` : 'Délai dépassé', tone: h != null && h <= 12 ? 'warn' : 'ok' }} />
                  <span className="ad-accord-acts">
                    <Link to={`/admin/demandes?id=${p.demande_cours_id}`} className="ks-btn sm">Voir D-{p.demande_cours_id}</Link>
                    <button type="button" className="ks-btn sm er" onClick={() => { setRetour(''); setDecision({ id: p.id, decision: 'refuser' }) }}>
                      Refuser
                    </button>
                    <button type="button" className="ks-btn sm ok" onClick={() => { setRetour(''); setDecision({ id: p.id, decision: 'confirmer' }) }}>
                      Confirmer l’affectation
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </Loadable>
    </section>
  )

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Cockpit" text={`Vue d’ensemble de l’activité · ${today}`} />

      {enEvidence && blocAccords}

      <Loadable loading={kpi.loading} error={kpi.error} onRetry={kpi.reload}>
        <h2 className="ad-h">Activité</h2>
        <div className="ad-kpis ad-kpis-6 ad-kpis-compact">{activite.map((x) => <KpiCard key={x.label} k={x} />)}</div>
        <h2 className="ad-h">Finance</h2>
        <div className="ad-kpis ad-kpis-5 ad-kpis-compact">{finance.map((x) => <KpiCard key={x.label} k={x} />)}</div>
      </Loadable>

      <Link to="/admin/statistiques" className="ch-todo cs-link">
        <span className="ch-todo-ico"><Icon name="trend" /></span>
        <span>
          <b>Statistiques détaillées</b>
          <small>Visites du site, nouveaux inscrits, demandes, missions, facturé et encaissé sur une période.</small>
        </span>
        <span className="ch-todo-go" aria-hidden="true">→</span>
      </Link>

      <AdminCarte />

      {!enEvidence && blocAccords}

      {decision && ouverte && (
        <AccordDecision p={ouverte.p} d={ouverte.d} prof={nomProf(ouverte.p.enseignant_id)} decision={decision.decision}
          onClose={() => setDecision(null)} onDone={decide} />
      )}

      <div className="ch-head" id="clients">
        <h2>Clients en attente {(clients.data?.length ?? 0) > 0 && <span className="ad-count">{clients.data!.length}</span>}</h2>
        <Link to="/admin/clients?filtre=attente" className="ks-sm">Tous les clients en attente →</Link>
      </div>
      <Loadable loading={clients.loading} error={clients.error} onRetry={clients.reload}>
        {clients.data?.length === 0 ? (
          <div className="ks-card cp-empty cp-empty-row">
            <Illu name="termine" size="sm" />
            <div>
              <b>Aucun client en attente</b>
              <p className="ks-mu ks-sm">Les familles à rappeler apparaîtront ici : demande à traiter ou compte sans élève.</p>
            </div>
          </div>
        ) : (
          <div className="ad-profs">
            {clients.data?.slice(0, 6).map((c) => (
              <article key={c.user.id} className="ad-prof">
                <div className="ad-prof-top">
                  <EleveAvatar avatar={avatarCompte(c.user)} graine={graineCompte(c.user)} texte={initiales(c.user.full_name)} size={40} />
                  <span className="ad-prof-id">
                    <b>{c.user.full_name || c.user.username}</b>
                    <small>{c.user.phone ?? c.user.email}</small>
                  </span>
                </div>
                <div className="ad-prof-meta">
                  <span>{c.demandesEnCours > 0 ? 'Demande à traiter' : 'Compte sans élève'}</span>
                  <b>{`Inscrit le ${dateFr(c.user.created_at)}`}</b>
                </div>
                <Link to={`/admin/clients/${c.user.id}`} className="ks-btn p w">Ouvrir la fiche</Link>
              </article>
            ))}
          </div>
        )}
      </Loadable>

      <div className="ch-head" id="profs">
        <h2>Profs à valider</h2>
        <Link to="/admin/enseignants" className="ks-sm">Tous les enseignants →</Link>
      </div>
      <Loadable loading={profs.loading} error={profs.error} onRetry={profs.reload}>
        {profs.data?.length === 0 ? (
          <div className="ks-card cp-empty cp-empty-row">
            <Illu name="termine" size="sm" />
            <div>
              <b>Aucun dossier en attente</b>
              <p className="ks-mu ks-sm">Les nouveaux enseignants inscrits apparaîtront ici.</p>
            </div>
          </div>
        ) : (
          <div className="ad-profs">
            {profs.data?.map((e) => (
              <article key={e.id} className="ad-prof">
                <div className="ad-prof-top">
                  <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={initiales(e.user.full_name)} size={40} />
                  <span className="ad-prof-id">
                    <b>{e.user.full_name}</b>
                    <small>{e.user.phone ?? e.user.email}</small>
                  </span>
                </div>
                <MatieresTags specialites={e.specialites} />
                {remplaces.has(e.id) && <p className="ad-prof-remp"><Icon name="refresh" size={14} /> Document rejeté remplacé : à vérifier</p>}
                <div className="ad-prof-meta">
                  <span>{e.niveau_etudes ?? 'Niveau non précisé'}</span>
                  <b>{fcfa(e.tarif_horaire)}/h</b>
                </div>
                <button type="button" className="ks-btn p w" onClick={() => setReview(e)}>Examiner le dossier</button>
              </article>
            ))}
          </div>
        )}
      </Loadable>

      {review && <DossierReview ens={review} onClose={() => setReview(null)} onDone={(close) => { if (close !== false) setReview(null); void profs.reload(); void docs.reload(); void kpi.reload(); void actualiserATraiter(true) }} />}
    </AppShell>
  )
}
