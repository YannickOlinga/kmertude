import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import { Bd, Field, Loadable, Msg, Req, Seg, SelectOther } from '../ui'
import { AdresseFields } from '../fields'
import { EMPTY_ADRESSE, useReferentiels, type Adresse } from '../referentiels'
import {
  DEMANDE_STATUT, MODALITE_LABEL, annulerDemande, createDemande, dateFr, fcfa, getEncours, listBeneficiaires, listDemandes,
  type DemandeStatut, type Modalite,
} from '../../lib/backend'
import { ApiError } from '../../lib/api'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import DispoPicker from '../DispoPicker'
import DemandeDetail from './DemandeDetail'
import { demandeModifiable, type DemandeCours } from '../../lib/backend'

const PROGRESS: DemandeStatut[] = ['soumise', 'en_cours_traitement', 'proposee', 'affectee']
const PROGRESS_LABEL = ['Envoyée', 'Qualifiée', 'Enseignant proposé', 'Affectée']

function Block({ n, title, children, required }: { n: number; title: string; children: ReactNode; required?: boolean }) {
  return (
    <section className="cd-block">
      <h2><span>{n}</span>{title}{required && <Req />}</h2>
      {children}
    </section>
  )
}

// 2B — Demander un cours. Le tarif n'est pas saisi : l'administration le fixe.
// Volume hebdomadaire réglé par quarts d'heure
const PAS = 0.25
const HEURES_MIN = 1
const HEURES_MAX = 40
const dureeTxt = (h: number) => {
  const m = Math.round((h % 1) * 60)
  return m ? `${Math.floor(h)} h ${m}` : `${h} h`
}

export default function ClientDemande() {
  const [params] = useSearchParams()
  const refs = useReferentiels()
  const data = useApi(async () => {
    const [benefs, demandes] = await Promise.all([listBeneficiaires(), listDemandes()])
    const familleId = benefs[0]?.famille_id ?? demandes[0]?.famille_id
    const encours = familleId ? await getEncours(familleId).catch(() => null) : null
    return { benefs: benefs.filter((b) => b.is_active), demandes, encours }
  })

  const [benef, setBenef] = useState(params.get('beneficiaire') ?? '')
  const [matiere, setMatiere] = useState(params.get('matiere') ?? '')
  const [modalite, setModalite] = useState<Modalite>('presentiel')
  const [heures, setHeures] = useState(2)
  const [adresse, setAdresse] = useState<Adresse>(EMPTY_ADRESSE)
  const [dispo, setDispo] = useState('')
  const [objectifs, setObjectifs] = useState('')
  const [rythme, setRythme] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const [blocked402, setBlocked402] = useState('')
  const [ouverte, setOuverte] = useState<DemandeCours | null>(null)
  const [errEleve, setErrEleve] = useState(false)

  const enc = data.data?.encours
  const blocked = Boolean(blocked402) || (enc != null && !enc.peut_creer_demande)
  const benefs = data.data?.benefs ?? []
  // Élève choisi : clic, sinon ?beneficiaire= de l'URL, sinon l'unique élève du compte
  const chosen = benefs.find((b) => String(b.id) === benef) ?? (benefs.length === 1 ? benefs[0] : undefined)
  const choisir = (id: number) => { setBenef(String(id)); setErrEleve(false); setMsg({}) }
  const demandes = data.data?.demandes ?? []

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (blocked) return
    if (!chosen) {
      setErrEleve(true)
      setMsg({ error: 'Choisissez l’élève concerné.' })
      document.getElementById('cd-who')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (!matiere.trim()) { setMsg({ error: 'Choisissez la matière.' }); return }
    if (!adresse.ville.trim() || !adresse.quartier.trim()) { setMsg({ error: 'Ville et quartier sont obligatoires.' }); return }
    setBusy(true)
    setMsg({})
    try {
      await createDemande({
        beneficiaire_id: chosen.id,
        matiere: matiere.trim(),
        niveau: chosen.classe_niveau,
        modalite,
        // L'API n'accepte que des heures entières : arrondi au-dessus, et volume exact précisé au conseiller
        heures_semaine_souhaitees: Math.min(HEURES_MAX, Math.ceil(heures)),
        localisation_ville: adresse.ville.trim(),
        commune_arrondissement: adresse.arrondissement.trim() || null,
        localisation_quartier: adresse.quartier.trim(),
        localisation_point_repere: adresse.repere?.trim() || null,
        disponibilites: [Number.isInteger(heures) ? '' : `Volume souhaité : ${dureeTxt(heures)} par semaine.`, dispo.trim()].filter(Boolean).join(' ') || null,
        objectifs: objectifs.trim() || null,
        rythme: rythme || null,
      })
      setMatiere(''); setDispo(''); setObjectifs(''); setRythme('')
      setMsg({ ok: 'Demande envoyée ! Un conseiller vous appelle pour la qualifier et fixer le tarif.' })
      await data.reload()
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setBlocked402(err.message)
      else setMsg({ error: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (id: number) => {
    if (!window.confirm('Annuler cette demande ?')) return
    try { await annulerDemande(id); await data.reload() } catch (err) { window.alert(errorMessage(err)) }
  }

  return (
    <AppShell wide>
      <PageHero title="Demander un cours" text="Décrivez votre besoin en quelques minutes. Un conseiller vous rappelle pour fixer le tarif et choisir l’enseignant." />

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        {blocked && (
          <div className="cp-block-banner" role="alert">
            <div>
              <b>Nouvelle demande impossible pour le moment</b>
              <p>
                {blocked402 || enc?.motif_blocage || 'Une facture est échue depuis plus de 10 jours.'}
                {enc && enc.total_facture_non_solde > 0 && <> Montant dû : <b>{fcfa(enc.total_facture_non_solde)}</b>.</>}
              </p>
            </div>
            <Link to="/client/factures" className="ks-btn er">Régler ma facture</Link>
          </div>
        )}

        <div className="cd-layout">
          {benefs.length === 0 ? (
            <div className="ks-card cp-empty">
              <span className="cp-empty-ico"><Icon name="users" size={24} /></span>
              <b>Ajoutez d’abord l’élève qui suivra les cours</b>
              <p className="ks-mu ks-sm">Sa classe et ses besoins nous aident à choisir le bon enseignant.</p>
              <Link to="/client" className="ks-btn p">Ajouter un élève</Link>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className={`ks-card cd-form ${blocked ? 'is-blocked' : ''}`}>
              <Block n={1} title="Pour qui ?" required>
                <div className={`cd-who ${errEleve ? 'has-err' : ''}`} id="cd-who" role="radiogroup" aria-label="Élève concerné">
                  {benefs.map((b) => {
                    const on = chosen?.id === b.id
                    return (
                      <button key={b.id} type="button" role="radio" aria-checked={on}
                        className={on ? 'on' : ''} onClick={() => choisir(b.id)}>
                        <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={36} />
                        <span>
                          <b>{b.user_id != null ? 'Moi-même' : b.prenom}</b>
                          <small>{b.user_id != null ? 'Étudiant · ' : ''}{b.classe_niveau}{b.serie ? ` · ${b.serie}` : ''}</small>
                        </span>
                        <span className="cd-who-check" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                      </button>
                    )
                  })}
                </div>
                {errEleve && <p className="cd-err" role="alert">Choisissez l’élève qui suivra les cours.</p>}
                {chosen && benefs.length > 1 && <p className="ks-sm ks-mu cd-chosen">Niveau retenu : <b>{chosen.classe_niveau}</b></p>}
              </Block>

              <Block n={2} title="Le cours">
                <SelectOther required label="Matière" options={refs?.systeme_educatif.matieres_courantes ?? []} value={matiere} onChange={setMatiere} />
                <div className="ks-f">Modalité</div>
                <Seg value={modalite} onChange={setModalite} options={[['presentiel', 'À domicile'], ['en_ligne', 'En ligne'], ['hybride', 'Hybride']]} />
                <div className="ks-f">Heures par semaine</div>
                <div className="cd-stepper">
                  <button type="button" onClick={() => setHeures((h) => Math.max(HEURES_MIN, h - PAS))} disabled={heures <= HEURES_MIN} aria-label="15 minutes de moins">−</button>
                  <span aria-live="polite"><b>{dureeTxt(heures)}</b> / semaine</span>
                  <button type="button" onClick={() => setHeures((h) => Math.min(HEURES_MAX, h + PAS))} disabled={heures >= HEURES_MAX} aria-label="15 minutes de plus">+</button>
                </div>
              </Block>

              <Block n={3} title={modalite === 'en_ligne' ? 'Votre localisation' : 'Où se déroulent les cours ?'}>
                <AdresseFields value={adresse} onChange={setAdresse} requis={['ville', 'quartier']} />
              </Block>

              <Block n={4} title="Vos préférences">
                <SelectOther label="Rythme (facultatif)" options={refs?.systeme_educatif.rythmes_cours ?? []} value={rythme} onChange={setRythme} other={false} placeholder="Indifférent" />
                <DispoPicker value={dispo} onChange={setDispo} />
                <Field label="Objectifs (facultatif)"><textarea rows={2} value={objectifs} onChange={(e) => setObjectifs(e.target.value)} placeholder="Ex. préparer le Probatoire" /></Field>
              </Block>

              <div className="cd-foot">
                <p className="ks-mu ks-sm">Le tarif est fixé par notre équipe après un appel de qualification, avant tout engagement.</p>
                <Msg {...msg} />
                <button type="submit" className="ks-btn p w" disabled={busy || blocked}>{busy ? 'Envoi…' : 'Envoyer ma demande'}</button>
              </div>
            </form>
          )}

          <aside className="cd-side">
            <h2>Mes demandes</h2>
            {demandes.length === 0 && <p className="ks-mu ks-sm">Vos demandes apparaîtront ici avec leur avancement.</p>}
            {demandes.map((d) => {
              const step = PROGRESS.indexOf(d.statut)
              return (
                <article key={d.id} className="ks-card cd-dem">
                  <div className="ks-sp">
                    <b>{d.matiere}</b>
                    <Bd s={DEMANDE_STATUT[d.statut]} />
                  </div>
                  <div className="ks-mu ks-sm">
                    {(() => { const e = benefs.find((b) => b.id === d.beneficiaire_id); return e ? `${e.user_id != null ? 'Moi-même' : e.prenom} · ` : '' })()}{d.niveau} · {MODALITE_LABEL[d.modalite]} · {d.localisation_quartier}, {d.localisation_ville}
                  </div>
                  {step >= 0 && (
                    <ol className="cd-progress" aria-label="Avancement">
                      {PROGRESS_LABEL.map((l, i) => <li key={l} className={i <= step ? 'on' : ''} title={l} />)}
                    </ol>
                  )}
                  <div className="ks-sp ks-sm">
                    <span className="ks-mu">Envoyée le {dateFr(d.date_soumission)}</span>
                    {d.tarif_horaire_client ? <b>{fcfa(d.tarif_horaire_client)}/h</b> : null}
                  </div>
                  <div className="cd-dem-acts">
                    <button type="button" className="cd-link" onClick={() => setOuverte(d)}>
                      <Icon name="eye" size={14} /> {demandeModifiable(d) ? 'Voir / modifier' : 'Voir le détail'}
                    </button>
                    {['soumise', 'en_cours_traitement'].includes(d.statut) && (
                      <button type="button" className="cd-cancel" onClick={() => cancel(d.id)}><Icon name="x" size={14} /> Annuler</button>
                    )}
                  </div>
                </article>
              )
            })}
          </aside>
        </div>
      </Loadable>
      {ouverte && (
        <DemandeDetail demande={ouverte} eleve={data.data?.benefs.find((b) => b.id === ouverte.beneficiaire_id)}
          onClose={() => setOuverte(null)} onSaved={() => { void data.reload() }} />
      )}
    </AppShell>
  )
}
