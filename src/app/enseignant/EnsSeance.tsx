import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import SeanceSheet from '../SeanceSheet'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, avatarDe, graineCompte, graineDe, initialesDe } from '../../lib/avatarEleve'
import { Bd, Field, Illu, Loadable, Modal, Msg, Req, type Status } from '../ui'
import {
  MISSION_STATUS, MODALITE_LABEL, SEANCE_STATUT, createCourse, dateFr, getBeneficiaire, supprimerCours, declarerSeance, fcfa, getDemande, getFamille, listCourses, listMissions,
  type Course, type Mission,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './ens.css'
import { lienTel } from '../../lib/securite'
import { optionsHeure } from '../../lib/duree'
import DureeInput from '../DureeInput'
import SeancesListe from './SeancesListe'

// Libellés affichés → valeurs normalisées envoyées à l'API (excellent, tres_attentif…)
const ASSIMILATION = ['Excellent', 'Satisfaisant', 'Partiel', 'Insuffisant']
const ATTITUDE = ['Très attentif', 'Correct', 'Fatigué', 'Dissipé']
const versCle = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, '_')

// Choix en pastilles (assimilation, attitude)
function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="es-chips">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} className={value === o ? 'on' : ''} onClick={() => onChange(value === o ? '' : o)}>{o}</button>
      ))}
    </div>
  )
}

const status = (c: Course): Status => (c.status === 'contestee' ? { label: 'Contestée', tone: 'er' } : SEANCE_STATUT[c.status])

// Formulaire post-cours en une colonne. heures_declarees = durée réelle en MINUTES (15–480).
function Declaration({ course, onDone, onCancel }: { course: Course; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ minutes: String(course.duree_minutes), absence: false, notions: '', assimilation: '', attitude: '', blocage: '', exercices: '', parents: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const minutes = Number.parseInt(f.minutes, 10)
    if (!(minutes >= 15 && minutes <= 480)) { setErr('Durée entre 15 min et 8 h.'); return }
    const notions = f.absence && !f.notions.trim() ? 'Élève absent' : f.notions.trim()
    if (notions.length < 3) { setErr('Notions abordées : 3 caractères minimum.'); return }
    setBusy(true)
    setErr('')
    try {
      await declarerSeance(course.id, {
        heures_declarees: minutes,
        is_absence_eleve: f.absence,
        notions_abordees: notions,
        niveau_assimilation: f.assimilation ? versCle(f.assimilation) : null,
        attitude_concentration: f.attitude ? versCle(f.attitude) : null,
        points_blocage: f.blocage.trim() || null,
        exercices_recommandes: f.exercices.trim() || null,
        remarques_parents: f.parents.trim() || null,
      })
      onDone()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="ks-card ch-form es-decl">
      <button type="button" className="ch-back" onClick={onCancel}>← Retour aux séances</button>
      <h1>Compte rendu de séance</h1>
      <p className="ks-mu ks-sm ch-form-lead">Séance du {dateFr(course.date_heure_debut, true)}. Le parent le lit avant de confirmer la séance.</p>
      <div className="ks-f"><span className="ks-f-lab">Durée réelle<Req /></span><DureeInput label="Durée réelle" value={f.minutes} onChange={(v) => set('minutes', v)} /></div>
      <label className="ks-check"><input type="checkbox" checked={f.absence} onChange={(e) => set('absence', e.target.checked)} />Absence de l’élève</label>
      <Field required={!f.absence} label="Notions abordées"><textarea rows={2} value={f.notions} onChange={(e) => set('notions', e.target.value)} placeholder="Min. 3 caractères" /></Field>
      <div className="ks-f">Niveau d’assimilation</div>
      <Chips options={ASSIMILATION} value={f.assimilation} onChange={(v) => set('assimilation', v)} />
      <div className="ks-f">Attitude / concentration</div>
      <Chips options={ATTITUDE} value={f.attitude} onChange={(v) => set('attitude', v)} />
      <Field label="Points de blocage"><textarea rows={2} value={f.blocage} onChange={(e) => set('blocage', e.target.value)} /></Field>
      <Field label="Exercices recommandés"><textarea rows={2} value={f.exercices} onChange={(e) => set('exercices', e.target.value)} /></Field>
      <Field label="Message aux parents"><textarea rows={2} value={f.parents} onChange={(e) => set('parents', e.target.value)} /></Field>
      <Msg error={err} />
      <div className="ks-row">
        <button type="button" className="ks-btn" onClick={onCancel}>Annuler</button>
        <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer le compte rendu'}</button>
      </div>
    </form>
  )
}

// Séances qui occupent le créneau de l'enseignant (mêmes règles que le serveur)
const OCCUPE = ['planifiee', 'declaree', 'contestee', 'validee', 'absence_eleve']

// Conflit d'horaire avec une autre séance de l'enseignant, sauf autre enfant de la même famille
function conflit(mission: Mission, courses: Course[], missions: Mission[], debut: Date, fin: Date) {
  const benef = mission.beneficiaire_id
  return courses.find((c) => {
    if (!OCCUPE.includes(c.status)) return false
    const d = new Date(c.date_heure_debut)
    const f = new Date(c.date_heure_fin)
    if (!(d < fin && f > debut)) return false
    const cBenef = c.beneficiaire_id ?? missions.find((m) => m.id === c.mission_id)?.beneficiaire_id ?? null
    const fratrie = c.famille_id === mission.famille_id && benef != null && cBenef != null && cBenef !== benef
    return !fratrie
  })
}

function Planifier({ mission, courses, missions, onDone }: { mission: Mission; courses: Course[]; missions: Mission[]; onDone: () => void }) {
  const missionId = mission.id
  const [date, setDate] = useState('')
  const [heure, setHeure] = useState('16:00')
  const [minutes, setMinutes] = useState('120')
  const [sujet, setSujet] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const m = Number.parseInt(minutes, 10)
    const debut = new Date(`${date}T${heure}`)
    if (!date || Number.isNaN(debut.getTime())) { setMsg({ error: 'Date et heure requises.' }); return }
    if (!(m >= 15 && m <= 480)) { setMsg({ error: 'Durée entre 15 min et 8 h.' }); return }
    if (occupe) { setMsg({ error: messageConflit(occupe) }); return }
    setBusy(true)
    setMsg({})
    try {
      await createCourse({
        mission_id: missionId,
        date_heure_debut: debut.toISOString(),
        date_heure_fin: new Date(debut.getTime() + m * 60_000).toISOString(),
        duree_minutes: m,
        sujet: sujet.trim() || null,
      })
      setSujet('')
      setMsg({ ok: 'Séance planifiée.' })
      onDone()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(false)
    }
  }

  // Vérification immédiate pendant la saisie
  const m0 = Number.parseInt(minutes, 10)
  const debut0 = date ? new Date(`${date}T${heure}`) : null
  const occupe = debut0 && !Number.isNaN(debut0.getTime()) && m0 >= 15
    ? conflit(mission, courses, missions, debut0, new Date(debut0.getTime() + m0 * 60_000))
    : undefined
  const autre = occupe ? missions.find((x) => x.id === occupe.mission_id) : undefined
  const messageConflit = (c: Course) => {
    const h = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    return `Créneau déjà pris : séance ${autre ? `de ${autre.matiere} avec ${autre.beneficiaire?.prenom ?? 'un élève'}` : ''} de ${h(c.date_heure_debut)} à ${h(c.date_heure_fin)}. Deux séances ne peuvent se chevaucher que pour deux enfants d'une même famille.`
  }

  return (
    <form onSubmit={submit} className="ks-card es-plan" noValidate>
      <h2><Icon name="calendar" /> Planifier une séance</h2>
      <div className="ks-g2">
        <Field required label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field required label="Heure">
          <select value={heure} onChange={(e) => setHeure(e.target.value)}>
            {optionsHeure(heure).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
      </div>
      <div className="ks-g2">
        <div className="ks-f"><span className="ks-f-lab">Durée prévue<Req /></span><DureeInput label="Durée prévue" value={minutes} onChange={setMinutes} /></div>
        <Field label="Sujet (facultatif)"><input value={sujet} onChange={(e) => setSujet(e.target.value)} placeholder="Ex. équations du 2nd degré" /></Field>
      </div>
      {occupe && (
        <div className="ks-al wn es-conflit" role="alert">
          <Icon name="alert" size={16} /> <span>{messageConflit(occupe)}</span>
        </div>
      )}
      <Msg {...msg} />
      <button type="submit" className="ks-btn p w" disabled={busy || Boolean(occupe)}>Planifier</button>
    </form>
  )
}

// Coordonnées démasquées après acceptation : famille (nom, téléphone) et adresse précise de la demande
function Contact({ mission }: { mission: Mission }) {
  const info = useApi(async () => {
    const [famille, demande] = await Promise.all([
      getFamille(mission.famille_id).catch(() => null),
      mission.demande_cours_id ? getDemande(mission.demande_cours_id).catch(() => null) : Promise.resolve(null),
    ])
    return { famille, demande }
  }, [mission.id])
  const f = info.data?.famille
  const d = info.data?.demande
  if (info.loading || (!f && !d)) return null
  const tel = f?.user.phone
  const lieu = d ? [d.localisation_quartier, d.commune_arrondissement, d.localisation_ville].filter(Boolean).join(', ') : ''
  return (
    <div className="es-contact">
      {f && (
        <div>
          <EleveAvatar avatar={avatarCompte(f.user)} graine={graineCompte(f.user)} texte={initialesDe(f.user.full_name)} size={40} />
          <span>
            <small>Famille</small>
            <b>{f.user.full_name}</b>
            {tel ? <a href={lienTel(tel)}>{tel}</a> : <em className="ks-mu ks-sm">Téléphone visible après confirmation de l’affectation</em>}
          </span>
        </div>
      )}
      {d && (
        <div>
          <span className="es-contact-ico"><Icon name="pin" size={18} /></span>
          <span>
            <small>{MODALITE_LABEL[d.modalite]}</small>
            <b>{lieu}</b>
            {d.localisation_point_repere && <span className="ks-sm">Repère : {d.localisation_point_repere}</span>}
            {d.disponibilites && <span className="ks-sm ks-mu">Dispo : {d.disponibilites}</span>}
          </span>
        </div>
      )}
    </div>
  )
}

// 3D — Séances : planification, déclaration post-cours
export default function EnsSeance() {
  const data = useApi(async () => {
    const [missions, courses] = await Promise.all([listMissions(), listCourses()])
    // Photo des élèves : celle de leur fiche (la mission ne la contient pas)
    const ids = [...new Set(missions.map((m) => m.beneficiaire_id).filter((x) => x != null))]
    const photos = new Map(await Promise.all(ids.map(async (id) => [id, await getBeneficiaire(id).then((b) => avatarDe(b)).catch(() => null)] as const)))
    return { missions, courses, photos }
  })
  const [missionId, setMissionId] = useState<number | null>(null)
  const [declaring, setDeclaring] = useState<Course | null>(null)
  const [sent, setSent] = useState(false)
  const [detail, setDetail] = useState<Course | null>(null)

  const [aSupprimer, setASupprimer] = useState<Course | null>(null)
  const [errSuppr, setErrSuppr] = useState('')
  const [suppression, setSuppression] = useState(false)
  const supprimer = async () => {
    if (!aSupprimer) return
    setSuppression(true)
    setErrSuppr('')
    try { await supprimerCours(aSupprimer); setASupprimer(null); await data.reload() } catch (x) { setErrSuppr(errorMessage(x)) } finally { setSuppression(false) }
  }

  const [vue, setVue] = useState<'en_cours' | 'terminees' | 'toutes'>('en_cours')
  const toutes = data.data?.missions ?? []
  const courses = data.data?.courses ?? []
  const nbADeclarer = (id: number) => courses.filter((c) => c.mission_id === id && c.status === 'planifiee' && c.is_past).length
  const enCours = (m: Mission) => m.status === 'active' || m.status === 'paused' || m.status === 'draft'
  const dansVue = (m: Mission) => vue === 'toutes' || (vue === 'en_cours' ? enCours(m) : !enCours(m))
  // Missions de l'onglet choisi : celles qui ont des séances à déclarer d'abord, puis les actives
  const missions = toutes.filter(dansVue).sort((a, b) =>
    nbADeclarer(b.id) - nbADeclarer(a.id) || Number(b.status === 'active') - Number(a.status === 'active') || b.date_debut.localeCompare(a.date_debut))
  const mission = missions.find((m) => m.id === missionId) ?? missions[0]
  const seances = courses.filter((c) => c.mission_id === mission?.id)
    .sort((a, b) => b.date_heure_debut.localeCompare(a.date_heure_debut))
  const totalADeclarer = toutes.reduce((n, m) => n + nbADeclarer(m.id), 0)
  const nbVue = (v: typeof vue) => toutes.filter((m) => v === 'toutes' || (v === 'en_cours' ? enCours(m) : !enCours(m))).length

  if (declaring) {
    return (
      <AppShell>
        <Declaration course={declaring} onCancel={() => setDeclaring(null)} onDone={() => { setDeclaring(null); setSent(true); void data.reload() }} />
      </AppShell>
    )
  }

  const aDeclarer = totalADeclarer

  return (
    <AppShell>
      <PageHero eyebrow="Espace enseignant" title="Mes séances"
        text={aDeclarer > 0
          ? `${aDeclarer} séance${aDeclarer > 1 ? 's' : ''} à déclarer : envoyez le compte rendu pour être rémunéré.`
          : 'Planifiez vos cours, puis déclarez-les après chaque séance.'}
        action={<Link to="/enseignant/historique" className="ks-btn ch-hero-cta"><Icon name="list" size={16} /> Historique</Link>} />
      {sent && (
        <div className="ch-todo es-sent" role="status">
          <span className="ch-todo-ico"><Icon name="check" /></span>
          <span><b>Compte rendu envoyé</b><small>La famille a 72 h pour confirmer la séance.</small></span>
        </div>
      )}
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        {toutes.length > 0 && (
          <div className="es-vues">
            <div className="ad-seg" role="tablist" aria-label="Missions affichées">
              {([['en_cours', 'En cours'], ['terminees', 'Terminées'], ['toutes', 'Toutes']] as const).map(([v, l]) => (
                <button key={v} type="button" role="tab" aria-selected={vue === v} className={vue === v ? 'on' : ''}
                  onClick={() => { setVue(v); setMissionId(null); setSent(false) }}>
                  {l} <span>{nbVue(v)}</span>
                </button>
              ))}
            </div>
            <Link to="/enseignant/historique" className="ks-sm">Séances passées : voir l’historique →</Link>
          </div>
        )}
        {toutes.length > 0 && missions.length === 0 && (
          <div className="ks-card cp-empty">
            <Illu name="enseignement" />
            <b>{vue === 'terminees' ? 'Aucune mission terminée' : 'Aucune mission en cours'}</b>
            <p className="ks-mu ks-sm">Changez d’onglet pour voir vos autres missions.</p>
          </div>
        )}
        {toutes.length === 0 && (
          <div className="ks-card cp-empty">
            <Illu name="enseignement" />
             <b>Aucune mission active</b>
            <p className="ks-mu ks-sm">Acceptez une proposition pour commencer vos cours.</p>
          </div>
        )}
        {mission && (
          <>
            {missions.length > 0 && (
              <div className="es-missions" role="tablist" aria-label="Missions">
                {missions.map((m) => (
                  <button key={m.id} type="button" role="tab" aria-selected={m.id === mission.id} className={m.id === mission.id ? 'on' : ''}
                    onClick={() => { setMissionId(m.id); setSent(false) }}>
                    <b>{m.beneficiaire?.prenom ?? m.titre}{nbADeclarer(m.id) > 0 && <em className="es-badge" title="Séances à déclarer">{nbADeclarer(m.id)}</em>}</b>
                    <span>{m.matiere}{m.status !== 'active' ? ` · ${MISSION_STATUS[m.status].label.toLowerCase()}` : ''}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="ks-card cm-head">
              <div className="cm-id">
                {mission.beneficiaire
                  ? <EleveAvatar avatar={mission.beneficiaire_id ? data.data?.photos.get(mission.beneficiaire_id) : null} prenom={mission.beneficiaire.prenom} graine={graineDe(mission.beneficiaire)} size={44} />
                  : <span className="cm-av">?</span>}
                <div>
                  <b>{mission.beneficiaire ? `${mission.beneficiaire.prenom} ${mission.beneficiaire.nom}` : mission.titre}</b>
                  <span className="ks-mu ks-sm">{mission.matiere} · {mission.beneficiaire?.classe_niveau ?? mission.niveau}</span>
                </div>
                <Bd s={MISSION_STATUS[mission.status]} />
              </div>
              <div className="cm-facts">
                <div><span>Depuis le</span><b>{dateFr(mission.date_debut)}</b></div>
                <div><span>Heures réalisées</span><b>{mission.nombre_heures_realisees} h</b></div>
                <div><span>Votre tarif</span><b>{mission.tarif_horaire_enseignant ? `${fcfa(mission.tarif_horaire_enseignant)}/h` : '—'}</b></div>
              </div>
              {mission.status === 'active' && <Contact mission={mission} />}
              <div className="ks-row">
                {mission.beneficiaire_id && <Link to={`/enseignant/progression/${mission.beneficiaire_id}`} className="ks-btn cm-chat"><Icon name="trend" size={16} /> Progression de l’élève</Link>}
              </div>
            </div>

            {mission.status === 'active' && <Planifier mission={mission} courses={data.data?.courses ?? []} missions={missions} onDone={data.reload} />}

            <SeancesListe seances={seances} mission={mission} status={status}
              onDeclarer={(c) => { setDeclaring(c); setSent(false) }} onDetail={setDetail} onSupprimer={(c) => { setErrSuppr(''); setASupprimer(c) }} />
            {detail && <SeanceSheet course={detail} mission={mission} role="enseignant" status={status(detail)} onClose={() => setDetail(null)} />}
          </>
        )}
      </Loadable>
      {aSupprimer && (
        <Modal title="Supprimer ce cours ?" onClose={() => setASupprimer(null)}>
          <p>{aSupprimer.sujet || mission?.matiere} · {dateFr(aSupprimer.date_heure_debut, true)}</p>
          <p className="ks-mu ks-sm">Le cours disparaît de votre agenda et de celui de la famille. Prévenez-la par téléphone. La suppression est possible jusqu’à 2 h avant le début.</p>
          <Msg error={errSuppr} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={() => setASupprimer(null)}>Garder le cours</button>
            <button type="button" className="ks-btn er" disabled={suppression} onClick={supprimer}>{suppression ? 'Suppression…' : 'Supprimer le cours'}</button>
          </div>
        </Modal>
      )}
    </AppShell>
  )
}
