import { lazy, Suspense, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon, type IconName } from '../icons'
import { Bd, Field, Loadable, Msg, Seg } from '../ui'
import { AdresseFields } from '../fields'
import { EMPTY_ADRESSE, type Adresse } from '../referentiels'
import { useEnseignant } from './useEnseignant'
import {
  DOCS_FACULTATIFS, DOCS_OBLIGATOIRES, DOCUMENT_LABEL, addZone, dejaRemplace, obligatoiresEnvoyes, slotDocument, deleteDocument, deleteZone, downloadDocument, getCoordonnees, listMesDocuments, listZones,
  saveCoordonnees, uploadDocument, type DocumentEnseignant, type DocumentType,
} from '../../lib/backend'
import { ACCEPTED_FILES, verifierFichier } from '../../lib/teacherApplications'
import { composerTelephone, localCamerounais, MSG_MOMO, telephoneValide } from '../../lib/telephone'
import { ChampTelephone } from '../../components/IndicatifPays'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './ens.css'
import './zone-carte.css'

type Tab = 'z' | 'm' | 'd'

const ZoneCarte = lazy(() => import('./ZoneCarte'))
const RAYON_MAX = 50
const RAYONS_RAPIDES = [2, 5, 10, 20]

function Zones({ enseignantId }: { enseignantId: number | undefined }) {
  const zones = useApi(() => (enseignantId ? listZones(enseignantId) : Promise.resolve([])), [enseignantId])
  const [adresse, setAdresse] = useState<Adresse>(EMPTY_ADRESSE)
  const [rayon, setRayon] = useState(5)
  const [focus, setFocus] = useState<number | null>(null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const apercu = adresse.ville.trim() ? { ville: adresse.ville, arrondissement: adresse.arrondissement || null, quartier: adresse.quartier || null } : null

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!enseignantId) { setMsg({ error: 'Enregistrez d’abord votre numéro Mobile Money (onglet Mobile Money) pour activer votre profil.' }); return }
    if (!adresse.ville.trim()) { setMsg({ error: 'Choisissez au moins la ville.' }); return }
    setBusy(true)
    setMsg({})
    try {
      await addZone(enseignantId, {
        ville: adresse.ville.trim(),
        commune_arrondissement: adresse.arrondissement.trim() || null,
        quartier: adresse.quartier.trim() || null,
        rayon_km: Math.min(RAYON_MAX, Math.max(1, Math.round(rayon))),
      })
      setAdresse(EMPTY_ADRESSE)
      setMsg({ ok: 'Zone ajoutée.' })
      await zones.reload()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(false)
    }
  }
  const remove = async (id: number) => {
    if (!window.confirm('Supprimer cette zone ?')) return
    try { await deleteZone(id); if (focus === id) setFocus(null); await zones.reload() } catch (x) { window.alert(errorMessage(x)) }
  }
  const pct = ((rayon - 1) / (RAYON_MAX - 1)) * 100

  return (
    <div className="zn">
      <div className="zn-grid">
        <form onSubmit={add} noValidate className="zn-form">
          <h3>Ajouter une zone</h3>
          <p className="ks-mu ks-sm">Choisissez le quartier de départ, puis réglez jusqu’où vous acceptez de vous déplacer.</p>
          <AdresseFields value={adresse} onChange={setAdresse} repere={false} requis={['ville']} />

          <div className="zn-rayon">
            <div className="zn-rayon-head">
              <label htmlFor="zn-rayon">Rayon de déplacement</label>
              <output htmlFor="zn-rayon" className="zn-rayon-val">{rayon} km</output>
            </div>
            <input id="zn-rayon" type="range" min={1} max={RAYON_MAX} step={1} value={rayon}
              onChange={(e) => setRayon(Number(e.target.value))} style={{ '--p': `${pct}%` } as CSSProperties}
              aria-valuetext={`${rayon} kilomètres`} />
            <div className="zn-rayon-scale" aria-hidden="true"><span>1 km</span><span>{RAYON_MAX / 2} km</span><span>{RAYON_MAX} km</span></div>
            <div className="zn-rapides" role="group" aria-label="Rayons courants">
              {RAYONS_RAPIDES.map((r) => (
                <button key={r} type="button" className={rayon === r ? 'on' : ''} aria-pressed={rayon === r} onClick={() => setRayon(r)}>{r} km</button>
              ))}
            </div>
          </div>

          <Msg {...msg} />
          <button type="submit" className="ks-btn p w" disabled={busy}>{busy ? 'Ajout…' : '＋ Ajouter la zone'}</button>
        </form>

        <div className="zn-map">
          <Suspense fallback={<div className="ec-map zc-map" />}>
            <ZoneCarte zones={zones.data ?? []} apercu={apercu} rayonKm={rayon} focus={focus} />
          </Suspense>
        </div>
      </div>

      <div className="zn-list-head">
        <h3>Mes zones</h3>
        {!!zones.data?.length && <span className="ks-mu ks-sm">{zones.data.length} zone{zones.data.length > 1 ? 's' : ''}</span>}
      </div>
      <Loadable loading={zones.loading} error={zones.error} onRetry={zones.reload}>
        {zones.data?.length === 0 && <p className="ks-mu ks-sm">Aucune zone pour l’instant : ajoutez les quartiers où vous pouvez vous déplacer.</p>}
        <div className="ed-zones">
          {zones.data?.map((z) => (
            <div key={z.id} className={`ed-zone${focus === z.id ? ' on' : ''}`}>
              <button type="button" className="ed-zone-main" onClick={() => setFocus(z.id)} title="Voir sur la carte">
                <span className="ed-zone-pin" aria-hidden="true"><Icon name="pin" size={18} /></span>
                <span className="ed-zone-txt">
                  <b>{z.quartier || z.commune_arrondissement || z.ville}</b>
                  <small>{[z.quartier && z.commune_arrondissement, z.ville].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="ed-zone-km">{z.rayon_km ?? '—'} km</span>
              </button>
              <button type="button" className="ed-x" onClick={() => remove(z.id)} aria-label="Supprimer la zone" title="Supprimer"><Icon name="trash" size={15} /></button>
            </div>
          ))}
        </div>
      </Loadable>
    </div>
  )
}

function MobileMoney({ onSaved }: { onSaved: () => void }) {
  const coord = useApi(() => getCoordonnees().catch(() => null))
  if (coord.loading) return <p className="ks-state">Chargement…</p>
  return <MobileMoneyForm key={coord.data?.numero_mobile_money ?? 'new'} initial={coord.data} onSaved={async () => { await coord.reload(); onSaved() }} />
}

function MobileMoneyForm({ initial, onSaved }: { initial: Awaited<ReturnType<typeof getCoordonnees>> | null; onSaved: () => void }) {
  const [op, setOp] = useState<'mtn_momo' | 'orange_money'>(initial?.operateur ?? 'mtn_momo')
  const [num, setNum] = useState(localCamerounais(initial?.numero_mobile_money))
  const [nom, setNom] = useState(initial?.nom_titulaire_compte ?? '')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!telephoneValide('CM', num)) { setMsg({ error: MSG_MOMO }); return }
    if (nom.trim().length < 2) { setMsg({ error: 'Nom du titulaire requis.' }); return }
    setBusy(true)
    setMsg({})
    try {
      await saveCoordonnees({ operateur: op, numero_mobile_money: composerTelephone('CM', num), nom_titulaire_compte: nom.trim() })
      setMsg({ ok: 'Coordonnées enregistrées.' })
      onSaved()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <p className="ks-mu ks-sm">Vos rémunérations sont versées sur ce numéro. Le nom du titulaire doit correspondre à votre identité.</p>
      {initial && <p className="ks-sm">{initial.est_verifie ? <Bd s={{ label: 'Numéro vérifié', tone: 'ok' }} /> : <Bd s={{ label: 'Vérification en attente', tone: 'wn' }} />}</p>}
      <Seg value={op} onChange={setOp} options={[['mtn_momo', 'MTN MoMo'], ['orange_money', 'Orange Money']]} />
      <Field required label="Numéro"><ChampTelephone fixe value={{ pays: 'CM', local: num }} onChange={(t) => setNum(t.local)} /></Field>
      <Field required label="Nom du titulaire du compte SIM"><input value={nom} onChange={(e) => setNom(e.target.value)} /></Field>
      <Msg {...msg} />
      <button type="submit" className="ks-btn p w" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  )
}

const DOC_STATUS = {
  valide: { label: 'Validé', tone: 'ok' },
  refuse: { label: 'Refusé', tone: 'er' },
  en_attente: { label: 'En vérification', tone: 'wn' },
} as const
// Icône par type de pièce
const DOC_ICON: Record<DocumentType, IconName> = {
  cni: 'idcard', diplome: 'cap', justificatif_etudes: 'cap', casier_judiciaire: 'shield', cv: 'file', rib: 'money', autre: 'file',
}
const SLOT_ICON: Record<string, IconName> = { identite: 'idcard', etudes: 'cap' }
const taille = (o: number) => (o > 1_000_000 ? `${(o / 1_000_000).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(o / 1000))} Ko`)

function Documents() {
  const docs = useApi(listMesDocuments)
  const [type, setType] = useState<DocumentType>('casier_judiciaire')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef<{ type: DocumentType; replace: DocumentEnseignant | null; key: string }>({ type: 'cni', replace: null, key: '' })

  const pick = (t: DocumentType, replace: DocumentEnseignant | null = null, key: string = t) => {
    pending.current = { type: t, replace, key }
    input.current?.click()
  }
  const upload = async (file: File | undefined) => {
    if (!file) return
    const fe = await verifierFichier(file)
    if (input.current) input.current.value = ''
    if (fe) { setMsg({ error: fe }); return }
    const { type: t, replace, key } = pending.current
    setBusy(key)
    setMsg({})
    try {
      await uploadDocument(t, file)
      // Remplacement d'un document rejeté : l'ancien reste sur le serveur, c'est ce qui permet à l'équipe de voir
      // qu'il s'agit d'un remplacement. Il est supprimé quand le nouveau est validé. (« autre » : pas de suivi)
      if (replace && t === 'autre') await deleteDocument(replace.id).catch(() => null)
      setMsg({ ok: `${DOCUMENT_LABEL[t]} envoyé : il sera vérifié par notre équipe.` })
      await docs.reload()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(null)
      if (input.current) input.current.value = ''
    }
  }
  const open = async (d: DocumentEnseignant) => {
    try {
      const url = URL.createObjectURL(await downloadDocument(d.id))
      const a = document.createElement('a')
      a.href = url
      a.download = d.nom_fichier_original
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (x) { window.alert(errorMessage(x)) }
  }
  const remove = async (d: DocumentEnseignant) => {
    if (!window.confirm(`Supprimer « ${d.nom_fichier_original} » ?`)) return
    try { await deleteDocument(d.id); await docs.reload() } catch (x) { window.alert(errorMessage(x)) }
  }

  const all = docs.data ?? []
  const fait = obligatoiresEnvoyes(all)
  const total = DOCS_OBLIGATOIRES.length
  // Fichiers déjà rattachés à une pièce obligatoire (affichés dans leur créneau)
  const enCreneau = new Set(DOCS_OBLIGATOIRES.map((sl) => slotDocument(sl, all)?.id).filter(Boolean))
  const autres = all.filter((d) => !enCreneau.has(d.id) && !dejaRemplace(d, all))

  const actions = (d: DocumentEnseignant, key: string) => (
    <span className="ed-doc-act">
      <button type="button" className="ed-icon-btn" onClick={() => open(d)} title="Télécharger" aria-label={`Télécharger ${d.nom_fichier_original}`}><Icon name="download" size={16} /></button>
      {d.statut === 'en_attente' && <button type="button" className="ed-icon-btn er" onClick={() => remove(d)} title="Supprimer" aria-label="Supprimer"><Icon name="trash" size={16} /></button>}
      {d.statut === 'refuse' && (
        <button type="button" className="ks-btn sm p" disabled={busy !== null} onClick={() => pick(d.type_document, d, key)}>
          <Icon name="refresh" size={14} /> {busy === key ? 'Envoi…' : 'Remplacer'}
        </button>
      )}
      {d.statut === 'valide' && <span className="ed-locked" title="Un document validé ne peut plus être modifié"><Icon name="lock" size={14} /> Verrouillé</span>}
    </span>
  )

  return (
    <>
      <input ref={input} type="file" accept={ACCEPTED_FILES} hidden onChange={(e) => upload(e.target.files?.[0])} />
      <Loadable loading={docs.loading} error={docs.error} onRetry={docs.reload}>
        <div className="ed-req-head">
          <div>
            <h3>Documents obligatoires</h3>
            <p className="ks-mu ks-sm">Nécessaires pour certifier votre profil et recevoir des missions.</p>
          </div>
          <span className={`ks-bd ${fait === total ? 'ok' : 'wn'}`}>{fait}/{total} envoyé{fait > 1 ? 's' : ''}</span>
        </div>
        <i className="cm-bar ed-req-bar"><i style={{ width: `${(fait / total) * 100}%` }} /></i>

        <ul className="ed-slots">
          {DOCS_OBLIGATOIRES.map((sl) => {
            const d = slotDocument(sl, all)
            const etat = !d ? 'manquant' : d.statut
            return (
              <li key={sl.key} className={`ed-slot ${etat}`}>
                <span className="ed-slot-ico" aria-hidden="true"><Icon name={SLOT_ICON[sl.key] ?? 'file'} size={20} /></span>
                <span className="ed-slot-txt">
                  <b>{sl.label} <em className="ed-req">Obligatoire</em></b>
                  {d ? <small><Icon name="file" size={12} /> {d.nom_fichier_original} · {taille(d.taille_octets)}</small> : <small>{sl.hint}</small>}
                  {d?.statut === 'refuse' && d.motif_rejet && <small className="ed-motif"><Icon name="alert" size={12} /> {d.motif_rejet}</small>}
                </span>
                <span className="ed-slot-side">
                  {d ? <Bd s={DOC_STATUS[d.statut]} /> : <span className="ks-bd er">Manquant</span>}
                  {d ? actions(d, sl.key) : (
                    <button type="button" className="ks-btn sm p" disabled={busy !== null} onClick={() => pick(sl.types[0]!, null, sl.key)}>
                      <Icon name="upload" size={14} /> {busy === sl.key ? 'Envoi…' : 'Téléverser'}
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="ed-sub">
          <h3>Documents complémentaires <span className="ks-mu ks-sm">· facultatifs</span></h3>
          <p className="ks-mu ks-sm">Un casier judiciaire ou un CV renforce votre profil auprès des familles.</p>
          {autres.length > 0 && (
            <ul className="ed-slots">
              {autres.map((d) => (
                <li key={d.id} className={`ed-slot ${d.statut}`}>
                  <span className="ed-slot-ico" aria-hidden="true"><Icon name={DOC_ICON[d.type_document]} size={20} /></span>
                  <span className="ed-slot-txt">
                    <b>{DOCUMENT_LABEL[d.type_document]}</b>
                    <small><Icon name="file" size={12} /> {d.nom_fichier_original} · {taille(d.taille_octets)}</small>
                    {d.statut === 'refuse' && d.motif_rejet && <small className="ed-motif"><Icon name="alert" size={12} /> {d.motif_rejet}</small>}
                  </span>
                  <span className="ed-slot-side">
                    <Bd s={DOC_STATUS[d.statut]} />
                    {actions(d, `x${d.id}`)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="ed-add">
            <label className="ks-f ed-add-type">
              Type de document
              <select value={type} onChange={(e) => setType(e.target.value as DocumentType)}>
                {DOCS_FACULTATIFS.map((t) => <option key={t} value={t}>{DOCUMENT_LABEL[t]}</option>)}
                <optgroup label="Pièce supplémentaire">
                  {DOCS_OBLIGATOIRES.flatMap((sl) => sl.types).map((t) => <option key={t} value={t}>{DOCUMENT_LABEL[t]}</option>)}
                </optgroup>
              </select>
            </label>
            <button type="button" className="ks-btn ed-add-btn" disabled={busy !== null} onClick={() => pick(type, null, 'add')}>
              <Icon name="upload" size={16} /> {busy === 'add' ? 'Envoi…' : 'Ajouter'}
            </button>
          </div>
        </div>
        <Msg {...msg} />
        <p className="ks-mu ks-sm ks-c ed-formats">PDF, JPG ou PNG · 10 Mo maximum par fichier</p>
      </Loadable>
    </>
  )
}

const TABS: [Tab, string, IconName, string][] = [
  ['z', 'Mes zones', 'home', 'Où pouvez-vous donner des cours ?'],
  ['m', 'Mobile Money', 'wallet', 'Où recevoir vos rémunérations ?'],
  ['d', 'Documents', 'folder', 'Pièce d’identité et diplômes'],
]

// 3B — Mon dossier : zones, Mobile Money, documents
export default function EnsDossier() {
  const ens = useEnseignant()
  const [tab, setTab] = useState<Tab>('z')
  return (
    <AppShell>
      <PageHero eyebrow="Espace enseignant" title="Mon dossier"
        text="Un dossier complet est vérifié plus vite et vous permet de recevoir des missions près de chez vous." />
      <div className="sp-tabs" role="tablist">
        {TABS.map(([id, label, icon, hint]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <span className="sp-tab-ico"><Icon name={icon} /></span>
            <span><b>{label}</b><small>{hint}</small></span>
          </button>
        ))}
      </div>
      <section className="ks-card ed-panel">
        {tab === 'z' && <Zones enseignantId={ens.data?.id} />}
        {tab === 'm' && <MobileMoney onSaved={ens.reload} />}
        {tab === 'd' && <Documents />}
      </section>
    </AppShell>
  )
}
