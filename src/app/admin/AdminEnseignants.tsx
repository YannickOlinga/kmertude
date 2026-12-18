import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Bd, Loadable, Modal, Msg } from '../ui'
import DossierReview, { ENS_STATUT } from './DossierReview'
import { BadgeCertifie } from '../Certifie'
import { zonesTxt } from './annuaire'
import {
  PROPOSITION_STATUT, createProposition, fcfa, listDemandesAdmin, listEnseignants, listMissionsAdmin, listPropositionsAdmin, listZones,
  type DemandeAdmin, type Enseignant, type PropositionAdmin, type Zone,
} from '../../lib/backend'
import { controleTarifProf, plafondTarifProf, suggerer } from '../../lib/matching'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'

type Filtre = Enseignant['statut_validation'] | 'tous'
const FILTRES: [Filtre, string][] = [['tous', 'Tous'], ['valide', 'Certifiés'], ['en_attente', 'À valider'], ['suspendu', 'Suspendus'], ['refuse', 'Refusés']]
const A_POURVOIR = ['soumise', 'en_cours_traitement', 'proposee']

// Tout ce qu'il faut pour la vue d'ensemble : enseignants, zones, missions actives, propositions en cours
async function loadEnseignants() {
  const [list, missions, props] = await Promise.all([
    listEnseignants(),
    listMissionsAdmin().catch(() => []),
    listPropositionsAdmin({}).catch(() => null),
  ])
  const zones = new Map<number, Zone[]>(await Promise.all(list.map(async (e) => [e.id, await listZones(e.id).catch(() => [])] as const)))
  const charge = new Map<number, number>()
  for (const m of missions) if (m.status === 'active') charge.set(m.enseignant_id, (charge.get(m.enseignant_id) ?? 0) + 1)
  const enCours = new Map<number, number>()
  for (const p of props ?? []) if (['en_attente', 'option_posee'].includes(p.statut)) enCours.set(p.enseignant_id, (enCours.get(p.enseignant_id) ?? 0) + 1)
  return { list, zones, charge, enCours, propsDisponibles: props != null }
}

// Matching inversé : demandes à pourvoir classées par compatibilité pour CET enseignant
export function MatchDemandes({ ens, zones, charge, onClose, onSent }: { ens: Enseignant; zones: Zone[]; charge: number; onClose: () => void; onSent: () => void }) {
  const data = useApi(async () => {
    const [demandes, props] = await Promise.all([listDemandesAdmin(), listPropositionsAdmin({ enseignant_id: ens.id }).catch(() => null)])
    return { demandes: demandes.filter((d) => A_POURVOIR.includes(d.statut)), props: props ?? [] }
  }, [ens.id])
  const [tarifs, setTarifs] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [tous, setTous] = useState(false)

  const deja = new Map<number, PropositionAdmin>((data.data?.props ?? []).map((p) => [p.demande_cours_id, p]))
  const ranked = (data.data?.demandes ?? [])
    .map((d) => ({ d, s: suggerer(ens, zones, d, d.tarif_horaire_client, charge) }))
    .sort((a, b) => Number(a.s.bloquant) - Number(b.s.bloquant) || b.s.score - a.s.score)
  const shown = ranked.filter((x) => tous || !x.s.bloquant)

  const send = async (d: DemandeAdmin, defaut: number | null) => {
    const t = Number.parseInt((tarifs[d.id] ?? String(defaut ?? '')).replace(/\D/g, ''), 10)
    if (!d.tarif_horaire_client) { setMsg({ error: `Qualifiez d’abord la demande D-${d.id} (tarif client).` }); return }
    if (!t) { setMsg({ error: 'Indiquez le tarif proposé.' }); return }
    const trop = controleTarifProf(t, d.tarif_horaire_client)
    if (trop) { setMsg({ error: trop }); return }
    setBusy(d.id)
    setMsg({})
    try {
      await createProposition({ demande_cours_id: d.id, enseignant_id: ens.id, tarif_horaire_propose: t, duree_validite_heures: 48 })
      setMsg({ ok: `Proposition envoyée pour D-${d.id} — ${ens.user.first_name} a 48 h pour répondre.` })
      await data.reload()
      onSent()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(null) }
  }

  return (
    <Modal wide title={`Demandes compatibles · ${ens.user.full_name}`} onClose={onClose}>
      <p className="ks-sm ks-mu" style={{ marginTop: 0 }}>
        {ens.specialites ?? 'Spécialités non renseignées'} · {zonesTxt(zones) || 'zones non renseignées'} · {charge} mission{charge > 1 ? 's' : ''} en cours
      </p>
      {ens.statut_validation !== 'valide' && <div className="ks-al wn">Profil non certifié : la proposition sera refusée par le serveur tant qu’il n’est pas validé.</div>}
      <div className="ad-filters">
        <button type="button" aria-pressed={!tous} className={!tous ? 'on' : ''} onClick={() => setTous(false)}><Icon name="sparkle" size={14} /> Compatibles ({ranked.filter((x) => !x.s.bloquant).length})</button>
        <button type="button" aria-pressed={tous} className={tous ? 'on' : ''} onClick={() => setTous(true)}>Toutes les demandes à pourvoir ({ranked.length})</button>
      </div>
      <Msg {...msg} />
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={shown.length === 0}
        emptyText={tous ? 'Aucune demande à pourvoir.' : 'Aucune demande compatible avec ses matières et ses zones. Affichez toutes les demandes pour élargir.'}>
        {shown.map(({ d, s }, rank) => {
          const p = deja.get(d.id)
          const defaut = String(s.tarifConseille ?? ens.tarif_horaire ?? '')
          const t = Number.parseInt((tarifs[d.id] ?? defaut).replace(/\D/g, ''), 10) || 0
          const marge = d.tarif_horaire_client ? d.tarif_horaire_client - t : null
          const tropCher = d.tarif_horaire_client ? t > plafondTarifProf(d.tarif_horaire_client) : false
          return (
            <article key={d.id} className={`ad-cand ${rank < 3 && !s.bloquant ? 'top' : ''} ${s.bloquant ? 'off' : ''}`}>
              {rank < 3 && !s.bloquant && <span className="ad-cand-rank">{rank === 0 ? <><Icon name="sparkle" size={14} /> Meilleure correspondance</> : `Correspondance n°${rank + 1}`}</span>}
              <div className="ad-cand-top">
                <span className="ad-cand-av"><Icon name="list" size={16} /></span>
                <span className="ad-cand-id">
                  <b>{d.matiere} · {d.niveau} <span className="cf2-ref">D-{d.id}</span></b>
                  <small><Icon name="pin" size={12} /> {d.localisation_quartier}, {d.localisation_ville} · {d.heures_semaine_souhaitees} h/sem</small>
                </span>
                <span className={`ad-score ${s.score >= 70 ? 'hi' : s.score >= 45 ? 'md' : ''}`}><b>{s.score}</b><small>/100</small></span>
              </div>
              <ul className="ad-why">{s.raisons.map((r) => <li key={r.label} className={r.ok ? 'ok' : 'ko'}>{r.ok ? '✓' : '✕'} {r.label}</li>)}</ul>
              <div className="ad-cand-deal">
                <label>
                  <span>Tarif prof (FCFA/h){d.tarif_horaire_client ? ` · max ${fcfa(plafondTarifProf(d.tarif_horaire_client))}` : ''}</span>
                  <input className={`ks-input ${tropCher ? 'err' : ''}`} inputMode="numeric" aria-invalid={tropCher} value={tarifs[d.id] ?? defaut} onChange={(e) => setTarifs({ ...tarifs, [d.id]: e.target.value })} />
                </label>
                <div className={`ad-marge ${marge == null ? '' : marge > 0 && !tropCher ? 'ok' : 'er'}`}>
                  <span>{d.tarif_horaire_client ? `Client ${fcfa(d.tarif_horaire_client)}/h` : 'Tarif client à fixer'}</span>
                  <b>{marge == null ? '—' : `Marge ${fcfa(marge)}`}</b>
                </div>
                {p && ['en_attente', 'option_posee', 'acceptee'].includes(p.statut)
                  ? <Bd s={{ label: PROPOSITION_STATUT[p.statut].label, tone: 'ok' }} />
                  : d.tarif_horaire_client
                    ? <button type="button" className="ks-btn sm p" disabled={busy === d.id || tropCher} onClick={() => send(d, s.tarifConseille ?? ens.tarif_horaire)}>{busy === d.id ? 'Envoi…' : 'Proposer'}</button>
                    : <Link to={`/admin/demandes?id=${d.id}`} className="ks-btn sm">Qualifier</Link>}
              </div>
            </article>
          )
        })}
      </Loadable>
    </Modal>
  )
}

// /admin/enseignants — vue d'ensemble de tous les enseignants, validation et matching
export default function AdminEnseignants() {
  const data = useApi(loadEnseignants)
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [vue, setVue] = useState<'table' | 'cartes'>('cartes')
  const [q, setQ] = useState('')
  const [review, setReview] = useState<Enseignant | null>(null)
  const [match, setMatch] = useState<Enseignant | null>(null)

  const all = data.data?.list ?? []
  const zones = data.data?.zones ?? new Map<number, Zone[]>()
  const count = (f: Filtre) => (f === 'tous' ? all.length : all.filter((e) => e.statut_validation === f).length)
  const needle = q.trim().toLowerCase()
  const shown = all
    .filter((e) => filtre === 'tous' || e.statut_validation === filtre)
    .filter((e) => !needle || [e.user.full_name, e.user.email, e.user.phone, e.specialites, zonesTxt(zones.get(e.id) ?? [])].some((x) => x?.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.statut_validation === 'en_attente') - Number(a.statut_validation === 'en_attente') || a.user.full_name.localeCompare(b.user.full_name))

  const nbCertifies = count('valide')
  const libres = all.filter((e) => e.statut_validation === 'valide' && (data.data?.charge.get(e.id) ?? 0) === 0).length

  return (
    <AppShell wide>
      <PageHero eyebrow="Back-office" title="Enseignants"
        text={data.data ? `${all.length} enseignant${all.length > 1 ? 's' : ''} · ${nbCertifies} certifié${nbCertifies > 1 ? 's' : ''} · ${libres} disponible${libres > 1 ? 's' : ''} sans mission · ${count('en_attente')} à valider` : 'Validation des dossiers et matching avec les demandes.'} />

      <div className="ad-toolbar">
        <div className="ad-seg" role="tablist">
          {FILTRES.map(([f, l]) => (
            <button key={f} type="button" role="tab" aria-selected={filtre === f} className={filtre === f ? 'on' : ''} onClick={() => setFiltre(f)}>
              {l} <span>{data.data ? count(f) : '…'}</span>
            </button>
          ))}
        </div>
        <div className="ad-seg ad-view" role="radiogroup" aria-label="Affichage">
          <button type="button" role="radio" aria-checked={vue === 'table'} className={vue === 'table' ? 'on' : ''} onClick={() => setVue('table')}><Icon name="list" size={15} /> Tableau</button>
          <button type="button" role="radio" aria-checked={vue === 'cartes'} className={vue === 'cartes' ? 'on' : ''} onClick={() => setVue('cartes')}><Icon name="users" size={15} /> Cartes</button>
        </div>
      </div>
      <label className="ks-f" style={{ maxWidth: 420 }}>
        <input className="ks-input" type="search" placeholder="Nom, matière, quartier, téléphone…" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={shown.length === 0} emptyText="Aucun enseignant dans cette catégorie.">
        {vue === 'table' ? (
          <div className="ad-table-wrap">
            <table className="ad-table">
              <thead>
                <tr><th>Enseignant</th><th>Statut</th><th>Matières</th><th>Zones</th><th className="num">Tarif</th><th className="num">Note</th><th className="num">Missions</th><th className="num">Propositions</th><th /></tr>
              </thead>
              <tbody>
                {shown.map((e) => {
                  const ch = data.data?.charge.get(e.id) ?? 0
                  const pc = data.data?.enCours.get(e.id) ?? 0
                  return (
                    <tr key={e.id} className={e.user.is_active === false ? 'off' : ''}>
                      <td>
                        <Link to={`/admin/enseignants/${e.id}`} className="ad-tcell-id">
                          <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={initialesDe(e.user.full_name)} size={32} />
                          <span><b>{e.user.full_name}{e.statut_validation === 'valide' && <BadgeCertifie />}</b><small>{e.user.phone ?? e.user.email}</small></span>
                        </Link>
                      </td>
                      <td>{e.statut_validation === 'valide' ? <BadgeCertifie label size={15} className="ad-cert" /> : <Bd s={ENS_STATUT[e.statut_validation]} />}</td>
                      <td className="ad-clip" title={e.specialites ?? ''}>{e.specialites || '—'}</td>
                      <td className="ad-clip" title={zonesTxt(zones.get(e.id) ?? [])}>{zonesTxt(zones.get(e.id) ?? []) || <span className="ks-mu">—</span>}</td>
                      <td className="num">{e.tarif_horaire ? fcfa(e.tarif_horaire) : '—'}</td>
                      <td className="num">{e.nombre_avis > 0 ? `★ ${e.note_sur_5.toFixed(1)}` : '—'}</td>
                      <td className="num">{ch}</td>
                      <td className="num">{data.data?.propsDisponibles ? pc : '—'}</td>
                      <td className="ad-tact">
                        {e.statut_validation === 'valide'
                          ? <button type="button" className="ks-btn sm p" onClick={() => setMatch(e)}><Icon name="sparkle" size={14} /> Matcher</button>
                          : <button type="button" className={`ks-btn sm ${e.statut_validation === 'en_attente' ? 'p' : ''}`} onClick={() => setReview(e)}>{e.statut_validation === 'en_attente' ? 'Examiner' : 'Dossier'}</button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ks-cards ad-profs">
            {shown.map((e) => (
              <article key={e.id} className={`ad-prof ${e.user.is_active === false ? 'off' : ''}`}>
                <div className="ad-prof-top">
                  <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={initialesDe(e.user.full_name)} size={44} />
                  <span className="ad-prof-id"><b><Link to={`/admin/enseignants/${e.id}`} className="ad-tlink">{e.user.full_name}</Link>{e.statut_validation === 'valide' && <BadgeCertifie />}</b><small>{e.user.phone ?? e.user.email}</small></span>
                  {e.statut_validation !== 'valide' && <Bd s={ENS_STATUT[e.statut_validation]} />}
                </div>
                <div className="ch-tags">
                  {(e.specialites ?? '').split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 3).map((x) => <span key={x}>{x}</span>)}
                </div>
                <small className="ks-mu ad-loc"><Icon name="pin" size={13} /> {zonesTxt(zones.get(e.id) ?? []) || 'Zones non renseignées'}</small>
                <div className="ad-prof-meta">
                  <span>{data.data?.charge.get(e.id) ?? 0} mission(s) · {e.nombre_avis > 0 ? `★ ${e.note_sur_5.toFixed(1)}` : 'sans avis'}</span>
                  <b>{fcfa(e.tarif_horaire)}/h</b>
                </div>
                <div className="ks-row">
                  <Link to={`/admin/enseignants/${e.id}`} className="ks-btn">Fiche</Link>
                  <button type="button" className="ks-btn" onClick={() => setReview(e)}>Dossier</button>
                  {e.statut_validation === 'valide' && <button type="button" className="ks-btn p" onClick={() => setMatch(e)}><Icon name="sparkle" size={14} /> Matcher</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </Loadable>

      {review && <DossierReview ens={review} onClose={() => setReview(null)} onDone={(close) => { if (close !== false) setReview(null); void data.reload() }} />}
      {match && (
        <MatchDemandes ens={match} zones={zones.get(match.id) ?? []} charge={data.data?.charge.get(match.id) ?? 0}
          onClose={() => setMatch(null)} onSent={() => void data.reload()} />
      )}
    </AppShell>
  )
}
