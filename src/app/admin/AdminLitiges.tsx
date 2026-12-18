import { useState } from 'react'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Bd, Field, Illu, Loadable, Modal, Msg } from '../ui'
import {
  SEANCE_STATUT, arbitrerSeance, dateFr, fcfa, listCourses, listMissions, type Course, type DecisionArbitrage, type Mission,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import { LienEleve, LienEnseignant, LienFamille } from './Liens'
import '../space.css'
import './admin.css'

const DECISIONS: [DecisionArbitrage, string, string][] = [
  ['valider_totalite', 'Valider en totalité', 'La séance est facturée et rémunérée intégralement.'],
  ['valider_partiel', 'Valider partiellement', 'Seul un pourcentage de la séance est facturé et rémunéré.'],
  ['annuler', 'Annuler la séance', 'Rien n’est facturé ni rémunéré.'],
  ['absence_enseignant', 'Absence de l’enseignant', 'Le cours n’a pas eu lieu du fait de l’enseignant.'],
]
const heures = (c: Course) => Math.round(((c.heures_declarees ?? c.duree_minutes) / 60) * 10) / 10

function Arbitrage({ course, mission, onClose, onDone }: { course: Course; mission?: Mission; onClose: () => void; onDone: () => void }) {
  const [decision, setDecision] = useState<DecisionArbitrage>('valider_totalite')
  const [pct, setPct] = useState('50')
  const [resolution, setResolution] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (resolution.trim().length < 5) { setErr('La note d’arbitrage doit contenir au moins 5 caractères.'); return }
    const p = Number(pct)
    if (decision === 'valider_partiel' && (!Number.isInteger(p) || p < 0 || p > 100)) { setErr('Pourcentage entier entre 0 et 100.'); return }
    setBusy(true)
    setErr('')
    try {
      await arbitrerSeance(course.id, { decision, resolution: resolution.trim(), pourcentage: decision === 'valider_partiel' ? p : null })
      onDone()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
    }
  }

  const montant = course.montant_cours
  return (
    <Modal title="Arbitrer la contestation" onClose={onClose}>
      <p className="ks-sm ks-mu" style={{ marginTop: 0 }}>
        {mission ? `${mission.matiere} · ${mission.beneficiaire?.prenom ?? ''}` : `Mission #${course.mission_id}`} · {dateFr(course.date_heure_debut, true)} · {heures(course)} h
      </p>
      <div className="ad-dec" role="radiogroup">
        {DECISIONS.map(([v, l, h]) => (
          <button key={v} type="button" role="radio" aria-checked={decision === v} className={decision === v ? 'on' : ''} onClick={() => setDecision(v)}>
            <b>{l}</b><span>{h}</span>
          </button>
        ))}
      </div>
      {decision === 'valider_partiel' && (
        <Field required label="Pourcentage retenu (%)">
          <input type="number" min={0} max={100} step={1} value={pct} onChange={(e) => setPct(e.target.value)} />
          {montant != null && Number(pct) >= 0 && <small className="ks-mu">Soit {fcfa(Math.round((montant * Number(pct)) / 100))} facturés sur {fcfa(montant)}</small>}
        </Field>
      )}
      <Field required label="Note d’arbitrage (visible par la famille et l’enseignant, min. 5 caractères)">
        <textarea rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="Ex. Après appel des deux parties, la séance a duré 1 h au lieu de 2 h." />
      </Field>
      <Msg error={err} />
      <div className="ks-row">
        <button type="button" className="ks-btn" onClick={onClose}>Annuler</button>
        <button type="button" className="ks-btn p" disabled={busy} onClick={submit}>{busy ? 'Envoi…' : 'Rendre la décision'}</button>
      </div>
    </Modal>
  )
}

// /admin/litiges — séances contestées par les familles et arbitrage
export default function AdminLitiges() {
  const data = useApi(async () => {
    const [courses, missions] = await Promise.all([listCourses({ status: 'contestee' }), listMissions().catch(() => [] as Mission[])])
    return { courses: courses.sort((a, b) => (a.date_contestation ?? '').localeCompare(b.date_contestation ?? '')), missions: new Map(missions.map((m) => [m.id, m])) }
  })
  const [open, setOpen] = useState<Course | null>(null)
  const list = data.data?.courses ?? []

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Litiges"
        text={list.length > 0 ? `${list.length} séance${list.length > 1 ? 's' : ''} contestée${list.length > 1 ? 's' : ''} à arbitrer, de la plus ancienne à la plus récente.` : 'Séances contestées par les familles.'} />

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        {list.length === 0 ? (
          <div className="ks-card cp-empty">
            <Illu name="termine" />
            <b>Aucun litige en cours</b>
            <p className="ks-mu ks-sm">Les séances contestées par une famille apparaîtront ici.</p>
          </div>
        ) : (
          <div className="ks-cards large">
            {list.map((c) => {
              const m = data.data?.missions.get(c.mission_id)
              return (
                <article key={c.id} className="ks-card ks-tile ad-litige">
                  <div className="ks-sp">
                    <span>
                      <b>{m ? `${m.matiere} · ${m.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}` : m.titre}` : `Mission #${c.mission_id}`}</b>
                      {m && (
                        <span className="ks-sm ad-litige-who">
                          <LienEleve id={m.beneficiaire_id} role />
                          <LienFamille id={m.famille_id} role />
                          <LienEnseignant id={m.enseignant_id} role />
                        </span>
                      )}
                      <span className="ks-mu ks-sm" style={{ display: 'block' }}>
                        Séance du {dateFr(c.date_heure_debut, true)} · {heures(c)} h{c.montant_cours != null ? ` · ${fcfa(c.montant_cours)}` : ''}
                      </span>
                    </span>
                    <Bd s={{ ...SEANCE_STATUT.contestee, tone: 'er' }} />
                  </div>
                  {c.compte_rendu && <div className="cm-report"><b>Compte rendu de l’enseignant</b><p>{c.compte_rendu}</p></div>}
                  <div className="ad-motif">
                    <b>Motif de la famille</b>{c.date_contestation && <span className="ks-mu ks-sm"> · le {dateFr(c.date_contestation, true)}</span>}
                    <p>{c.motif_contestation ?? '—'}</p>
                  </div>
                  <div className="ks-tile-acts"><button type="button" className="ks-btn p" onClick={() => setOpen(c)}>Arbitrer</button></div>
                </article>
              )
            })}
          </div>
        )}
      </Loadable>

      {open && (
        <Arbitrage course={open} mission={data.data?.missions.get(open.mission_id)} onClose={() => setOpen(null)}
          onDone={() => { setOpen(null); void data.reload() }} />
      )}
    </AppShell>
  )
}
