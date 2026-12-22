import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AppShell from '../AppShell'
import MissionChat from '../MissionChat'
import SeanceSheet from '../SeanceSheet'
import MissionRapports from '../MissionRapports'
import MesDemandes from './MesDemandes'
import NoterEnseignant from './NoterEnseignant'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { initialesDe } from '../../lib/avatarEleve'
import { Bd, CarteAjout, Field, Illu, Loadable, Modal, Msg, type Status } from '../ui'
import {
  MISSION_STATUS, SEANCE_STATUT, confirmerSeance, contesterSeance, dateFr, fcfa, getPresentationEnseignant, heuresRestantes,
  listAvis, listComptesRendus, listCourses, listMissions, type Avis, type Course,
} from '../../lib/backend'
import { buildSheet, sheetPdf, telecharger } from '../../lib/seanceSheet'
import { errorMessage, useApi } from '../../lib/useApi'
import { ApiError } from '../../lib/api'

const isConflict = (x: unknown) => x instanceof ApiError && x.status === 409
import '../space.css'

const seanceStatus = (c: Course): Status => {
  if (c.status === 'declaree') {
    const h = heuresRestantes(c.date_expiration_validation)
    return { label: h != null ? `À confirmer · ${h} h restantes` : 'À confirmer', tone: 'wn' }
  }
  if (c.status === 'contestee') return { label: 'Contestée', tone: 'er' }
  return SEANCE_STATUT[c.status]
}
const heuresDe = (c: Course) => Math.round(((c.heures_declarees ?? c.duree_minutes) / 60) * 10) / 10
const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit' })
const mois = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')
const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// 2C — Mission, séances & chat
export default function ClientMissions() {
  const data = useApi(async () => {
    const [missions, courses] = await Promise.all([listMissions(), listCourses()])
    const ids = [...new Set(missions.map((m) => m.enseignant_id))]
    const profs = new Map(await Promise.all(ids.map(async (id) => [id, await getPresentationEnseignant(id).catch(() => null)] as const)))
    // Avis déjà donnés par la famille (un par mission)
    const avis = missions.length ? await listAvis({ famille_id: missions[0]!.famille_id }).catch(() => [] as Avis[]) : []
    return { missions, courses, profs, avis }
  })
  const [chat, setChat] = useState<{ id: number; title: string } | null>(null)
  const [contest, setContest] = useState<Course | null>(null)
  const [detail, setDetail] = useState<Course | null>(null)
  const [motif, setMotif] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  // Compte rendu seul, en PDF, directement depuis la carte de la séance
  const [pdf, setPdf] = useState<number | null>(null)
  const telechargerCr = async (c: Course) => {
    const m = data.data?.missions.find((x) => x.id === c.mission_id)
    setPdf(c.id)
    try {
      const rapport = await listComptesRendus({ mission_id: c.mission_id }).then((l) => l.find((r) => r.course_id === c.id) ?? null).catch(() => null)
      const d = buildSheet(c, m, 'famille', m ? data.data?.profs.get(m.enseignant_id)?.prenom : null, rapport)
      telecharger(await sheetPdf(d, 'compte-rendu'), `compte-rendu-${d.ref}.pdf`)
    } catch (x) { window.alert(errorMessage(x)) } finally { setPdf(null) }
  }
  const confirm = async (c: Course) => {
    setBusy(c.id)
    try { await confirmerSeance(c.id); await data.reload() } catch (x) { window.alert(errorMessage(x)); if (isConflict(x)) await data.reload() } finally { setBusy(null) }
  }
  const sendContest = async () => {
    if (!contest) return
    if (motif.trim().length < 10) { setErr('Le motif doit contenir au moins 10 caractères.'); return }
    setBusy(contest.id)
    try {
      await contesterSeance(contest.id, motif.trim())
      setContest(null)
      await data.reload()
    } catch (x) {
      // 409 : séance déjà validée ou arbitrée entre-temps → on ferme et on rafraîchit l'état
      if (isConflict(x)) { setContest(null); window.alert(errorMessage(x)); await data.reload() } else setErr(errorMessage(x))
    } finally {
      setBusy(null)
    }
  }

  const missions = data.data?.missions ?? []
  // Lien direct #demandes (après l'envoi d'une demande, notifications) : défilement une fois la page chargée
  const { hash } = useLocation()
  useEffect(() => {
    if (hash !== '#demandes' || data.loading) return
    const t = window.setTimeout(() => document.getElementById('demandes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    return () => window.clearTimeout(t)
  }, [hash, data.loading])
  // Séances déclarées par l'enseignant : seule action restant sur cette page (le reste est dans l'historique)
  const aConfirmer = (data.data?.courses ?? []).filter((c) => c.status === 'declaree')
    .sort((a, b) => a.date_heure_debut.localeCompare(b.date_heure_debut))
  const nbConfirmer = aConfirmer.length

  return (
    <AppShell>
      <PageHero
        title={missions.length > 1 ? 'Mes missions' : 'Ma mission'}
        text={nbConfirmer > 0
          ? `${nbConfirmer} séance${nbConfirmer > 1 ? 's' : ''} attend${nbConfirmer > 1 ? 'ent' : ''} votre confirmation.`
          : 'Suivez les séances, lisez les comptes rendus et échangez avec l’enseignant.'}
        action={<Link to="/client/historique" className="ks-btn ch-hero-cta"><Icon name="list" size={16} /> Historique des séances</Link>}
      />

      {aConfirmer.length > 0 && (
        <section className="cm-aconf" aria-labelledby="cm-aconf-t">
          <div className="ch-head"><h2 id="cm-aconf-t">Séances à confirmer <span className="ad-count">{aConfirmer.length}</span></h2></div>
          <p className="ks-mu ks-sm">Lisez le compte rendu puis confirmez la séance, ou contestez-la si elle ne s’est pas déroulée comme indiqué. Sans réponse, elle est validée automatiquement au bout de 72 h.</p>
          <div className="cm-list">
            {aConfirmer.map((c) => {
              const m = missions.find((x) => x.id === c.mission_id)
              const prof = m ? data.data?.profs.get(m.enseignant_id) : undefined
              return (
                <article key={c.id} className="ks-card cm-seance todo">
                  <div className="cm-date">
                    <b>{jour(c.date_heure_debut)}</b>
                    <span>{mois(c.date_heure_debut)}</span>
                  </div>
                  <div className="cm-body">
                    <div className="ks-sp">
                      <span><b>{m?.matiere ?? 'Séance'}</b>{m?.beneficiaire ? ` · ${m.beneficiaire.prenom}` : ''} · {heure(c.date_heure_debut)} · {heuresDe(c)} h{c.sujet ? ` · ${c.sujet}` : ''}</span>
                      <Bd s={seanceStatus(c)} />
                    </div>
                    {c.compte_rendu && (
                      <div className="cm-report">
                        <b>Compte rendu{prof ? ` de ${prof.prenom}` : ''}</b>
                        <p>{c.compte_rendu}</p>
                      </div>
                    )}
                    <div className="ks-row">
                      <button type="button" className="ks-btn ok" disabled={busy === c.id} onClick={() => confirm(c)}>
                        <Icon name="check" size={16} /> Confirmer la séance
                      </button>
                      <button type="button" className="ks-btn er" disabled={busy === c.id} onClick={() => { setContest(c); setMotif(''); setErr('') }}>Contester</button>
                      <button type="button" className="ks-btn" onClick={() => setDetail(c)}>Fiche de la séance</button>
                      <button type="button" className="ks-btn" disabled={pdf === c.id} onClick={() => telechargerCr(c)}>
                        <Icon name="download" size={16} /> {pdf === c.id ? 'Génération…' : 'Compte rendu (PDF)'}
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <MesDemandes />

      <div className="ch-head md-missions"><h2>{missions.length > 1 ? 'Missions en cours' : 'Mission en cours'}</h2></div>
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        {missions.length === 0 && (
          <div className="ks-card cp-empty"> 
            <Illu name="enseignement" />
            <b>Aucune mission pour le moment</b>
            <p className="ks-mu ks-sm">Elle apparaît dès qu’un enseignant est affecté à votre demande.</p>
            <Link to="/client/demande" className="ks-btn p">Demander un cours</Link>
          </div>
        )}

        <div className="ks-cards large cm-grid">
        {missions.length > 0 && <CarteAjout titre="Nouvelle demande" texte="Un autre cours, une autre matière ou un autre élève" to="/client/demande" />}
        {missions.map((m) => {
          const prof = data.data?.profs.get(m.enseignant_id)
          const seances = (data.data?.courses ?? []).filter((c) => c.mission_id === m.id)
            .sort((a, b) => b.date_heure_debut.localeCompare(a.date_heure_debut))
          const eleve = m.beneficiaire?.prenom ?? ''
          const prevues = m.nombre_heures_prevues ?? 0
          const pct = prevues > 0 ? Math.min(100, Math.round((m.nombre_heures_realisees / prevues) * 100)) : 0
          return (
            <section key={m.id} className="cm-mission">
              <div className="ks-card cm-head">
                <div className="cm-id">
                  <EleveAvatar avatar={prof?.avatar} graine={`e${m.enseignant_id}`} texte={initialesDe(prof?.prenom ?? '?')} size={44} />
                  <div>
                    <b>{prof?.prenom ?? 'Votre enseignant'}</b>
                    <span className="ks-mu ks-sm">{m.matiere} · {[m.niveau ?? m.beneficiaire?.classe_niveau, eleve].filter(Boolean).join(' · ')}</span>
                  </div>
                  <Bd s={MISSION_STATUS[m.status]} />
                </div>

                <div className="cm-facts">
                  <div><span>Tarif</span><b>{fcfa(m.tarif_horaire)}/h</b></div>
                  <div><span>Depuis le</span><b>{dateFr(m.date_debut)}</b></div>
                  <div>
                    <span>Heures réalisées</span>
                    <b>{m.nombre_heures_realisees} h{prevues > 0 ? ` / ${prevues} h` : ''}</b>
                    {prevues > 0 && <i className="cm-bar"><i style={{ width: `${pct}%` }} /></i>}
                  </div>
                </div>

                <div className="cm-acts">
                  <button type="button" className="ks-btn cm-chat" onClick={() => setChat({ id: m.id, title: eleve || m.matiere })}>
                    <Icon name="chat" size={16} /> Écrire à {prof?.prenom ?? 'l’enseignant'}
                  </button>
                  <NoterEnseignant mission={m} prenom={prof?.prenom ?? 'l’enseignant'} onSaved={() => void data.reload()}
                    avis={data.data?.avis.find((a) => a.mission_id === m.id) ?? null} />
                </div>

                <details className="cm-details">
                  <summary>Détails de la mission</summary>
                  <div className="cm-details-body">
                    <dl className="dd-facts">
                      <div><dt>Mission</dt><dd>{m.titre || m.matiere}</dd></div>
                      <div><dt>Début</dt><dd>{dateFr(m.date_debut)}</dd></div>
                      <div><dt>Fin prévue</dt><dd>{m.date_fin ? dateFr(m.date_fin) : 'Non définie'}</dd></div>
                      <div><dt>Séances</dt><dd>{seances.filter((c) => c.status === 'validee').length} validée{seances.filter((c) => c.status === 'validee').length > 1 ? 's' : ''} sur {seances.length}</dd></div>
                      <div><dt>Heures</dt><dd>{m.nombre_heures_realisees} h{prevues > 0 ? ` sur ${prevues} h prévues` : ''}</dd></div>
                      <div><dt>Tarif</dt><dd>{fcfa(m.tarif_horaire)}/h</dd></div>
                    </dl>
                    <div>
                      <h3>Rapports de {prof?.prenom ?? 'l’enseignant'}</h3>
                      <MissionRapports missionId={m.id} limite={3} />
                    </div>
                  </div>
                </details>
                <div className="cm-seances-resume">
                  <span className="ks-sm ks-mu">
                    {seances.length === 0 ? 'Aucune séance planifiée pour l’instant.' : (() => {
                      const prochaine = seances.filter((c) => c.status === 'planifiee' && !c.is_past).at(-1)
                      const faites = seances.filter((c) => c.status === 'validee').length
                      return <>{faites} séance{faites > 1 ? 's' : ''} validée{faites > 1 ? 's' : ''} sur {seances.length}{prochaine ? <> · prochaine le <b>{dateFr(prochaine.date_heure_debut)} à {heure(prochaine.date_heure_debut)}</b></> : null}</>
                    })()}
                  </span>
                  {seances.length > 0 && <Link to={`/client/historique?mission=${m.id}`} className="ks-sm cm-voir">Voir les séances et comptes rendus →</Link>}
                </div>
              </div>

            </section>
          )
        })}
        </div>
      </Loadable>

      {chat && <MissionChat missionId={chat.id} title={chat.title} onClose={() => setChat(null)} />}
      {detail && (
        <SeanceSheet course={detail} mission={missions.find((m) => m.id === detail.mission_id)} role="famille"
          status={seanceStatus(detail)} onClose={() => setDetail(null)} />
      )}
      {contest && (
        <Modal title="Contester la séance" onClose={() => setContest(null)}>
          <p className="ks-mu ks-sm">Notre équipe examine chaque contestation et revient vers vous.</p>
          <Field required label="Motif (min. 10 caractères)">
            <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Expliquez le problème" autoFocus />
          </Field>
          <Msg error={err} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={() => setContest(null)}>Annuler</button>
            <button type="button" className="ks-btn er" disabled={busy === contest.id} onClick={sendContest}>Envoyer la contestation</button>
          </div>
        </Modal>
      )}
    </AppShell>
  )
}
