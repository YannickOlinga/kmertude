import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import '../space.css'
import { CarteAjout, Field, Illu, Loadable, Msg, SelectOther } from '../ui'
import { Icon } from '../icons'
import { AvatarPicker, EleveAvatar } from '../EleveAvatar'
import { EleveMenu, ElevesRetires, RetirerEleve, RetraitToast } from './GestionEleves'
import { avatarDe, graineDe, memoriserAvatar } from '../../lib/avatarEleve'
import { useReferentiels } from '../referentiels'
import {
  createAutoBeneficiaire, createBeneficiaire, fcfa, getPresentationEnseignant, reactiverBeneficiaire, getEncours, listBeneficiaires, resolveFamilleId, listCourses, listDemandes, listMissions, updateBeneficiaire,
  type Beneficiaire, type Course, type Mission,
} from '../../lib/backend'
import { classeAvecSerie, erreurFicheEleve } from '../../lib/classes'
import { useSession } from '../../lib/session'
import { errorMessage, useApi } from '../../lib/useApi'

type Mode = 'list' | 'child' | 'self' | { edit: Beneficiaire }
const EMPTY = { prenom: '', nom: '', classe_niveau: '', serie: '', etablissement_scolaire: '', besoins_specifiques: '' }

function BenefForm({ mode, onDone, onCancel }: { mode: Mode; onDone: (nouveau?: number) => void; onCancel: () => void }) {
  const refs = useReferentiels()
  const editing = typeof mode === 'object' ? mode.edit : null
  const self = mode === 'self' || (editing?.user_id != null)
  // Profil apprenant pour soi-même : l'identité vient du compte (saisie à l'inscription), on ne la redemande pas
  const user = useSession()?.user
  const compte = { prenom: user?.first_name?.trim() ?? '', nom: user?.last_name?.trim() ?? '' }
  const identiteCompte = self && compte.prenom.length >= 2 && compte.nom.length >= 2
  const [f, setF] = useState(editing ? {
    prenom: editing.prenom, nom: editing.nom, classe_niveau: editing.classe_niveau, serie: editing.serie ?? '',
    etablissement_scolaire: editing.etablissement_scolaire ?? '', besoins_specifiques: editing.besoins_specifiques ?? '',
  } : self ? { ...EMPTY, ...compte, classe_niveau: 'Adulte' } : EMPTY)
  const [avatar, setAvatar] = useState<string | null>(editing ? avatarDe(editing) : null)
  const [msg, setMsg] = useState<{ error?: string }>({})
  const [busy, setBusy] = useState(false)
  const series = refs?.systeme_educatif.series_secondaire ?? []
  // Une ancienne valeur hors liste reste visible, pour pouvoir être corrigée
  const seriesOptions = f.serie && !series.includes(f.serie) ? [...series, f.serie] : series
  // Changement de classe : la série disparaît si elle n'a plus de sens (ex. passage de Tle à 3e)
  const set = (k: keyof typeof EMPTY, v: string) => setF((x) => ({ ...x, [k]: v, ...(k === 'classe_niveau' && !classeAvecSerie(v) ? { serie: '' } : {}) }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const incoherent = erreurFicheEleve(f, { identite: !self || (!identiteCompte && Boolean(f.prenom.trim() || f.nom.trim())), series })
    if (incoherent) { setMsg({ error: incoherent }); return }
    setBusy(true)
    setMsg({})
    const data = {
      prenom: identiteCompte ? compte.prenom : f.prenom.trim(),
      nom: identiteCompte ? compte.nom : f.nom.trim(),
      classe_niveau: f.classe_niveau,
      serie: f.serie || null,
      etablissement_scolaire: f.etablissement_scolaire.trim() || null,
      besoins_specifiques: f.besoins_specifiques.trim() || null,
      avatar,
    }
    try {
      const b = editing ? await updateBeneficiaire(editing.id, data)
        : self ? await createAutoBeneficiaire({ ...data, prenom: data.prenom || undefined, nom: data.nom || undefined })
          : await createBeneficiaire(data)
      // Copie locale tant que l'API ne renvoie pas le champ (sinon l'API fait foi)
      if (b?.avatar === undefined) memoriserAvatar(b?.id ?? editing!.id, avatar)
      onDone(editing ? undefined : b?.id)
    } catch (err) {
      setMsg({ error: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="ch-form ks-card">
      <button type="button" className="ch-back" onClick={onCancel}>← Retour</button>
      <h1>{editing ? 'Modifier la fiche' : self ? 'Mon profil apprenant' : 'Ajouter un élève'}</h1>
      <p className="ks-mu ks-sm ch-form-lead">
        {identiteCompte
          ? 'Vos informations personnelles sont reprises de votre compte : indiquez seulement votre niveau et vos objectifs.'
          : 'Ces informations aident notre équipe à choisir l’enseignant le plus adapté.'}
      </p>
      <AvatarPicker value={avatar} onChange={setAvatar}
        prenom={(identiteCompte ? compte.prenom : f.prenom) || (self ? '?' : '')}
        graine={graineDe(identiteCompte ? compte : f) || 'nouveau'} />
      {identiteCompte ? (
        <div className="ch-me">
          <Icon name="user" size={16} />
          <div>
            <b>{compte.prenom} {compte.nom}</b>
            <span>{[user?.email, user?.phone].filter(Boolean).join(' · ')}</span>
          </div>
          <Link to="/profil" className="ch-me-edit">Modifier dans mon profil</Link>
        </div>
      ) : (
        <>
          <Field required={!self} label={`Prénom${self ? ' (facultatif)' : ''}`}><input value={f.prenom} onChange={(e) => set('prenom', e.target.value)} placeholder="Junior" /></Field>
          <Field required={!self} label={`Nom${self ? ' (facultatif)' : ''}`}><input value={f.nom} onChange={(e) => set('nom', e.target.value)} placeholder="Kamga" /></Field>
        </>
      )}
      <SelectOther required label="Niveau scolaire" options={[...(refs?.systeme_educatif.toutes_les_classes ?? []), 'Adulte']} value={f.classe_niveau} onChange={(v) => set('classe_niveau', v)} />
      {classeAvecSerie(f.classe_niveau) && <SelectOther label="Série (facultatif)" other={false} options={seriesOptions} value={f.serie} onChange={(v) => set('serie', v)} placeholder="Aucune" />}
      <Field label={self ? 'Établissement ou formation (facultatif)' : 'Établissement'}><input value={f.etablissement_scolaire} onChange={(e) => set('etablissement_scolaire', e.target.value)} placeholder={self ? 'Ex. BTS comptabilité, préparation concours' : 'Lycée de Bonamoussadi'} /></Field>
      <Field label={self ? 'Objectifs d’apprentissage' : 'Besoins spécifiques'}><textarea rows={2} value={f.besoins_specifiques} onChange={(e) => set('besoins_specifiques', e.target.value)} placeholder={self ? 'Ex. reprendre l’anglais professionnel' : 'Ex. difficultés en algèbre'} /></Field>
      <Msg error={msg.error} />
      <div className="ks-row">
        <button type="button" className="ks-btn" onClick={onCancel}>Annuler</button>
        <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  )
}

const ACTIVE_DEMANDES = ['soumise', 'en_cours_traitement', 'proposee']

function Stat({ to, value, label, tone }: { to: string; value: number | string; label: string; tone?: 'wn' }) {
  return (
    <Link to={to} className={`ch-stat ${tone ?? ''}`}>
      <b>{value}</b>
      <span>{label}</span>
    </Link>
  )
}

// Prochains cours planifiés (toute la famille), du plus proche au plus lointain
const jourCle = (d: Date) => d.toDateString()
function quandTxt(iso: string) {
  const d = new Date(iso)
  const auj = new Date()
  const dem = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() + 1)
  if (jourCle(d) === jourCle(auj)) return 'Aujourd’hui'
  if (jourCle(d) === jourCle(dem)) return 'Demain'
  const t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const hm = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const MAX_A_VENIR = 5

function CoursAVenir({ missions }: { missions: Mission[] }) {
  const data = useApi(async () => {
    const cours = (await listCourses({ status: 'planifiee' }).catch(() => [] as Course[]))
      .filter((c) => !c.is_past)
      .sort((a, b) => a.date_heure_debut.localeCompare(b.date_heure_debut))
    const ids = [...new Set(cours.slice(0, MAX_A_VENIR).map((c) => c.enseignant_id))]
    const profs = new Map(await Promise.all(ids.map(async (id) => [id, await getPresentationEnseignant(id).catch(() => null)] as const)))
    return { cours, profs }
  })
  const parMission = new Map(missions.map((m) => [m.id, m]))
  const cours = data.data?.cours ?? []
  if (data.loading || cours.length === 0) {
    // Rien de planifié : on le dit seulement si des cours sont en route
    if (data.loading || !missions.some((m) => m.status === 'active')) return null
    return (
      <>
        <div className="ch-head"><h2>Cours à venir</h2></div>
        <div className="ks-card cp-empty ch-next-empty">
          <Illu name="calendrier" />
          <b>Aucun cours planifié pour le moment</b>
          <p className="ks-mu ks-sm">L’enseignant planifie les séances : elles apparaîtront ici avec la date et l’heure.</p>
        </div>
      </>
    )
  }
  return (
    <>
      <div className="ch-head">
        <h2>Cours à venir</h2>
        <Link to="/client/historique?filtre=a_venir" className="ks-sm">{cours.length > MAX_A_VENIR ? `Voir les ${cours.length} cours →` : 'Tout l’historique →'}</Link>
      </div>
      <ol className="ch-next">
        {cours.slice(0, MAX_A_VENIR).map((c) => {
          const m = parMission.get(c.mission_id)
          const prof = data.data?.profs.get(c.enseignant_id)
          const d = new Date(c.date_heure_debut)
          const enLigne = c.mode_cours === 'en_ligne' || c.mode_cours === 'visio' || Boolean(c.lien_visio)
          return (
            <li key={c.id} className="ch-next-item">
              <span className="ch-next-date" aria-hidden="true">
                <b>{d.toLocaleDateString('fr-FR', { day: '2-digit' })}</b>
                <span>{d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>
              </span>
              <span className="ch-next-main">
                <b>{c.sujet || m?.matiere || 'Cours'}{m?.beneficiaire ? <span className="ks-mu"> · {m.beneficiaire.prenom}</span> : null}</b>
                <small>
                  <span className="ch-next-when">{quandTxt(c.date_heure_debut)}</span> · {hm(c.date_heure_debut)} – {hm(c.date_heure_fin)}
                  {prof?.prenom ? ` · avec ${prof.prenom}` : ''}
                </small>
              </span>
              <span className={`ch-next-mode ${enLigne ? 'ligne' : ''}`}>
                <Icon name={enLigne ? 'link' : 'home'} size={14} /> {enLigne ? 'En ligne' : 'À domicile'}
              </span>
              {enLigne && c.lien_visio && /^https:\/\//.test(c.lien_visio) && (
                <a href={c.lien_visio} target="_blank" rel="noopener noreferrer" className="ks-btn sm ch-next-visio">Rejoindre</a>
              )}
            </li>
          )
        })}
      </ol>
    </>
  )
}

// 2A — Onboarding & bénéficiaires
const ETAPES: { icone: Parameters<typeof Icon>[0]['name']; titre: string; texte: string }[] = [
  { icone: 'user', titre: 'Vous créez la fiche de l’élève', texte: 'Classe, établissement et matières à travailler.' },
  { icone: 'pen', titre: 'Vous décrivez votre besoin', texte: 'Objectifs, disponibilités et lieu des cours.' },
  { icone: 'phone', titre: 'Un conseiller vous rappelle', texte: 'Il affine la demande et vous propose un tarif.' },
  { icone: 'cap', titre: 'Nous vous présentons l’enseignant', texte: 'Un profil vérifié, choisi pour votre enfant.' },
]

export default function ClientHome() {
  const session = useSession()
  const benefs = useApi(listBeneficiaires)
  const aConfirmer = useApi(() => listCourses({ status: 'declaree' }).catch(() => []))
  const missions = useApi(() => listMissions().catch(() => []))
  const demandes = useApi(() => listDemandes().catch(() => []))
  // Règle 4 du cahier des charges : alerte d'encours bloquant dès le tableau de bord
  const encours = useApi(async () => {
    const id = await resolveFamilleId()
    return id ? getEncours(id).catch(() => null) : null
  })
  // /client?ajout=enfant ouvre directement la fiche d'un nouvel enfant (lien depuis « Pour qui ? »)
  const [params, setParams] = useSearchParams()
  const [mode, setModeEtat] = useState<Mode>(params.get('ajout') === 'enfant' ? 'child' : 'list')
  const setMode = (m: Mode) => {
    setModeEtat(m)
    if (params.has('ajout')) setParams((p) => { p.delete('ajout'); return p }, { replace: true })
  }
  const [retrait, setRetrait] = useState<Beneficiaire | null>(null)
  const [retire, setRetire] = useState<Beneficiaire | null>(null)
  const fermerToast = useCallback(() => setRetire(null), [])

  // Nouvelle fiche : on enchaîne directement sur la demande de cours pour cet élève
  const navigate = useNavigate()
  const done = async (nouveau?: number) => {
    if (nouveau) { navigate(`/client/demande?beneficiaire=${nouveau}&nouveau=1`); return }
    setMode('list')
    await benefs.reload()
  }
  const list = (benefs.data ?? []).filter((b) => b.is_active)
  const retires = (benefs.data ?? []).filter((b) => !b.is_active)
  const annulerRetrait = async (b: Beneficiaire) => {
    setRetire(null)
    try { await reactiverBeneficiaire(b.id) } catch { /* l'élève reste dans « Élèves retirés » */ }
    await benefs.reload()
  }
  const prenom = session?.user.first_name?.trim() || ''
  const nbConfirmer = aConfirmer.data?.length ?? 0
  const nbMissions = (missions.data ?? []).filter((m) => m.status === 'active').length
  const nbDemandes = (demandes.data ?? []).filter((d) => ACTIVE_DEMANDES.includes(d.statut)).length

  if (mode !== 'list') {
    return <AppShell><BenefForm mode={mode} onDone={done} onCancel={() => setMode('list')} /></AppShell>
  }

  return (
    <AppShell>
      <PageHero
        title={<>Bonjour{prenom ? ` ${prenom}` : ''}</>}
        text={list.length === 0 ? 'Commençons par savoir qui va suivre les cours.' : 'Retrouvez ici le suivi des cours de votre famille.'}
        action={list.length > 0 && (
          <div className="ch-hero-acts">
            <button type="button" className="ks-btn ch-hero-add" onClick={() => setMode('child')}><Icon name="users" size={18} /> Ajouter un enfant</button>
            <Link to="/client/demande" className="ks-btn p ch-hero-cta"><Icon name="plus" size={18} /> Demander un cours</Link>
          </div>
        )}
      />

      <Loadable loading={benefs.loading} error={benefs.error} onRetry={benefs.reload}>
        {encours.data && !encours.data.peut_creer_demande && (
          <div className="cp-block-banner" role="alert">
            <div>
              <b>Nouvelle demande de cours impossible</b>
              <p>{encours.data.motif_blocage ?? `Votre encours (${fcfa(encours.data.encours_net)}) dépasse le plafond autorisé ou une facture est échue depuis plus de 10 jours.`}</p>
            </div>
            <Link to="/client/factures" className="ks-btn er">Régler mes factures</Link>
          </div>
        )}
        {nbConfirmer > 0 && (
          <Link to="/client/missions" className="ch-todo">
            <span className="ch-todo-ico"><Icon name="check" /></span>
            <span>
              <b>{nbConfirmer} séance{nbConfirmer > 1 ? 's' : ''} à confirmer</b>
              <small>Lisez le compte rendu et confirmez sous 72 h.</small>
            </span>
            <span className="ch-todo-go" aria-hidden="true">→</span>
          </Link>
        )}

        {list.length === 0 ? (
          <>
            <div className="ch-onboard">
              <button type="button" className="ch-choice" onClick={() => setMode('child')}>
                <span className="ch-choice-ico"><Icon name="users" size={24} /></span>
                <b>J’inscris mon enfant ou un proche</b>
                <span>Créer la fiche d’un élève : classe, établissement, besoins.</span>
                <span className="ch-choice-go">Commencer →</span>
              </button>
              <button type="button" className="ch-choice" onClick={() => setMode('self')}>
                <span className="ch-choice-ico"><Icon name="cap" size={24} /></span>
                <b>C’est pour moi-même</b>
                <span>Je suis l’apprenant (étudiant ou adulte).</span>
                <span className="ch-choice-go">Commencer →</span>
              </button>
            </div>
            <section className="ch-how" aria-labelledby="ch-how-t">
              <h2 id="ch-how-t">Comment ça se passe ?</h2>
              <ol className="ch-steps">
                {ETAPES.map((e, i) => (
                  <li key={e.titre}>
                    <span className="ch-step-ico"><Icon name={e.icone} size={20} /></span>
                    <span className="ch-step-n">Étape {i + 1}</span>
                    <b>{e.titre}</b>
                    <span className="ch-step-d">{e.texte}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        ) : (
          <>
            <div className="ch-stats">
              <Stat to="/client/missions" value={nbMissions} label="Cours en cours" />
              <Stat to="/client/missions#demandes" value={nbDemandes} label="Demandes en traitement" />
              <Stat to="/client/missions" value={nbConfirmer} label="Séances à confirmer" tone={nbConfirmer > 0 ? 'wn' : undefined} />
            </div>

            <CoursAVenir missions={missions.data ?? []} />

            <div className="ch-head">
              <h2>Mes bénéficiaires</h2>
              <span className="ks-mu ks-sm">{list.length} élève{list.length > 1 ? 's' : ''}</span>
            </div>
            <div className="ks-cards ch-grid">
              {list.map((b) => (
                <article key={b.id} className="ch-benef">
                  <div className="ch-benef-top">
                    <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={44} />
                    <div className="ch-benef-id">
                      <b>{b.user_id != null ? `${b.nom_complet} (moi)` : b.nom_complet}</b>
                      {b.etablissement_scolaire && <span className="ks-mu ks-sm">{b.etablissement_scolaire}</span>}
                    </div>
                    <EleveMenu b={b} onEdit={() => setMode({ edit: b })} onRetirer={() => setRetrait(b)} />
                  </div>
                  <div className="ch-tags">
                    <span>{b.classe_niveau}</span>
                    {b.serie && <span>Série {b.serie}</span>}
                  </div>
                  {b.besoins_specifiques && <p className="ks-sm ks-mu ch-needs">{b.besoins_specifiques}</p>}
                  <div className="ch-acts">
                    <Link to={`/client/demande?beneficiaire=${b.id}`} className="ch-ask">
                      <span className="ch-ask-txt">
                        <b>Demander un cours</b>
                        <small>{b.user_id != null ? 'Pour moi' : `Pour ${b.prenom}`}</small>
                      </span>
                      <span className="ch-ask-go" aria-hidden="true"><Icon name="arrow" size={16} /></span>
                    </Link>
                    <Link to={`/client/progression?eleve=${b.id}`} className="ch-prog" title={`Progression de ${b.prenom}`} aria-label={`Progression de ${b.prenom}`}>
                      <Icon name="trend" size={18} />
                    </Link>
                  </div>
                </article>
              ))}
              <CarteAjout titre="Ajouter un enfant" texte="Ou un proche qui suivra des cours" onClick={() => setMode('child')} />
            </div>
            {!(benefs.data ?? []).some((b) => b.user_id != null) && (
              <p className="ch-self">
                Les cours sont aussi pour vous ? <button type="button" onClick={() => setMode('self')}>Créer mon profil apprenant</button>
              </p>
            )}
          </>
        )}
        <ElevesRetires list={retires} onRestored={() => void benefs.reload()} />
      </Loadable>

      {retrait && (
        <RetirerEleve b={retrait} missions={missions.data ?? []} demandes={demandes.data ?? []}
          onClose={() => setRetrait(null)}
          onDone={(b) => { setRetrait(null); setRetire(b); void benefs.reload() }} />
      )}
      {retire && <RetraitToast b={retire} onUndo={() => void annulerRetrait(retire)} onClose={fermerToast} />}
    </AppShell>
  )
}
