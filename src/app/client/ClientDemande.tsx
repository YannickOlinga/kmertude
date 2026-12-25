import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import { Field, Illu, Loadable, Msg, Req, Seg, SelectOther } from '../ui'
import { AdresseFields } from '../fields'
import { EMPTY_ADRESSE, useReferentiels, type Adresse } from '../referentiels'
import { createDemande, fcfa, getEncours, listBeneficiaires, listDemandes, type Modalite } from '../../lib/backend'
import { ApiError } from '../../lib/api'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import DispoPicker from '../DispoPicker'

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
const CONTACTS = ['Appel téléphonique', 'WhatsApp', 'SMS', 'Email']
const dureeTxt = (h: number) => {
  const m = Math.round((h % 1) * 60)
  return m ? `${Math.floor(h)} h ${m}` : `${h} h`
}

export default function ClientDemande() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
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
  const [contact, setContact] = useState('')
  const [msg, setMsg] = useState<{ error?: string }>({})
  const [busy, setBusy] = useState(false)
  const [blocked402, setBlocked402] = useState('')
  const [errEleve, setErrEleve] = useState(false)

  const enc = data.data?.encours
  const blocked = Boolean(blocked402) || (enc != null && !enc.peut_creer_demande)
  const benefs = data.data?.benefs ?? []
  // Élève choisi : clic, sinon ?beneficiaire= de l'URL, sinon l'unique élève du compte
  const chosen = benefs.find((b) => String(b.id) === benef) ?? (benefs.length === 1 ? benefs[0] : undefined)
  const choisir = (id: number) => { setBenef(String(id)); setErrEleve(false); setMsg({}) }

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
      const d = await createDemande({
        beneficiaire_id: chosen.id,
        matiere: matiere.trim(),
        niveau: chosen.classe_niveau,
        modalite,
        // L'API n'accepte que des heures entières : arrondi au-dessus, et volume exact précisé au conseiller.
        // Le moyen de contact n'a pas de champ dédié : il est transmis au conseiller avec les disponibilités.
        heures_semaine_souhaitees: Math.min(HEURES_MAX, Math.ceil(heures)),
        localisation_ville: adresse.ville.trim(),
        commune_arrondissement: adresse.arrondissement.trim() || null,
        localisation_quartier: adresse.quartier.trim(),
        localisation_point_repere: adresse.repere?.trim() || null,
        disponibilites: [Number.isInteger(heures) ? '' : `Volume souhaité : ${dureeTxt(heures)} par semaine.`, contact ? `Contact préféré : ${contact}.` : '', dispo.trim()].filter(Boolean).join(' ') || null,
        objectifs: objectifs.trim() || null,
        rythme: rythme || null,
      })
      // Direction Missions : la confirmation s'affiche en tête, avec la demande qui vient d'être créée
      navigate(`/client/missions?demande=${d.id}`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setBlocked402(err.message)
      else setMsg({ error: errorMessage(err) })
    } finally {
      setBusy(false)
    }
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

        {params.get('nouveau') && chosen && (
          <div className="ch-todo cd-nouveau" role="status">
            <span className="ch-todo-ico"><Icon name="check" /></span>
            <span><b>{chosen.user_id != null ? 'Votre profil apprenant est créé' : `La fiche de ${chosen.prenom} est créée`}</b><small>Décrivez maintenant le cours souhaité, ou <Link to="/client">revenez à l’accueil</Link>.</small></span>
          </div>
        )}
        <div className="cd-layout cd-solo">
          {benefs.length === 0 ? (
            <div className="ks-card cp-empty">
              <Illu name="enseignement" />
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
                  <Link to="/client?ajout=enfant" className="cd-who-add">
                    <span className="cd-who-add-plus" aria-hidden="true"><Icon name="plus" size={16} /></span>
                    <span><b>Ajouter un enfant</b><small>Nouvelle fiche élève</small></span>
                  </Link>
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
                <SelectOther label="Moyen de contact préféré (facultatif)" options={CONTACTS} value={contact} onChange={setContact} other={false} placeholder="Indifférent" />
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

        </div>
      </Loadable>
    </AppShell>
  )
}
