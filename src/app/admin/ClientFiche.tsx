import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import AppShell from '../AppShell'
import { Icon, type IconName } from '../icons'
import { AvatarPicker, EleveAvatar } from '../EleveAvatar'
import { avatarCompte, avatarDe, graineCompte, graineDe, initialesDe, memoriserAvatar } from '../../lib/avatarEleve'
import { Bd, Field, Loadable, Modal, Msg, Seg, SelectOther, type Status } from '../ui'
import { AdresseFields } from '../fields'
import { EMPTY_ADRESSE, useReferentiels, type Adresse } from '../referentiels'
import AccountEditor from './AccountEditor'
import { EN_COURS, facturesDues, loadClients, type ClientRow } from './clientsData'
import {
  DEMANDE_STATUT, FACTURE_STATUT, MISSION_STATUS, MODALITE_LABEL, PAYMENT_STATUS,
  annulerDemande, annulerFacture, createAutoBeneficiaireFor, createBeneficiaireFor, createDemandeFor, creerAvoir, dateFr, deleteBeneficiaire,
  emettreFacture, fcfa, genererFacturesMensuelles, getEncours, getFamille, listBeneficiairesAdmin, listDemandesAdmin, listFacturesAdmin,
  listMissionsAdmin, listPaymentsAdmin, rapprochementManuel, reactiverBeneficiaire, updateBeneficiaire, updateFamille, updateMission,
  type Beneficiaire, type DemandeAdmin, type Facture, type Mission, type MissionStatus, type Modalite,
} from '../../lib/backend'
import { composerTelephone, localCamerounais, MSG_MOMO, telephoneValide } from '../../lib/telephone'
import { ChampTelephone } from '../../components/IndicatifPays'
import { lienTel } from '../../lib/securite'
import type { User } from '../../lib/session'
import { classeAvecSerie, erreurFicheEleve } from '../../lib/classes'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'
import DispoPicker from '../DispoPicker'
import MissionRapports from '../MissionRapports'
import { LienEleve, LienEnseignant } from './Liens'
import ExportMenu from '../ExportMenu'
import PartageMenu from '../PartageMenu'
import { exporterFicheCsv, exporterFichePdf, type Fiche } from '../../lib/exportFiche'

type Tab = 'eleves' | 'demandes' | 'missions' | 'factures' | 'paiements' | 'compte'
const TABS: [Tab, string, IconName][] = [
  ['eleves', 'Élèves', 'users'], ['demandes', 'Demandes', 'list'], ['missions', 'Missions', 'book'],
  ['factures', 'Factures', 'receipt'], ['paiements', 'Paiements', 'wallet'], ['compte', 'Compte & réglages', 'user'],
]
const parseInt0 = (v: string) => Number.parseInt(v.replace(/\D/g, ''), 10) || 0

/* ---------- Petits blocs ---------- */

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="cf2-section">
      <div className="cf2-section-head"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  )
}
export function Empty({ icon, text }: { icon: IconName; text: string }) {
  return <div className="cf2-empty"><span><Icon name={icon} size={20} /></span><p>{text}</p></div>
}

/* ---------- Élèves ---------- */

export function EleveForm({ familleId, edit, self, onDone, onCancel }: { familleId: number; edit?: Beneficiaire; self?: boolean; onDone: () => void; onCancel: () => void }) {
  const refs = useReferentiels()
  const [f, setF] = useState({
    prenom: edit?.prenom ?? '', nom: edit?.nom ?? '', classe_niveau: edit?.classe_niveau ?? (self ? 'Adulte' : ''), serie: edit?.serie ?? '',
    etablissement_scolaire: edit?.etablissement_scolaire ?? '', besoins_specifiques: edit?.besoins_specifiques ?? '',
    notes_administratives: edit?.notes_administratives ?? '',
  })
  const [avatar, setAvatar] = useState<string | null>(edit ? avatarDe(edit) : null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const series = refs?.systeme_educatif.series_secondaire ?? []
  const seriesOptions = f.serie && !series.includes(f.serie) ? [...series, f.serie] : series
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v, ...(k === 'classe_niveau' && !classeAvecSerie(v) ? { serie: '' } : {}) }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const incoherent = erreurFicheEleve(f, { identite: !self || Boolean(f.prenom.trim() || f.nom.trim()), series })
    if (incoherent) { setErr(incoherent); return }
    const data = {
      prenom: f.prenom.trim(), nom: f.nom.trim(), classe_niveau: f.classe_niveau, serie: f.serie || null,
      etablissement_scolaire: f.etablissement_scolaire.trim() || null, besoins_specifiques: f.besoins_specifiques.trim() || null,
      avatar,
    }
    const notes = f.notes_administratives.trim() || null
    setBusy(true)
    setErr('')
    try {
      if (edit) {
        const b = await updateBeneficiaire(edit.id, { ...data, notes_administratives: notes })
        if (b?.avatar === undefined) memoriserAvatar(edit.id, avatar)
      } else {
        const b = self
          ? await createAutoBeneficiaireFor(familleId, { ...data, prenom: data.prenom || undefined, nom: data.nom || undefined })
          : await createBeneficiaireFor(familleId, data)
        if (b.avatar === undefined) memoriserAvatar(b.id, avatar)
        if (notes) await updateBeneficiaire(b.id, { notes_administratives: notes }).catch(() => null)
      }
      onDone()
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  return (
    <Modal title={edit ? `Modifier ${edit.prenom}` : self ? 'Profil apprenant adulte' : 'Ajouter un élève'} onClose={onCancel}>
      <form onSubmit={submit} noValidate>
        <AvatarPicker value={avatar} onChange={setAvatar} prenom={f.prenom || (self ? '?' : '')} graine={graineDe(f) || 'nouveau'} />
        <div className="ks-g2">
          <Field required={!self} label={`Prénom${self ? ' (facultatif)' : ''}`}><input value={f.prenom} onChange={(e) => set('prenom', e.target.value)} /></Field>
          <Field required={!self} label={`Nom${self ? ' (facultatif)' : ''}`}><input value={f.nom} onChange={(e) => set('nom', e.target.value)} /></Field>
        </div>
        <SelectOther required label="Niveau" options={[...(refs?.systeme_educatif.toutes_les_classes ?? []), 'Adulte']} value={f.classe_niveau} onChange={(v) => set('classe_niveau', v)} />
        {classeAvecSerie(f.classe_niveau) && <SelectOther label="Série (facultatif)" other={false} options={seriesOptions} value={f.serie} onChange={(v) => set('serie', v)} placeholder="Aucune" />}
        <Field label="Établissement"><input value={f.etablissement_scolaire} onChange={(e) => set('etablissement_scolaire', e.target.value)} /></Field>
        <Field label="Besoins spécifiques (visibles par l’enseignant)"><textarea rows={2} value={f.besoins_specifiques} onChange={(e) => set('besoins_specifiques', e.target.value)} /></Field>
        <Field label="Notes internes (équipe uniquement)"><textarea rows={2} value={f.notes_administratives} onChange={(e) => set('notes_administratives', e.target.value)} /></Field>
        <Msg error={err} />
        <div className="ks-row">
          <button type="button" className="ks-btn" onClick={onCancel}>Annuler</button>
          <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Eleves({ familleId, eleves, reload }: { familleId: number; eleves: Beneficiaire[]; reload: () => void }) {
  const [form, setForm] = useState<null | 'new' | 'self' | Beneficiaire>(null)
  const toggle = async (b: Beneficiaire) => {
    if (b.is_active && !window.confirm(`Désactiver ${b.prenom} ? Aucune nouvelle demande ne pourra être faite pour cet élève.`)) return
    try { if (b.is_active) await deleteBeneficiaire(b.id); else await reactiverBeneficiaire(b.id); reload() } catch (x) { window.alert(errorMessage(x)) }
  }
  const hasSelf = eleves.some((b) => b.user_id != null)
  return (
    <Section title="Élèves" action={
      <span className="cf2-actions">
        {!hasSelf && <button type="button" className="ks-btn sm" onClick={() => setForm('self')}>Profil adulte</button>}
        <button type="button" className="ks-btn sm p" onClick={() => setForm('new')}><Icon name="plus" size={14} /> Ajouter un élève</button>
      </span>
    }>
      {eleves.length === 0 ? <Empty icon="users" text="Aucun élève. Ajoutez l’enfant ou créez le profil de l’apprenant adulte." /> : (
        <ul className="cf2-rows">
          {eleves.map((b) => (
            <li key={b.id} className={b.is_active ? '' : 'off'}>
              <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={36} />
              <span className="cf2-main">
                <b><Link to={`/admin/beneficiaires/${b.id}`} className="ad-tlink">{b.nom_complet}</Link>{b.user_id != null && <em className="cf2-tag">Adulte</em>}</b>
                <small>{[b.classe_niveau, b.serie && `Série ${b.serie}`, b.etablissement_scolaire].filter(Boolean).join(' · ')}</small>
                {b.besoins_specifiques && <small>{b.besoins_specifiques}</small>}
              </span>
              <Bd s={b.is_active ? { label: 'Actif', tone: 'ok' } : { label: 'Désactivé' }} />
              <span className="cf2-actions">
                <button type="button" className="cf2-ibtn" title="Modifier" aria-label={`Modifier ${b.prenom}`} onClick={() => setForm(b)}><Icon name="pen" size={15} /></button>
                <button type="button" className="ks-btn sm" onClick={() => toggle(b)}>{b.is_active ? 'Désactiver' : 'Réactiver'}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {form && (
        <EleveForm familleId={familleId} edit={typeof form === 'object' ? form : undefined} self={form === 'self'}
          onCancel={() => setForm(null)} onDone={() => { setForm(null); reload() }} />
      )}
    </Section>
  )
}

/* ---------- Demandes ---------- */

function DemandeForm({ familleId, eleves, onDone, onCancel }: { familleId: number; eleves: Beneficiaire[]; onDone: (d: { id: number }) => void; onCancel: () => void }) {
  const refs = useReferentiels()
  const actifs = eleves.filter((b) => b.is_active)
  const [benef, setBenef] = useState<number>(actifs[0]?.id ?? 0)
  const eleve = actifs.find((b) => b.id === benef)
  const [matiere, setMatiere] = useState('')
  const [niveau, setNiveau] = useState(eleve?.classe_niveau ?? '')
  const [modalite, setModalite] = useState<Modalite>('presentiel')
  const [adresse, setAdresse] = useState<Adresse>(EMPTY_ADRESSE)
  const [heures, setHeures] = useState('2')
  const [dispo, setDispo] = useState('')
  const [objectifs, setObjectifs] = useState('')
  const [tarif, setTarif] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!benef) { setErr('Choisissez l’élève.'); return }
    if (!matiere || !(niveau || eleve?.classe_niveau)) { setErr('Matière et niveau sont obligatoires.'); return }
    if (!adresse.ville || !adresse.quartier) { setErr('Ville et quartier sont obligatoires.'); return }
    setBusy(true)
    setErr('')
    try {
      const d = await createDemandeFor(familleId, {
        beneficiaire_id: benef, matiere, niveau: niveau || eleve!.classe_niveau, modalite,
        localisation_ville: adresse.ville, commune_arrondissement: adresse.arrondissement || null, localisation_quartier: adresse.quartier,
        localisation_point_repere: adresse.repere?.trim() || null, heures_semaine_souhaitees: Math.max(1, parseInt0(heures)),
        disponibilites: dispo.trim() || null, objectifs: objectifs.trim() || null, tarif_horaire_client: parseInt0(tarif) || null,
      })
      onDone(d)
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  return (
    <Modal wide title="Nouvelle demande de cours" onClose={onCancel}>
      {actifs.length === 0 ? (
        <><p>Ajoutez d’abord un élève actif à cette famille.</p><button type="button" className="ks-btn" onClick={onCancel}>Fermer</button></>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="ks-g2">
            <Field required label="Élève">
              <select value={benef} onChange={(e) => { const id = Number(e.target.value); setBenef(id); setNiveau(actifs.find((b) => b.id === id)?.classe_niveau ?? '') }}>
                {actifs.map((b) => <option key={b.id} value={b.id}>{b.nom_complet} · {b.classe_niveau}</option>)}
              </select>
            </Field>
            <SelectOther required label="Niveau" options={refs?.systeme_educatif.toutes_les_classes ?? []} value={niveau} onChange={setNiveau} />
          </div>
          <SelectOther required label="Matière" options={refs?.systeme_educatif.matieres_courantes ?? []} value={matiere} onChange={setMatiere} />
          <div className="ks-f">Modalité</div>
          <Seg value={modalite} onChange={setModalite} options={[['presentiel', 'À domicile'], ['en_ligne', 'En ligne'], ['hybride', 'Hybride']]} />
          <div className="ks-g2 cf2-adresse"><AdresseFields value={adresse} onChange={setAdresse} requis={['ville', 'quartier']} /></div>
          <div className="ks-g2">
            <Field label="Heures par semaine"><input type="number" min={1} max={40} value={heures} onChange={(e) => setHeures(e.target.value)} /></Field>
            <Field label="Tarif client (FCFA/h, facultatif)"><input inputMode="numeric" value={tarif} onChange={(e) => setTarif(e.target.value)} placeholder="Peut être fixé à la qualification" /></Field>
          </div>
          <DispoPicker value={dispo} onChange={setDispo} optional />
          <Field label="Objectifs"><textarea rows={2} value={objectifs} onChange={(e) => setObjectifs(e.target.value)} /></Field>
          <Msg error={err} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={onCancel}>Annuler</button>
            <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Création…' : 'Créer la demande'}</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function Demandes({ familleId, eleves, demandes, reload }: { familleId: number; eleves: Beneficiaire[]; demandes: DemandeAdmin[]; reload: () => void }) {
  const [form, setForm] = useState(false)
  const [created, setCreated] = useState<number | null>(null)
  const nom = (id: number) => eleves.find((b) => b.id === id)?.prenom ?? '—'
  const annuler = async (d: DemandeAdmin) => {
    if (!window.confirm(`Annuler la demande D-${d.id} (${d.matiere}) ? Les propositions en attente seront annulées.`)) return
    try { await annulerDemande(d.id); reload() } catch (x) { window.alert(errorMessage(x)) }
  }
  return (
    <Section title="Demandes de cours" action={<button type="button" className="ks-btn sm p" onClick={() => setForm(true)}><Icon name="plus" size={14} /> Nouvelle demande</button>}>
      {created && (
        <div className="ks-al ok cf2-flash">
          Demande D-{created} créée. <Link to={`/admin/demandes?id=${created}`}>La qualifier et proposer un enseignant →</Link>
        </div>
      )}
      {demandes.length === 0 ? <Empty icon="list" text="Aucune demande. Créez-en une après l’appel avec la famille." /> : (
        <ul className="cf2-rows">
          {[...demandes].sort((a, b) => b.date_soumission.localeCompare(a.date_soumission)).map((d) => (
            <li key={d.id}>
              <span className="cf2-main">
                <b>{d.matiere} · {d.niveau} <span className="cf2-ref">D-{d.id}</span></b>
                <small><Link to={`/admin/beneficiaires/${d.beneficiaire_id}`} className="ad-tlink">{nom(d.beneficiaire_id)}</Link> · {MODALITE_LABEL[d.modalite]} · {d.localisation_quartier}, {d.localisation_ville} · {dateFr(d.date_soumission)}</small>
                <small>{d.tarif_horaire_client ? `Tarif client ${fcfa(d.tarif_horaire_client)}/h` : 'Tarif à fixer'} · {d.heures_semaine_souhaitees} h/sem</small>
              </span>
              <Bd s={DEMANDE_STATUT[d.statut]} />
              <span className="cf2-actions">
                <Link to={`/admin/demandes?id=${d.id}`} className={`ks-btn sm ${EN_COURS.includes(d.statut) ? 'p' : ''}`}>{EN_COURS.includes(d.statut) ? 'Traiter' : 'Détails'}</Link>
                {EN_COURS.includes(d.statut) && <button type="button" className="ks-btn sm er" onClick={() => annuler(d)}>Annuler</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {form && <DemandeForm familleId={familleId} eleves={eleves} onCancel={() => setForm(false)} onDone={(d) => { setForm(false); setCreated(d.id); reload() }} />}
    </Section>
  )
}

/* ---------- Missions ---------- */

const MISSION_CHOIX: [MissionStatus, string][] = [['active', 'Active'], ['paused', 'En pause'], ['completed', 'Terminée'], ['cancelled', 'Annulée']]

function MissionEdit({ m, onDone, onCancel }: { m: Mission; onDone: () => void; onCancel: () => void }) {
  const [status, setStatus] = useState<MissionStatus>(m.status)
  const [heures, setHeures] = useState(String(m.nombre_heures_prevues ?? ''))
  const [tc, setTc] = useState(String(m.tarif_horaire ?? ''))
  const [tp, setTp] = useState(String(m.tarif_horaire_enseignant ?? ''))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const client = parseInt0(tc)
  const prof = parseInt0(tp)
  const save = async () => {
    if (status === 'cancelled' && m.status !== 'cancelled' && !window.confirm('Annuler cette mission ? Les séances futures ne seront plus planifiables.')) return
    setBusy(true)
    setErr('')
    try {
      await updateMission(m.id, { status, nombre_heures_prevues: parseInt0(heures) || null, tarif_horaire: client || undefined, tarif_horaire_enseignant: prof || null })
      onDone()
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  return (
    <Modal title={`Mission · ${m.matiere}`} onClose={onCancel}>
      <Field label="Statut">
        <select value={status} onChange={(e) => setStatus(e.target.value as MissionStatus)}>
          {MISSION_CHOIX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <div className="ks-g2">
        <Field label="Tarif client (FCFA/h)"><input inputMode="numeric" value={tc} onChange={(e) => setTc(e.target.value)} /></Field>
        <Field label="Tarif enseignant (FCFA/h)"><input inputMode="numeric" value={tp} onChange={(e) => setTp(e.target.value)} /></Field>
      </div>
      {client > 0 && prof > 0 && <p className={`ks-sm ${client - prof > 0 ? 'ks-okmsg' : 'ks-err'}`}>Marge : {fcfa(client - prof)}/h</p>}
      <Field label="Heures prévues (total)"><input type="number" min={0} value={heures} onChange={(e) => setHeures(e.target.value)} /></Field>
      <Msg error={err} />
      <div className="ks-row">
        <button type="button" className="ks-btn" onClick={onCancel}>Annuler</button>
        <button type="button" className="ks-btn p" disabled={busy} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </Modal>
  )
}

function MissionDetails({ m, onClose }: { m: Mission; onClose: () => void }) {
  return (
    <Modal wide title={`Mission · ${m.matiere}${m.niveau ? ` · ${m.niveau}` : ''}`} onClose={onClose}>
      <dl className="dd-facts">
        <div><dt>Élève</dt><dd><LienEleve id={m.beneficiaire_id} repli={m.beneficiaire?.prenom ?? m.titre} /></dd></div>
        <div><dt>Enseignant</dt><dd><LienEnseignant id={m.enseignant_id} /></dd></div>
        <div><dt>Statut</dt><dd>{MISSION_STATUS[m.status].label}</dd></div>
        <div><dt>Début</dt><dd>{dateFr(m.date_debut)}</dd></div>
        <div><dt>Heures</dt><dd>{m.nombre_heures_realisees} h{m.nombre_heures_prevues ? ` / ${m.nombre_heures_prevues} h` : ''}</dd></div>
        <div><dt>Tarifs</dt><dd>{fcfa(m.tarif_horaire)}/h<small>Enseignant {m.tarif_horaire_enseignant ? `${fcfa(m.tarif_horaire_enseignant)}/h` : '—'}</small></dd></div>
        {m.demande_cours_id && <div className="full"><dt>Demande d’origine</dt><dd><Link to={`/admin/demandes?id=${m.demande_cours_id}`} className="ad-tlink">D-{m.demande_cours_id}</Link></dd></div>}
      </dl>
      <h3 className="cf2-sub">Rapports de l’enseignant</h3>
      <MissionRapports missionId={m.id} />
    </Modal>
  )
}

function Missions({ missions, reload }: { missions: Mission[]; reload: () => void }) {
  const [edit, setEdit] = useState<Mission | null>(null)
  const [details, setDetails] = useState<Mission | null>(null)
  return (
    <Section title="Missions">
      {missions.length === 0 ? <Empty icon="book" text="Aucune mission : elle est créée quand une affectation est confirmée." /> : (
        <ul className="cf2-rows">
          {missions.map((m) => {
            const pct = m.nombre_heures_prevues ? Math.min(100, Math.round((m.nombre_heures_realisees / m.nombre_heures_prevues) * 100)) : null
            return (
              <li key={m.id}>
                <span className="cf2-main">
                  <b>{m.matiere}{m.niveau ? ` · ${m.niveau}` : ''}</b>
                  <small className="ef-who">
                    <LienEleve id={m.beneficiaire_id} role repli={m.beneficiaire?.prenom ?? m.titre} />
                    <LienEnseignant id={m.enseignant_id} role />
                  </small>
                  <small>Depuis le {dateFr(m.date_debut)} · {m.nombre_heures_realisees} h{m.nombre_heures_prevues ? ` / ${m.nombre_heures_prevues} h` : ''}</small>
                  <small>Client {fcfa(m.tarif_horaire)}/h · Enseignant {m.tarif_horaire_enseignant ? `${fcfa(m.tarif_horaire_enseignant)}/h` : '—'}</small>
                  {pct != null && <i className="cm-bar cf2-bar"><i style={{ width: `${pct}%` }} /></i>}
                </span>
                <Bd s={MISSION_STATUS[m.status]} />
                <span className="cf2-actions">
                  <button type="button" className="ks-btn sm" onClick={() => setDetails(m)}>Détails</button>
                  <button type="button" className="ks-btn sm" onClick={() => setEdit(m)}>Gérer</button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {edit && <MissionEdit m={edit} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); reload() }} />}
      {details && <MissionDetails m={details} onClose={() => setDetails(null)} />}
    </Section>
  )
}

/* ---------- Factures ---------- */

const moisPrecedent = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7) }
const bornes = (mois: string) => {
  const [y, m] = mois.split('-').map(Number) as [number, number]
  const fin = new Date(Date.UTC(y, m, 0))
  return { periode_debut: `${mois}-01`, periode_fin: fin.toISOString().slice(0, 10) }
}
const factureStatus = (f: Facture): Status => (f.statut === 'en_retard' ? { label: 'En retard', tone: 'er' } : FACTURE_STATUT[f.statut])

function Factures({ familleId, factures, reload }: { familleId: number; factures: Facture[]; reload: () => void }) {
  const [mois, setMois] = useState(moisPrecedent)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [action, setAction] = useState<{ f: Facture; kind: 'avoir' | 'annuler' } | null>(null)
  const [motif, setMotif] = useState('')
  const [montant, setMontant] = useState('')

  const generer = async () => {
    setBusy('gen')
    setMsg({})
    try {
      const l = await genererFacturesMensuelles({ ...bornes(mois), famille_id: familleId })
      setMsg({ ok: l.length ? `${l.length} facture(s) générée(s) en brouillon : vérifiez puis émettez.` : 'Aucune séance validée à facturer sur cette période.' })
      reload()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(null) }
  }
  const emettre = async (f: Facture) => {
    setBusy(`e${f.id}`)
    try { await emettreFacture(f.id); reload() } catch (x) { window.alert(errorMessage(x)) } finally { setBusy(null) }
  }
  const valider = async () => {
    if (!action) return
    if (motif.trim().length < 3) { setMsg({ error: 'Indiquez un motif.' }); return }
    setBusy('act')
    setMsg({})
    try {
      if (action.kind === 'annuler') await annulerFacture(action.f.id, motif.trim())
      else await creerAvoir(action.f.id, motif.trim(), parseInt0(montant) || null)
      setAction(null)
      setMsg({ ok: action.kind === 'annuler' ? 'Facture annulée.' : 'Avoir créé.' })
      reload()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(null) }
  }

  return (
    <Section title="Factures" action={
      <span className="cf2-actions cf2-gen">
        <input type="month" className="ks-input" value={mois} onChange={(e) => setMois(e.target.value)} aria-label="Mois à facturer" />
        <button type="button" className="ks-btn sm p" disabled={busy !== null} onClick={generer}>{busy === 'gen' ? 'Génération…' : 'Générer la facture'}</button>
      </span>
    }>
      <Msg {...msg} />
      {factures.length === 0 ? <Empty icon="receipt" text="Aucune facture. Générez la facture du mois une fois les séances validées." /> : (
        <ul className="cf2-rows">
          {[...factures].sort((a, b) => b.periode_debut.localeCompare(a.periode_debut)).map((f) => (
            <li key={f.id} className={f.statut === 'annulee' ? 'off' : ''}>
              <span className="cf2-main">
                <b>{f.numero_facture}{f.type_facture !== 'standard' && <em className="cf2-tag">{f.type_facture === 'avoir' ? 'Avoir' : 'Rectif.'}</em>}</b>
                <small>{dateFr(f.periode_debut)} → {dateFr(f.periode_fin)} · échéance {dateFr(f.date_echeance)}</small>
              </span>
              <span className="cf2-amt">
                <b>{fcfa(f.montant_total_fcfa)}</b>
                {!f.est_soldee && f.montant_solde_du_fcfa > 0 && f.statut !== 'brouillon' && <small>reste {fcfa(f.montant_solde_du_fcfa)}</small>}
              </span>
              <Bd s={factureStatus(f)} />
              <span className="cf2-actions">
                {f.statut === 'brouillon' && <button type="button" className="ks-btn sm p" disabled={busy !== null} onClick={() => emettre(f)}>{busy === `e${f.id}` ? '…' : 'Émettre'}</button>}
                {['emise', 'partiellement_payee', 'en_retard', 'payee'].includes(f.statut) && f.type_facture === 'standard' && (
                  <button type="button" className="ks-btn sm" onClick={() => { setAction({ f, kind: 'avoir' }); setMotif(''); setMontant('') }}>Avoir</button>
                )}
                {['brouillon', 'emise'].includes(f.statut) && (
                  <button type="button" className="ks-btn sm er" onClick={() => { setAction({ f, kind: 'annuler' }); setMotif('') }}>Annuler</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {action && (
        <Modal title={action.kind === 'annuler' ? `Annuler ${action.f.numero_facture}` : `Avoir sur ${action.f.numero_facture}`} onClose={() => setAction(null)}>
          {action.kind === 'avoir' && (
            <Field label={`Montant de l’avoir (FCFA) — vide = totalité (${fcfa(action.f.montant_total_fcfa)})`}>
              <input inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value)} />
            </Field>
          )}
          <Field required label="Motif (visible dans l’historique)"><textarea rows={2} value={motif} onChange={(e) => setMotif(e.target.value)} /></Field>
          <Msg error={msg.error} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={() => setAction(null)}>Fermer</button>
            <button type="button" className={`ks-btn ${action.kind === 'annuler' ? 'er' : 'p'}`} disabled={busy !== null} onClick={valider}>
              {action.kind === 'annuler' ? 'Annuler la facture' : 'Créer l’avoir'}
            </button>
          </div>
        </Modal>
      )}
    </Section>
  )
}

/* ---------- Paiements ---------- */

function Paiements({ familleId, user }: { familleId: number; user: User }) {
  const pays = useApi(() => listPaymentsAdmin(familleId), [familleId])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ montant: '', op: 'mtn_momo' as 'mtn_momo' | 'orange_money', ref: '', note: '', tel: localCamerounais(user.phone) })
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const montant = parseInt0(f.montant)
    if (montant < 100) { setMsg({ error: 'Montant minimum : 100 FCFA.' }); return }
    if (!f.ref.trim() || f.note.trim().length < 3) { setMsg({ error: 'Référence du SMS et note de rapprochement obligatoires.' }); return }
    if (f.tel.trim() && !telephoneValide('CM', f.tel)) { setMsg({ error: MSG_MOMO }); return }
    setBusy(true)
    setMsg({})
    try {
      const p = await rapprochementManuel({
        famille_id: familleId, montant, moyen_paiement: f.op, reference_sms_recu: f.ref.trim(), note_rapprochement: f.note.trim(),
        numero_telephone_payeur: f.tel.trim() ? composerTelephone('CM', f.tel) : null,
      })
      const ventil = p.allocations.map((a) => `${a.numero_facture ?? `#${a.facture_id}`} : ${fcfa(a.montant_alloue)}`).join(' · ')
      setMsg({ ok: `Paiement de ${fcfa(montant)} enregistré${ventil ? ` — ${ventil}` : ''}.` })
      setOpen(false)
      setF((x) => ({ ...x, montant: '', ref: '', note: '' }))
      void pays.reload()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }
  return (
    <Section title="Paiements" action={<button type="button" className="ks-btn sm p" onClick={() => { setOpen(true); setMsg({}) }}><Icon name="plus" size={14} /> Enregistrer un paiement</button>}>
      <Msg ok={msg.ok} error={open ? undefined : msg.error} />
      <Loadable loading={pays.loading} error={pays.error} onRetry={pays.reload}>
        {(pays.data ?? []).length === 0 ? <Empty icon="wallet" text="Aucun paiement reçu pour cette famille." /> : (
          <ul className="cf2-rows">
            {pays.data!.map((p) => (
              <li key={p.id}>
                <span className="cf2-main">
                  <b>{fcfa(p.montant)}</b>
                  <small>{dateFr(p.date_paiement ?? p.created_at, true)} · {p.moyen_paiement === 'orange_money' ? 'Orange Money' : p.moyen_paiement === 'mtn_momo' ? 'MTN MoMo' : p.moyen_paiement ?? '—'}{p.reference_interne ? ` · ${p.reference_interne}` : ''}</small>
                  {p.note_rapprochement && <small>{p.note_rapprochement}</small>}
                </span>
                <Bd s={PAYMENT_STATUS[p.status]} />
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      {open && (
        <Modal title="Enregistrer un paiement reçu" onClose={() => setOpen(false)}>
          <form onSubmit={submit} noValidate>
            <p className="ks-sm ks-mu" style={{ marginTop: 0 }}>Le montant est réparti automatiquement sur les factures les plus anciennes.</p>
            <Seg value={f.op} onChange={(op) => setF({ ...f, op })} options={[['mtn_momo', 'MTN MoMo'], ['orange_money', 'Orange Money']]} />
            <div className="ks-g2">
              <Field required label="Montant reçu (FCFA)"><input inputMode="numeric" value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} /></Field>
              <Field label="Numéro payeur (facultatif)"><ChampTelephone fixe value={{ pays: 'CM', local: f.tel }} onChange={(t) => setF({ ...f, tel: t.local })} /></Field>
            </div>
            <Field required label="Référence du SMS reçu"><input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} placeholder="Ex. MP2611.1234.A56789" /></Field>
            <Field required label="Note de rapprochement"><textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
            <Msg error={msg.error} />
            <div className="ks-row">
              <button type="button" className="ks-btn" onClick={() => setOpen(false)}>Annuler</button>
              <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </Modal>
      )}
    </Section>
  )
}

/* ---------- Compte & réglages ---------- */

function Reglages({ familleId, onSaved }: { familleId: number; onSaved: () => void }) {
  const fam = useApi(async () => {
    const [f, enc] = await Promise.all([getFamille(familleId), getEncours(familleId).catch(() => null)])
    return { f: f as typeof f & { preferences?: string | null; plafond_encours?: number; delai_grace_jours?: number }, enc }
  }, [familleId])
  const [form, setForm] = useState<{ plafond: string; delai: string; notes: string } | null>(null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const d = fam.data
  const v = form ?? {
    plafond: String(d?.f.plafond_encours ?? d?.enc?.plafond_encours ?? 150000),
    delai: String(d?.f.delai_grace_jours ?? d?.enc?.delai_grace_jours ?? 10),
    notes: d?.f.preferences ?? '',
  }
  const save = async () => {
    setBusy(true)
    setMsg({})
    try {
      const r = await updateFamille(familleId, { plafond_encours: parseInt0(v.plafond), delai_grace_jours: parseInt0(v.delai), preferences: v.notes.trim() || null })
      // Backend pas encore à jour : les champs sont ignorés silencieusement
      if (r.plafond_encours === undefined) setMsg({ error: 'Notes enregistrées. Le plafond et le délai nécessitent la mise à jour du serveur (PR « admin-gestion-familles »).' })
      else setMsg({ ok: 'Réglages enregistrés.' })
      setForm(null)
      await fam.reload()
      onSaved()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }
  return (
    <Section title="Réglages financiers & notes">
      <Loadable loading={fam.loading} error={fam.error} onRetry={fam.reload}>
        <div className="ks-g2">
          <Field label="Plafond d’encours (FCFA)"><input inputMode="numeric" value={v.plafond} onChange={(e) => setForm({ ...v, plafond: e.target.value })} /></Field>
          <Field label="Délai de grâce après échéance (jours)"><input type="number" min={0} max={90} value={v.delai} onChange={(e) => setForm({ ...v, delai: e.target.value })} /></Field>
        </div>
        <p className="ks-sm ks-mu" style={{ marginTop: -6 }}>Au-delà du plafond, ou d’une facture en retard depuis plus que le délai, la famille ne peut plus déposer de demande.</p>
        <Field label="Notes internes (préférences, contexte de l’appel…)"><textarea rows={3} value={v.notes} onChange={(e) => setForm({ ...v, notes: e.target.value })} /></Field>
        <Msg {...msg} />
        <button type="button" className="ks-btn p" disabled={busy || !form} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer les réglages'}</button>
      </Loadable>
    </Section>
  )
}

/* ---------- Page ---------- */

export default function ClientFiche() {
  const { userId } = useParams()
  const uid = Number(userId)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('onglet') as Tab) || 'eleves'
  const setTab = (t: Tab) => setParams({ onglet: t }, { replace: true })

  const row = useApi(async () => (await loadClients()).rows.find((r) => r.user.id === uid) ?? null, [uid])
  const fid = row.data?.familleId ?? null
  const data = useApi(async () => {
    if (fid == null) return null
    const [eleves, demandes, missions, factures, encours] = await Promise.all([
      listBeneficiairesAdmin().then((l) => l.filter((b) => b.famille_id === fid)),
      listDemandesAdmin().then((l) => l.filter((d) => d.famille_id === fid)),
      listMissionsAdmin({ famille_id: fid }),
      listFacturesAdmin({ famille_id: fid }),
      getEncours(fid).catch(() => null),
    ])
    return { eleves, demandes, missions, factures, encours }
  }, [fid])
  const [user, setUser] = useState<User | null>(null)

  const r: ClientRow | null = row.data ?? null
  const u = user ?? r?.user ?? null
  const d = data.data
  const reload = () => { void data.reload(); void row.reload() }
  const enc = d?.encours
  const pctEnc = enc ? Math.min(100, Math.round((enc.encours_net / Math.max(1, enc.plafond_encours)) * 100)) : 0
  const count: Partial<Record<Tab, number>> = d ? {
    eleves: d.eleves.length, demandes: d.demandes.filter((x) => EN_COURS.includes(x.statut)).length,
    missions: d.missions.filter((m) => m.status === 'active').length, factures: facturesDues(d.factures).filter((f) => !f.est_soldee && f.montant_solde_du_fcfa > 0).length,
  } : {}

  // Fiche exportable (PDF / CSV) : identité, chiffres clés, élèves, demandes, missions, factures
  const fiche = (): Fiche | null => {
    if (!r || !u) return null
    const nom = u.full_name || u.username
    return {
      type: 'Fiche client', nom,
      sousTitre: [u.email, u.phone, `Client depuis le ${dateFr(u.created_at)}`, u.is_active ? 'Compte actif' : 'Compte désactivé'].filter(Boolean).join(' · '),
      tuiles: [
        { label: 'Encours', valeur: enc ? fcfa(enc.encours_net) : '—', detail: enc ? `Plafond ${fcfa(enc.plafond_encours)}` : undefined },
        { label: 'Reste à payer', valeur: fcfa(r.du), detail: r.enRetard ? 'Facture en retard' : undefined },
        { label: 'Élèves', valeur: String(d?.eleves.filter((b) => b.is_active).length ?? r.nbBenefs) },
        { label: 'Missions actives', valeur: String(d?.missions.filter((m) => m.status === 'active').length ?? r.missionsActives) },
      ],
      blocs: [
        { titre: 'Compte', champs: [['Nom', nom], ['Identifiant', u.username], ['E-mail', u.email ?? '—'], ['Téléphone', u.phone ?? '—']] },
        ...(d ? [
          { titre: 'Élèves', entetes: ['Élève', 'Classe', 'Établissement', 'Statut'], vide: 'Aucun élève.',
            lignes: d.eleves.map((b) => [`${b.prenom} ${b.nom}`, b.classe_niveau, b.etablissement_scolaire ?? '—', b.is_active ? 'Actif' : 'Archivé']) },
          { titre: 'Demandes de cours', entetes: ['Réf.', 'Matière', 'Lieu', 'Statut'], vide: 'Aucune demande.',
            lignes: d.demandes.map((x) => [`D-${x.id}`, `${x.matiere} · ${x.niveau}`, [x.localisation_quartier, x.localisation_ville].filter(Boolean).join(', '), DEMANDE_STATUT[x.statut]?.label ?? x.statut]) },
          { titre: 'Missions', entetes: ['Matière', 'Élève', 'Début', 'Heures', 'Statut'], vide: 'Aucune mission.',
            lignes: d.missions.map((m) => [m.matiere, m.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}` : '—', dateFr(m.date_debut), `${m.nombre_heures_realisees} h`, MISSION_STATUS[m.status]?.label ?? m.status]) },
          { titre: 'Factures', entetes: ['N°', 'Échéance', 'Montant', 'Reste dû', 'Statut'], vide: 'Aucune facture.',
            lignes: facturesDues(d.factures).map((f) => [f.numero_facture, dateFr(f.date_echeance), fcfa(f.montant_total_fcfa), fcfa(f.montant_solde_du_fcfa), FACTURE_STATUT[f.statut]?.label ?? f.statut]) },
        ] : []),
      ],
    }
  }

  return (
    <AppShell wide>
      <Link to="/admin/clients" className="cf2-back"><Icon name="back" size={16} /> Tous les clients</Link>
      <Loadable loading={row.loading} error={row.error} onRetry={row.reload} empty={!row.loading && !r} emptyText="Client introuvable.">
        {r && u && (
          <>
            <header className="cf2-head">
              <EleveAvatar avatar={avatarCompte(u)} graine={graineCompte(u)} texte={initialesDe(u.full_name || u.username)} size={56} />
              <div className="cf2-head-id">
                <h1>{u.full_name || u.username}</h1>
                <p>
                  <span>{u.email}</span>
                  {u.phone && <a href={lienTel(u.phone)}><Icon name="phone" size={13} /> {u.phone}</a>}
                  <span>Client depuis le {dateFr(u.created_at)}</span>
                </p>
              </div>
              <div className="cf2-head-badges">
                <Bd s={u.is_active ? { label: 'Compte actif', tone: 'ok' } : { label: 'Désactivé', tone: 'er' }} />
                {enc && !enc.peut_creer_demande && <Bd s={{ label: 'Bloqué : impayé', tone: 'er' }} />}
              </div>
              <span className="cf2-actions">
                <ExportMenu className="sm" desactive={fid != null && !d} raison="Fiche en cours de chargement" choix={[
                  { label: 'Fiche PDF', aide: 'Mise en page, à imprimer ou envoyer', icone: 'receipt', action: () => { const f = fiche(); if (f) exporterFichePdf(f) } },
                  { label: 'Tableur (CSV)', aide: 'Toutes les informations, pour Excel', icone: 'folder', action: () => { const f = fiche(); if (f) exporterFicheCsv(f) } },
                ]} />
                <PartageMenu className="sm" titre={`Fiche client — ${u.full_name || u.username}`} />
              </span>
            </header>

            {fid == null ? (
              <div className="ks-al wn">Ce compte n’a pas encore de profil famille exploitable. Vous pouvez gérer le compte ci-dessous.</div>
            ) : (
              <div className="cf2-kpis">
                <div><span>Encours</span><b>{enc ? fcfa(enc.encours_net) : '—'}</b>{enc && <><i className="cm-bar"><i style={{ width: `${pctEnc}%` }} /></i><small>Plafond {fcfa(enc.plafond_encours)}</small></>}</div>
                <div><span>Reste à payer</span><b>{fcfa(r.du)}</b>{r.enRetard && <small className="cf2-late">Facture en retard</small>}</div>
                <div><span>Élèves</span><b>{d?.eleves.filter((b) => b.is_active).length ?? r.nbBenefs}</b></div>
                <div><span>Missions actives</span><b>{d?.missions.filter((m) => m.status === 'active').length ?? r.missionsActives}</b></div>
              </div>
            )}

            <div className="sp-tabs cf2-tabs" role="tablist">
              {TABS.filter(([t]) => fid != null || t === 'compte').map(([t, l, ico]) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                  <span className="sp-tab-ico"><Icon name={ico} /></span>
                  <span><b>{l}{count[t] ? <em className="cf2-count">{count[t]}</em> : null}</b></span>
                </button>
              ))}
            </div>

            {fid != null && tab !== 'compte' && tab !== 'paiements' && (
              <Loadable loading={data.loading && !d} error={data.error} onRetry={data.reload}>
                {d && tab === 'eleves' && <Eleves familleId={fid} eleves={d.eleves} reload={reload} />}
                {d && tab === 'demandes' && <Demandes familleId={fid} eleves={d.eleves} demandes={d.demandes} reload={reload} />}
                {d && tab === 'missions' && <Missions missions={d.missions} reload={reload} />}
                {d && tab === 'factures' && <Factures familleId={fid} factures={d.factures} reload={reload} />}
              </Loadable>
            )}
            {fid != null && tab === 'paiements' && <Paiements familleId={fid} user={u} />}
            {(tab === 'compte' || fid == null) && (
              <>
                <Section title="Compte"><AccountEditor user={u} onSaved={(nu) => { setUser(nu); void row.reload() }} /></Section>
                {fid != null && <Reglages familleId={fid} onSaved={reload} />}
              </>
            )}
          </>
        )}
      </Loadable>
    </AppShell>
  )
}
