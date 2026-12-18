import { useMemo, useState } from 'react'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { Bd, Field, Loadable, Modal, Msg } from '../ui'
import { CHAMPS_RAPPORT } from '../rapportChamps'
import { LienEleve, LienEnseignant } from './Liens'
import { useAnnuaire } from './annuaire'
import {
  RAPPORT_STATUT, dateFr, listMissionsAdmin, listRapportsAdmin, rejeterRapport, setRapportVisible, validerRapport,
  type CompteRendu, type Mission, type RapportStatut,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import '../history.css'
import './admin.css'
import './admin-rapports.css'

// /admin/rapports — relecture des rapports (comptes rendus) transmis par les enseignants :
// file « à relire », filtres, détail, validation, demande de correction et visibilité famille.
type Onglet = 'relire' | 'valides' | 'reprendre' | 'brouillons' | 'tous'
const ONGLETS: [Onglet, string, string?][] = [
  ['relire', 'À relire', 'wn'], ['valides', 'Validés', 'ok'], ['reprendre', 'À reprendre', 'er'], ['brouillons', 'Brouillons'], ['tous', 'Tous'],
]
const statutDe = (r: CompteRendu): RapportStatut => r.status ?? (r.date_soumission ? 'submitted' : 'draft')
const dansOnglet = (r: CompteRendu, o: Onglet) => {
  const s = statutDe(r)
  return o === 'tous'
    || (o === 'relire' && (s === 'submitted' || s === 'under_review'))
    || (o === 'valides' && s === 'approved')
    || (o === 'reprendre' && (s === 'rejected' || s === 'revision_requested'))
    || (o === 'brouillons' && s === 'draft')
}
const dateDe = (r: CompteRendu) => r.date_soumission ?? r.created_at
const sansAccent = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const PERIODES: [string, string, number][] = [['', 'Toute période', 0], ['7', '7 derniers jours', 7], ['30', '30 derniers jours', 30], ['90', '3 derniers mois', 90]]

function Detail({ r, mission, onClose, onDone }: { r: CompteRendu; mission?: Mission; onClose: () => void; onDone: () => void }) {
  const [comm, setComm] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const s = statutDe(r)
  const champs = CHAMPS_RAPPORT.filter(([k]) => r[k])
  const agir = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg({})
    try { await f(); setMsg({ ok }); onDone() } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }
  const rejeter = () => {
    if (comm.trim().length < 5) { setMsg({ error: 'Expliquez à l’enseignant ce qu’il faut corriger (5 caractères minimum).' }); return }
    void agir(() => rejeterRapport(r.id, comm.trim()), 'Correction demandée : l’enseignant est prévenu.')
  }
  return (
    <Modal wide title={r.titre || 'Compte rendu de séance'} onClose={onClose}>
      <div className="ar-meta">
        <Bd s={RAPPORT_STATUT[s]} />
        <span className="ks-sm ks-mu">{dateFr(dateDe(r), true)}</span>
        <span className="ks-sm">Par <LienEnseignant id={r.enseignant_id} /></span>
        {mission?.beneficiaire_id != null && <span className="ks-sm">Élève <LienEleve id={mission.beneficiaire_id} /></span>}
        {mission && <span className="ks-sm ks-mu">{mission.matiere}{mission.niveau ? ` · ${mission.niveau}` : ''}</span>}
      </div>

      <div className="mr-body ar-body">
        {r.contenu && <p>{r.contenu}</p>}
        {r.niveau_assimilation && <p className="ks-sm"><b>Assimilation :</b> {r.niveau_assimilation}</p>}
        {r.attitude_concentration && <p className="ks-sm"><b>Attitude et concentration :</b> {r.attitude_concentration}</p>}
        {champs.length > 0 && (
          <dl>{champs.map(([k, l, tone]) => <div key={k} className={tone}><dt>{l}</dt><dd>{String(r[k])}</dd></div>)}</dl>
        )}
      </div>

      {r.commentaires_validation && (
        <div className="cm-report"><b>Commentaire de l’équipe</b><p>{r.commentaires_validation}</p></div>
      )}

      <label className="ar-visible">
        <input type="checkbox" checked={r.visible_famille} disabled={busy}
          onChange={(e) => void agir(() => setRapportVisible(r.id, e.target.checked), e.target.checked ? 'Rapport visible par la famille.' : 'Rapport masqué à la famille.')} />
        <span><b>Visible par la famille</b><small>Décochez pour garder ce rapport en interne.</small></span>
      </label>

      {s !== 'approved' && s !== 'draft' && (
        <>
          <Field label="Commentaire pour l’enseignant">
            <textarea rows={3} value={comm} onChange={(e) => setComm(e.target.value)}
              placeholder="Facultatif pour valider, obligatoire pour demander une correction (ex. détaillez les exercices donnés)." />
          </Field>
          <div className="ks-row">
            <button type="button" className="ks-btn er" disabled={busy} onClick={rejeter}>Demander une correction</button>
            <button type="button" className="ks-btn ok" disabled={busy} onClick={() => void agir(() => validerRapport(r.id, comm.trim()), 'Rapport validé.')}>
              <Icon name="check" size={16} /> Valider le rapport
            </button>
          </div>
        </>
      )}
      {s === 'draft' && <p className="ks-sm ks-mu">Brouillon : l’enseignant ne l’a pas encore transmis.</p>}
      <Msg {...msg} />
    </Modal>
  )
}

export default function AdminRapports() {
  const data = useApi(async () => {
    const [rapports, missions] = await Promise.all([listRapportsAdmin(), listMissionsAdmin().catch(() => [] as Mission[])])
    return { rapports, missions: new Map(missions.map((m) => [m.id, m])) }
  })
  const annuaire = useAnnuaire().data
  const [onglet, setOnglet] = useState<Onglet>('relire')
  const [q, setQ] = useState('')
  const [prof, setProf] = useState('')
  const [matiere, setMatiere] = useState('')
  const [periode, setPeriode] = useState('')
  const [depuis, setDepuis] = useState(0)
  const choisirPeriode = (k: string) => {
    const jours = PERIODES.find(([p]) => p === k)?.[2] ?? 0
    setPeriode(k)
    setDepuis(jours ? Date.now() - jours * 86400000 : 0)
  }
  const [ouvert, setOuvert] = useState<number | null>(null)

  const rapports = useMemo(() => data.data?.rapports ?? [], [data.data])
  const missions = data.data?.missions
  const profs = useMemo(() => [...new Set(rapports.map((r) => r.enseignant_id))]
    .map((id) => [id, annuaire?.enseignants.get(id)?.user.full_name ?? `Enseignant #${id}`] as const)
    .sort((a, b) => a[1].localeCompare(b[1], 'fr')), [rapports, annuaire])
  const matieres = useMemo(() => [...new Set(rapports.map((r) => missions?.get(r.mission_id)?.matiere).filter((m): m is string => Boolean(m)))]
    .sort((a, b) => a.localeCompare(b, 'fr')), [rapports, missions])

  const nq = sansAccent(q.trim())
  const base = rapports.filter((r) => {
    const m = missions?.get(r.mission_id)
    if (prof && r.enseignant_id !== Number(prof)) return false
    if (matiere && m?.matiere !== matiere) return false
    if (depuis && new Date(dateDe(r)).getTime() < depuis) return false
    if (!nq) return true
    const eleve = m?.beneficiaire_id != null ? annuaire?.eleves.get(m.beneficiaire_id)?.nom_complet ?? '' : ''
    const ens = annuaire?.enseignants.get(r.enseignant_id)?.user.full_name ?? ''
    return sansAccent([r.titre, r.contenu, r.notions_abordees ?? '', m?.matiere ?? '', eleve, ens].join(' ')).includes(nq)
  })
  const visibles = base.filter((r) => dansOnglet(r, onglet))
    .sort((a, b) => (onglet === 'relire' ? 1 : -1) * dateDe(a).localeCompare(dateDe(b)))
  const filtres = Boolean(q || prof || matiere || periode)
  const detail = rapports.find((r) => r.id === ouvert)
  const nbRelire = rapports.filter((r) => dansOnglet(r, 'relire')).length

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Rapports des enseignants"
        text={nbRelire > 0 ? `${nbRelire} rapport${nbRelire > 1 ? 's' : ''} à relire, du plus ancien au plus récent.` : 'Relisez, validez ou faites corriger les comptes rendus envoyés après chaque séance.'} />
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        <div className="sh-bar">
          <div className="sh-filters" role="tablist" aria-label="Statut des rapports">
            {ONGLETS.map(([o, l, tone]) => {
              const n = base.filter((r) => dansOnglet(r, o)).length
              return (
                <button key={o} type="button" role="tab" aria-selected={onglet === o}
                  className={`sh-filter ${onglet === o ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setOnglet(o)}>
                  {tone && <i className={`sh-dot ${tone}`} aria-hidden="true" />}<span>{l}</span><em>{n}</em>
                </button>
              )
            })}
          </div>
          <div className="sh-tools">
            <label className="sh-search">
              <Icon name="search" size={16} />
              <input type="search" placeholder="Titre, notion, élève, enseignant…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un rapport" />
            </label>
            <select className="ks-input sh-select" value={prof} onChange={(e) => setProf(e.target.value)} aria-label="Enseignant">
              <option value="">Tous les enseignants</option>
              {profs.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
            </select>
            {matieres.length > 1 && (
              <select className="ks-input sh-select" value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label="Matière">
                <option value="">Toutes les matières</option>
                {matieres.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            )}
            <select className="ks-input sh-select" value={periode} onChange={(e) => choisirPeriode(e.target.value)} aria-label="Période">
              {PERIODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            {filtres && <button type="button" className="sh-reset" onClick={() => { setQ(''); setProf(''); setMatiere(''); choisirPeriode('') }}>Effacer les filtres</button>}
          </div>
        </div>

        {visibles.length === 0 ? (
          <div className="ks-card cp-empty">
            <b>{onglet === 'relire' && !filtres ? 'Aucun rapport à relire' : 'Aucun rapport ne correspond'}</b>
            <p className="ks-mu ks-sm">{onglet === 'relire' && !filtres ? 'Les comptes rendus envoyés par les enseignants arrivent ici.' : 'Modifiez la recherche ou choisissez un autre onglet.'}</p>
          </div>
        ) : (
          <ul className="ks-cards ar-list">
            {visibles.map((r) => {
              const m = missions?.get(r.mission_id)
              return (
                <li key={r.id} className="ks-card ar-card">
                  <button type="button" className="ar-row" onClick={() => setOuvert(r.id)}>
                    <span className="ar-main">
                      <b>{r.titre || 'Compte rendu de séance'}</b>
                      <small>{dateFr(dateDe(r))}{m ? ` · ${m.matiere}` : ''}{!r.visible_famille ? ' · masqué à la famille' : ''}</small>
                      {r.contenu && <span className="ar-extrait">{r.contenu}</span>}
                    </span>
                    <span className="ar-who" onClick={(e) => e.stopPropagation()}>
                      <LienEnseignant id={r.enseignant_id} />
                      {m?.beneficiaire_id != null && <LienEleve id={m.beneficiaire_id} />}
                    </span>
                    <Bd s={RAPPORT_STATUT[statutDe(r)]} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Loadable>

      {detail && <Detail r={detail} mission={missions?.get(detail.mission_id)} onClose={() => setOuvert(null)} onDone={() => void data.reload()} />}
    </AppShell>
  )
}
