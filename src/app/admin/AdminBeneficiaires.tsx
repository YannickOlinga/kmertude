import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import { Bd, Field, Loadable, Modal } from '../ui'
import { EleveForm } from './ClientFiche'
import { LienEnseignant } from './Liens'
import { EN_COURS, loadClients, type ClientRow } from './clientsData'
import {
  deleteBeneficiaire, listBeneficiairesAdmin, listDemandesAdmin, listMissionsAdmin, reactiverBeneficiaire,
  type Beneficiaire, type DemandeAdmin, type Mission,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'

type Filtre = 'tous' | 'actifs' | 'suivis' | 'sans_suivi' | 'adultes' | 'inactifs'
const FILTRES: [Filtre, string][] = [
  ['tous', 'Tous'], ['actifs', 'Actifs'], ['suivis', 'En cours'], ['sans_suivi', 'Sans suivi'], ['adultes', 'Adultes'], ['inactifs', 'Désactivés'],
]

type Row = Beneficiaire & { famille: ClientRow | null; demandes: DemandeAdmin[]; missions: Mission[] }

async function load() {
  const [benefs, clients, demandes, missions] = await Promise.all([
    listBeneficiairesAdmin(), loadClients(), listDemandesAdmin().catch(() => [] as DemandeAdmin[]), listMissionsAdmin().catch(() => [] as Mission[]),
  ])
  const byFamille = new Map(clients.rows.filter((c) => c.familleId != null).map((c) => [c.familleId!, c]))
  const rows: Row[] = benefs.map((b) => ({
    ...b,
    famille: byFamille.get(b.famille_id) ?? null,
    demandes: demandes.filter((d) => d.beneficiaire_id === b.id),
    missions: missions.filter((m) => m.beneficiaire_id === b.id),
  })).sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.nom_complet.localeCompare(b.nom_complet))
  return { rows, clients: clients.rows }
}

// Ajout d'un élève : on choisit d'abord la famille, puis le formulaire habituel
function AjoutEleve({ clients, onClose, onDone }: { clients: ClientRow[]; onClose: () => void; onDone: () => void }) {
  const familles = clients.filter((c) => c.familleId != null && c.user.is_active)
  const [fid, setFid] = useState<number | null>(null)
  const [self, setSelf] = useState(false)
  if (fid != null) return <EleveForm familleId={fid} self={self} onCancel={onClose} onDone={onDone} />
  return (
    <Modal title="Ajouter un élève" onClose={onClose}>
      <Field label="Famille">
        <select defaultValue="" onChange={(e) => e.target.value && setFid(Number(e.target.value))}>
          <option value="" disabled>Choisir la famille…</option>
          {familles.map((c) => <option key={c.familleId} value={c.familleId!}>{c.user.full_name || c.user.username}{c.user.phone ? ` · ${c.user.phone}` : ''}</option>)}
        </select>
      </Field>
      <label className="ks-check"><input type="checkbox" checked={self} onChange={(e) => setSelf(e.target.checked)} /> C’est le titulaire du compte lui-même (apprenant adulte)</label>
      <p className="ks-sm ks-mu">La famille n’existe pas encore ? <Link to="/admin/clients">Créez d’abord le compte client</Link>.</p>
      <div className="ks-row"><button type="button" className="ks-btn" onClick={onClose}>Annuler</button></div>
    </Modal>
  )
}

// /admin/beneficiaires — tous les élèves / apprenants : suivi, fiche, activation
export default function AdminBeneficiaires() {
  const data = useApi(load)
  const [filtre, setFiltre] = useState<Filtre>('actifs')
  const [q, setQ] = useState('')
  const [classe, setClasse] = useState('')
  const [edit, setEdit] = useState<Row | null>(null)
  const [adding, setAdding] = useState(false)

  const all = data.data?.rows ?? []
  const suivi = (r: Row) => r.missions.some((m) => m.status === 'active') || r.demandes.some((d) => EN_COURS.includes(d.statut))
  const match = (r: Row, f: Filtre) =>
    f === 'tous' ? true : f === 'actifs' ? r.is_active : f === 'inactifs' ? !r.is_active
      : f === 'adultes' ? r.user_id != null : f === 'suivis' ? r.is_active && suivi(r) : r.is_active && !suivi(r)
  const classes = [...new Set(all.map((r) => r.classe_niveau))].sort()
  const needle = q.trim().toLowerCase()
  const shown = all.filter((r) => match(r, filtre))
    .filter((r) => !classe || r.classe_niveau === classe)
    .filter((r) => !needle || [r.nom_complet, r.etablissement_scolaire, r.classe_niveau, r.famille?.user.full_name, r.famille?.user.phone].some((x) => x?.toLowerCase().includes(needle)))

  const toggle = async (r: Row) => {
    if (r.is_active && !window.confirm(`Désactiver ${r.prenom} ? Aucune nouvelle demande ne pourra être faite pour cet élève.`)) return
    try { if (r.is_active) await deleteBeneficiaire(r.id); else await reactiverBeneficiaire(r.id); void data.reload() } catch (x) { window.alert(errorMessage(x)) }
  }

  return (
    <AppShell wide>
      <PageHero eyebrow="Back-office" title="Élèves"
        text={data.data ? `${all.filter((r) => r.is_active).length} élève(s) actif(s) · ${all.filter((r) => r.is_active && suivi(r)).length} en cours de suivi · ${all.filter((r) => r.is_active && !suivi(r)).length} sans suivi` : 'Tous les bénéficiaires : enfants et apprenants adultes.'}
        action={<button type="button" className="ks-btn ch-hero-cta" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Ajouter un élève</button>} />

      <div className="ad-seg" role="tablist">
        {FILTRES.map(([f, l]) => (
          <button key={f} type="button" role="tab" aria-selected={filtre === f} className={filtre === f ? 'on' : ''} onClick={() => setFiltre(f)}>
            {l} <span>{data.data ? all.filter((r) => match(r, f)).length : '…'}</span>
          </button>
        ))}
      </div>
      <div className="ad-tools">
        <input className="ks-input" type="search" placeholder="Élève, famille, établissement, téléphone…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="ks-input" value={classe} onChange={(e) => setClasse(e.target.value)} aria-label="Classe">
          <option value="">Toutes les classes</option>
          {classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={shown.length === 0} emptyText="Aucun élève dans cette catégorie.">
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>Élève</th><th>Classe</th><th>Établissement</th><th>Famille</th><th>Suivi</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {shown.map((r) => {
                const actives = r.missions.filter((m) => m.status === 'active')
                const enCours = r.demandes.filter((d) => EN_COURS.includes(d.statut))
                return (
                  <tr key={r.id} className={r.is_active ? '' : 'off'}>
                    <td>
                      <span className="ad-tcell-id">
                        <EleveAvatar avatar={avatarDe(r)} prenom={r.prenom} graine={graineDe(r)} size={32} />
                        <span>
                          <b><Link to={`/admin/beneficiaires/${r.id}`} className="ad-tlink">{r.nom_complet}</Link>{r.user_id != null && <em className="cf2-tag">Adulte</em>}</b>
                          {r.notes_administratives ? <small title={r.notes_administratives}><Icon name="pen" size={11} /> {r.notes_administratives}</small> : r.besoins_specifiques ? <small>{r.besoins_specifiques}</small> : null}
                        </span>
                      </span>
                    </td>
                    <td>{r.classe_niveau}{r.serie ? ` · ${r.serie}` : ''}</td>
                    <td className="ad-clip" title={r.etablissement_scolaire ?? ''}>{r.etablissement_scolaire || <span className="ks-mu">—</span>}</td>
                    <td>
                      {r.famille
                        ? <Link to={`/admin/clients/${r.famille.user.id}`} className="ad-tlink">{r.famille.user.full_name || r.famille.user.username}</Link>
                        : <span className="ks-mu">Famille #{r.famille_id}</span>}
                    </td>
                    <td>
                      <span className="ad-chips">
                        {actives.map((m) => (
                          <span key={`m${m.id}`} className="ad-suivi">
                            <span className="ks-bd ok">{m.matiere}</span>
                            <LienEnseignant id={m.enseignant_id} avatar={false} />
                          </span>
                        ))}
                        {enCours.map((d) => <Link key={`d${d.id}`} to={`/admin/demandes?id=${d.id}`} className="ks-bd wn">{d.matiere} · à pourvoir</Link>)}
                        {actives.length + enCours.length === 0 && <span className="ks-mu ks-sm">Aucun</span>}
                      </span>
                    </td>
                    <td><Bd s={r.is_active ? { label: 'Actif', tone: 'ok' } : { label: 'Désactivé' }} /></td>
                    <td className="ad-tact">
                      <Link to={`/admin/beneficiaires/${r.id}/progression`} className="cf2-ibtn" title="Progression" aria-label={`Progression de ${r.prenom}`}><Icon name="trend" size={15} /></Link>
                      <button type="button" className="cf2-ibtn" title="Modifier" aria-label={`Modifier ${r.prenom}`} onClick={() => setEdit(r)}><Icon name="pen" size={15} /></button>
                      {r.famille && r.is_active && (
                        <Link to={`/admin/clients/${r.famille.user.id}?onglet=demandes`} className="cf2-ibtn" title="Nouvelle demande pour cet élève" aria-label="Nouvelle demande"><Icon name="plus" size={15} /></Link>
                      )}
                      <button type="button" className="ks-btn sm" onClick={() => toggle(r)}>{r.is_active ? 'Désactiver' : 'Réactiver'}</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Loadable>

      {edit && <EleveForm familleId={edit.famille_id} edit={edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); void data.reload() }} />}
      {adding && data.data && <AjoutEleve clients={data.data.clients} onClose={() => setAdding(false)} onDone={() => { setAdding(false); void data.reload() }} />}
    </AppShell>
  )
}
