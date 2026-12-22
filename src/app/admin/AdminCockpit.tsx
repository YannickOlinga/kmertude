import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import AdminCarte from './AdminCarte'
import { Icon, type IconName } from '../icons'
import { Illu, Loadable } from '../ui'
import DossierReview from './DossierReview'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte } from '../../lib/avatarEleve'
import { fcfa, getSupervision, heuresRestantes, listCourses, listDemandesAdmin, listEnseignants, listPropositionsAdmin, type Enseignant } from '../../lib/backend'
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
  const pret = !accords.loading && !profs.loading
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
  }
  const ouverte = decision ? accords.data?.find(({ p }) => p.id === decision.id) : undefined

  const k = kpi.data
  const activite: Kpi[] = k ? [
    { label: 'Demandes en attente', value: k.demandes_en_attente, icon: 'list', to: '/admin/demandes', alert: k.demandes_en_attente > 0 },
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

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Cockpit" text={`Vue d’ensemble de l’activité · ${today}`} />

      <Loadable loading={kpi.loading} error={kpi.error} onRetry={kpi.reload}>
        <h2 className="ad-h">Activité</h2>
        <div className="ad-kpis ad-kpis-4 ad-kpis-compact">{activite.map((x) => <KpiCard key={x.label} k={x} />)}</div>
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

      {accords.data !== null && (
        <>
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
        </>
      )}

      {decision && ouverte && (
        <AccordDecision p={ouverte.p} d={ouverte.d} prof={nomProf(ouverte.p.enseignant_id)} decision={decision.decision}
          onClose={() => setDecision(null)} onDone={decide} />
      )}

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
                <div className="ch-tags">
                  {(e.specialites ?? '').split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 3).map((x) => <span key={x}>{x}</span>)}
                </div>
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

      {review && <DossierReview ens={review} onClose={() => setReview(null)} onDone={(close) => { if (close !== false) setReview(null); void profs.reload(); void kpi.reload() }} />}
    </AppShell>
  )
}
