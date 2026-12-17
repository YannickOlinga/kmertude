import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppShell from './AppShell'
import PageHero from './PageHero'
import { Icon } from './icons'
import { Bd, Illu, Loadable, type Status } from './ui'
import SeanceSheet from './SeanceSheet'
import { SEANCE_STATUT, fcfa, heuresRestantes, listComptesRendus, listCourses, listMissions, type CompteRendu, type Course, type Mission } from '../lib/backend'
import { useSession } from '../lib/session'
import { celluleSure } from '../lib/securite'
import { useApi } from '../lib/useApi'
import './space.css'
import './history.css'

// Historique des séances (enseignant et famille) : filtres, totaux, détail dépliable, export CSV.
type Role = 'enseignant' | 'famille'
type Filtre = 'toutes' | 'a_venir' | 'a_traiter' | 'validee' | 'contestee' | 'absences'

const minutes = (c: Course) => c.heures_declarees ?? c.duree_minutes
const heures = (m: number) => `${Math.round((m / 60) * 10) / 10} h`.replace('.', ',')
const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const moisCle = (iso: string) => iso.slice(0, 7)
const moisLabel = (cle: string) => new Date(`${cle}-01T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
const ABSENCES = ['absence_eleve', 'absence_enseignant', 'annulee']
const FILTRES_VALIDES: Filtre[] = ['toutes', 'a_venir', 'a_traiter', 'validee', 'contestee', 'absences']

// Élève d'une séance : celui de la séance, sinon celui de sa mission
const eleveDe = (c: Course, m?: Mission) => c.beneficiaire_id ?? m?.beneficiaire_id ?? null

// « À traiter » dépend du rôle : déclarer pour l'enseignant, confirmer pour la famille
const aTraiter = (c: Course, role: Role) => (role === 'enseignant' ? c.status === 'planifiee' && c.is_past : c.status === 'declaree')
const aVenir = (c: Course) => c.status === 'planifiee' && !c.is_past

function statut(c: Course, role: Role): Status {
  if (role === 'enseignant' && c.status === 'planifiee' && c.is_past) return { label: 'À déclarer', tone: 'wn' }
  if (c.status === 'declaree') {
    const h = heuresRestantes(c.date_expiration_validation)
    const base = role === 'famille' ? 'À confirmer' : 'En attente de la famille'
    return { label: h != null ? `${base} · ${h} h` : base, tone: 'wn' }
  }
  if (c.status === 'contestee') return { label: 'Contestée', tone: 'er' }
  return SEANCE_STATUT[c.status]
}

// Montant de la ligne : rémunération pour l'enseignant, coût pour la famille
const montant = (c: Course, role: Role) => (role === 'enseignant' ? c.remuneration_enseignant : c.montant_cours)
const pourcentage = (c: Course) => (c.pourcentage_facturation != null && c.pourcentage_facturation < 100 ? c.pourcentage_facturation : null)

function exportCsv(rows: Course[], missions: Map<number, Mission>, role: Role) {
  const head = ['Date', 'Heure', 'Durée (min)', 'Matière', 'Élève', 'Sujet', 'Statut', role === 'enseignant' ? 'Rémunération (FCFA)' : 'Montant (FCFA)', 'Compte rendu', 'Contestation', 'Décision']
  // Guillemets échappés + neutralisation des formules (=, +, -, @ en tête de cellule)
  const esc = (v: unknown) => `"${celluleSure(v).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
  const lines = rows.map((c) => {
    const m = missions.get(c.mission_id)
    return [
      new Date(c.date_heure_debut).toLocaleDateString('fr-FR'), heure(c.date_heure_debut), minutes(c), m?.matiere, m?.beneficiaire?.prenom,
      c.sujet, statut(c, role).label, montant(c, role), c.compte_rendu, c.motif_contestation, c.resolution_admin,
    ].map(esc).join(';')
  })
  // BOM UTF-8 + « ; » : ouverture directe dans Excel en français
  const blob = new Blob(['﻿' + [head.map(esc).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `seances-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function SeancesHistory() {
  const session = useSession()
  const role: Role = session?.user.user_type === 'enseignant' ? 'enseignant' : 'famille'
  const data = useApi(async () => {
    const [courses, missions, rapports] = await Promise.all([
      listCourses(), listMissions().catch(() => [] as Mission[]), listComptesRendus({}).catch(() => [] as CompteRendu[]),
    ])
    // Compte rendu détaillé de l'enseignant, rattaché à sa séance
    const parSeance = new Map(rapports.filter((r) => r.course_id != null).map((r) => [r.course_id!, r]))
    return { courses, missions: new Map(missions.map((m) => [m.id, m])), rapports: parSeance }
  })
  // ?seance=ID : fiche ouverte (lien direct, retour arrière du navigateur pour fermer)
  // ?filtre=a_venir, ?eleve=ID et ?mission=ID : filtres pré-sélectionnés depuis un lien
  const [params, setParams] = useSearchParams()
  const filtreUrl = params.get('filtre')
  const [filtre, setFiltre] = useState<Filtre>(FILTRES_VALIDES.includes(filtreUrl as Filtre) ? filtreUrl as Filtre : 'toutes')
  const [eleve, setEleve] = useState<number | 'all'>(Number(params.get('eleve')) || 'all')
  const [mission, setMission] = useState<number | 'all'>(Number(params.get('mission')) || 'all')
  const [mois, setMois] = useState<string>('all')
  const [q, setQ] = useState('')
  const openId = Number(params.get('seance')) || null
  const openSheet = (id: number) => setParams((p) => { const n = new URLSearchParams(p); n.set('seance', String(id)); return n })
  const closeSheet = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('seance'); return n })

  const all = useMemo(() => [...(data.data?.courses ?? [])].sort((a, b) => b.date_heure_debut.localeCompare(a.date_heure_debut)), [data.data])
  const missions = data.data?.missions ?? new Map<number, Mission>()
  const moisDispo = [...new Set(all.map((c) => moisCle(c.date_heure_debut)))]
  // Élèves présents dans les missions (prénom + nom), triés par prénom
  const eleves = useMemo(() => {
    const out = new Map<number, string>()
    for (const m of data.data?.missions.values() ?? []) {
      if (m.beneficiaire_id != null && m.beneficiaire) out.set(m.beneficiaire_id, `${m.beneficiaire.prenom} ${m.beneficiaire.nom}`.trim())
    }
    return [...out.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  }, [data.data])
  // Missions proposées dans le filtre : seulement celles de l'élève choisi
  const missionsDispo = [...missions.values()].filter((m) => eleve === 'all' || m.beneficiaire_id === eleve)
  const choisirEleve = (v: number | 'all') => {
    setEleve(v)
    if (v !== 'all' && mission !== 'all' && missions.get(mission)?.beneficiaire_id !== v) setMission('all')
  }

  const match = (c: Course, f: Filtre) =>
    f === 'toutes' ? true
      : f === 'a_venir' ? aVenir(c)
        : f === 'a_traiter' ? aTraiter(c, role)
          : f === 'absences' ? ABSENCES.includes(c.status)
            : c.status === f
  const base = all
    .filter((c) => eleve === 'all' || eleveDe(c, missions.get(c.mission_id)) === eleve)
    .filter((c) => mission === 'all' || c.mission_id === mission)
    .filter((c) => mois === 'all' || moisCle(c.date_heure_debut) === mois)
    .filter((c) => {
      const n = q.trim().toLowerCase()
      if (!n) return true
      const m = missions.get(c.mission_id)
      const r = data.data?.rapports.get(c.id)
      return [c.sujet, c.compte_rendu, c.motif_contestation, c.resolution_admin, m?.matiere, m?.beneficiaire?.prenom, r?.contenu, r?.notions_abordees, r?.remarques_parents]
        .some((x) => x?.toLowerCase().includes(n))
    })
  const shown = base.filter((c) => match(c, filtre))

  // Totaux sur la sélection (hors filtre de statut) : séances faites, heures et montants validés
  const validees = base.filter((c) => c.status === 'validee')
  const totalMin = validees.reduce((s, c) => s + minutes(c), 0)
  const totalMontant = validees.reduce((s, c) => s + (montant(c, role) ?? 0), 0)
  const nbTraiter = base.filter((c) => aTraiter(c, role)).length

  // Regroupement par mois (la liste est déjà triée de la plus récente à la plus ancienne)
  const groups: { cle: string; items: Course[]; min: number }[] = []
  for (const c of shown) {
    const cle = moisCle(c.date_heure_debut)
    let g = groups[groups.length - 1]
    if (g?.cle !== cle) { g = { cle, items: [], min: 0 }; groups.push(g) }
    g.items.push(c)
    if (c.status === 'validee') g.min += minutes(c)
  }

  // [filtre, libellé, couleur du point]
  const FILTRES: [Filtre, string, string][] = [
    ['toutes', 'Toutes', ''], ['a_venir', 'À venir', 'blue'], ['a_traiter', role === 'enseignant' ? 'À déclarer' : 'À confirmer', 'amber'],
    ['validee', 'Validées', 'green'], ['contestee', 'Contestées', 'red'], ['absences', 'Absences & annulées', 'gray'],
  ]
  const nbFiltres = [eleve !== 'all', mission !== 'all', mois !== 'all', q.trim() !== ''].filter(Boolean).length
  const reset = () => { setEleve('all'); setMission('all'); setMois('all'); setQ('') }
  const back = role === 'enseignant' ? '/enseignant/seance' : '/client/missions'

  return (
    <AppShell wide>
      <PageHero
        eyebrow={role === 'enseignant' ? 'Espace enseignant' : 'Espace famille'}
        title="Historique des séances"
        text={role === 'enseignant'
          ? 'Toutes vos séances, leurs comptes rendus, contestations et décisions.'
          : 'Toutes les séances de votre famille, avec les comptes rendus des enseignants.'}
        action={<Link to={back} className="ks-btn ch-hero-cta"><Icon name="back" size={16} /> {role === 'enseignant' ? 'Mes séances' : 'Mes missions'}</Link>}
      />

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        <div className="ch-stats sh-stats">
          <div className="ch-stat"><b>{validees.length}</b><span>Séances validées</span></div>
          <div className="ch-stat"><b>{heures(totalMin)}</b><span>Heures validées</span></div>
          <div className="ch-stat"><b>{fcfa(totalMontant)}</b><span>{role === 'enseignant' ? 'Rémunération validée' : 'Montant des séances'}</span></div>
          <div className={`ch-stat ${nbTraiter > 0 ? 'wn' : ''}`}><b>{nbTraiter}</b><span>{role === 'enseignant' ? 'À déclarer' : 'À confirmer'}</span></div>
        </div>

        <div className="sh-bar">
          <div className="sh-filters" role="tablist" aria-label="Filtrer par statut">
            {FILTRES.map(([f, l, tone]) => {
              const n = base.filter((c) => match(c, f)).length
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
              <input type="search" placeholder="Rechercher un sujet, une notion, un élève…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
            </label>
            {eleves.length > 1 && (
              <select className="ks-input sh-select" value={eleve} onChange={(e) => choisirEleve(e.target.value === 'all' ? 'all' : Number(e.target.value))} aria-label="Élève">
                <option value="all">Tous les élèves</option>
                {eleves.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
              </select>
            )}
            {missionsDispo.length > 0 && (
              <select className="ks-input sh-select" value={mission} onChange={(e) => setMission(e.target.value === 'all' ? 'all' : Number(e.target.value))} aria-label="Mission">
                <option value="all">{eleve === 'all' ? 'Mission globale (toutes)' : 'Toutes ses missions'}</option>
                {missionsDispo.map((m) => <option key={m.id} value={m.id}>{m.matiere}{m.beneficiaire ? ` · ${m.beneficiaire.prenom}` : ''}</option>)}
              </select>
            )}
            <select className="ks-input sh-select" value={mois} onChange={(e) => setMois(e.target.value)} aria-label="Mois">
              <option value="all">Tous les mois</option>
              {moisDispo.map((m) => <option key={m} value={m}>{moisLabel(m)}</option>)}
            </select>
            {nbFiltres > 0 && <button type="button" className="sh-reset" onClick={reset}>Effacer les filtres ({nbFiltres})</button>}
            <button type="button" className="ks-btn sh-export" disabled={shown.length === 0} onClick={() => exportCsv(shown, missions, role)} title="Exporter la sélection (Excel)">
              <Icon name="download" size={16} /> Exporter
            </button>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="ks-card cp-empty">
            <Illu name="calendrier" />
            <b>Aucune séance</b>
            <p className="ks-mu ks-sm">{all.length === 0 ? 'Les séances apparaîtront ici dès la première planification.' : 'Aucune séance ne correspond à ces filtres.'}</p>
          </div>
        ) : groups.map((g) => (
          <section key={g.cle} className="sh-month">
            <h2 className="sh-month-head">
              <span>{moisLabel(g.cle)}</span>
              <small>{g.items.length} séance{g.items.length > 1 ? 's' : ''}{g.min > 0 ? ` · ${heures(g.min)} validées` : ''}</small>
            </h2>
            <ol className="sh-list">
              {g.items.map((c) => {
                const m = missions.get(c.mission_id)
                const st = statut(c, role)
                const pct = pourcentage(c)
                const mt = montant(c, role)
                const rapport = data.data?.rapports.get(c.id)
                const cr = c.compte_rendu || rapport?.contenu || rapport?.notions_abordees || null
                const resume = [c.motif_contestation && 'Contestation', c.resolution_admin && 'Décision'].filter(Boolean).join(' · ')
                return (
                  <li key={c.id} className={`sh-row ${aTraiter(c, role) ? 'todo' : ''} ${c.status === 'contestee' ? 'contest' : ''}`}>
                    <button type="button" className="sh-row-main" onClick={() => openSheet(c.id)} aria-haspopup="dialog" title="Voir la fiche de la séance">
                      <span className="sh-date">
                        <b>{new Date(c.date_heure_debut).toLocaleDateString('fr-FR', { day: '2-digit' })}</b>
                        <span>{new Date(c.date_heure_debut).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</span>
                      </span>
                      <span className="sh-what">
                        <b>{c.sujet || m?.matiere || 'Séance'}</b>
                        <small>
                          {heure(c.date_heure_debut)} · {heures(minutes(c))}
                          {m ? ` · ${m.matiere}${m.beneficiaire ? ` · ${m.beneficiaire.prenom}` : ''}` : ''}
                        </small>
                        {cr && (
                          <span className="sh-cr">
                            <em>Compte rendu{role === 'famille' ? ' de l’enseignant' : ''}</em>
                            <span>{cr}</span>
                          </span>
                        )}
                        {resume && <small className="sh-has">{resume}</small>}
                      </span>
                      <span className="sh-side">
                        <Bd s={st} />
                        {mt != null && c.status === 'validee' && <small className="sh-amount">{fcfa(mt)}{pct != null ? ` · ${pct} %` : ''}</small>}
                      </span>
                      <span className="sh-chev" aria-hidden="true">›</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </Loadable>

      {(() => {
        const c = openId ? all.find((x) => x.id === openId) : undefined
        return c ? <SeanceSheet course={c} mission={missions.get(c.mission_id)} role={role} status={statut(c, role)} onClose={closeSheet} rapport={data.data?.rapports.get(c.id) ?? null} /> : null
      })()}
    </AppShell>
  )
}
