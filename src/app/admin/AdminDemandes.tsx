import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { BadgeCertifie } from '../Certifie'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Bd, Field, Illu, Loadable, Modal, Msg } from '../ui'
import {
  DEMANDE_STATUT, MODALITE_LABEL, PROPOSITION_STATUT, confirmerAffectation, createProposition, dateFr, fcfa, getBeneficiaire,
  getFamille, getProposition, heuresRestantes, listDemandes, listPropositionsAdmin, updateDemande, type DemandeAdmin,
} from '../../lib/backend'
import { controleTarifProf, plafondTarifProf, SEUIL_COMPATIBILITE, suggerer } from '../../lib/matching'
import { loadMatchingContext } from '../../lib/matchingData'
import { errorMessage, useApi } from '../../lib/useApi'
import { LienEleve, LienFamille } from './Liens'
import { useAnnuaire } from './annuaire'
import '../space.css'
import './admin.css'

// Repli si le serveur n'a pas encore GET /propositions-missions : ids émis depuis ce navigateur.
const SENT_KEY = 'kmertude:admin:propositions'
const readSent = (): Record<number, number[]> => { try { return JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') } catch { return {} } }
const addSent = (demande: number, prop: number) => {
  const all = readSent()
  all[demande] = [...new Set([...(all[demande] ?? []), prop])]
  try { localStorage.setItem(SENT_KEY, JSON.stringify(all)) } catch { /* ignore */ }
}

function Qualification({ demande, onSaved }: { demande: DemandeAdmin; onSaved: () => void }) {
  const ctx = useApi(async () => {
    const [famille, benef] = await Promise.all([
      getFamille(demande.famille_id).catch(() => null),
      getBeneficiaire(demande.beneficiaire_id).catch(() => null),
    ])
    return { famille, benef }
  }, [demande.id])
  const [tarif, setTarif] = useState(demande.tarif_horaire_client ? String(demande.tarif_horaire_client) : '')
  const [notes, setNotes] = useState(demande.notes_administratives ?? '')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const t = Number.parseInt(tarif.replace(/\D/g, ''), 10)
    if (!t) { setMsg({ error: 'Fixez le tarif client (FCFA/h).' }); return }
    if (notes.trim().length < 5) { setMsg({ error: 'Renseignez les notes administratives (résumé de l’appel, contraintes…).' }); return }
    setBusy(true)
    setMsg({})
    try {
      await updateDemande(demande.id, {
        tarif_horaire_client: t,
        notes_administratives: notes.trim(),
        ...(demande.statut === 'soumise' ? { statut: 'en_cours_traitement' as const } : {}),
      })
      setMsg({ ok: 'Qualification enregistrée.' })
      onSaved()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(false)
    }
  }

  const fam = ctx.data?.famille?.user
  const b = ctx.data?.benef
  const lieu = [demande.localisation_quartier, demande.commune_arrondissement, demande.localisation_ville].filter(Boolean).join(', ')
  return (
    <section className="ks-card ad-panel">
      <div className="ad-panel-head">
        <span className="ad-step">1</span>
        <div>
          <h2>Qualification</h2>
          <span className="ks-mu ks-sm">Demande D-{demande.id} · soumise le {dateFr(demande.date_soumission, true)}</span>
        </div>
        <Bd s={DEMANDE_STATUT[demande.statut]} />
      </div>

      <dl className="ad-facts">
        <div><dt>Famille</dt><dd><LienFamille id={demande.famille_id} repli={fam?.full_name ?? '…'} />
          <small>{[fam?.phone, fam?.email].filter(Boolean).join(' · ')}</small></dd></div>
        <div><dt>Élève</dt><dd><LienEleve id={demande.beneficiaire_id} repli={b ? `${b.prenom} ${b.nom}` : '…'} />
          <small>{b ? [`${b.classe_niveau}${b.serie ? ` · ${b.serie}` : ''}`, b.etablissement_scolaire, b.est_mineur === false ? 'Majeur' : b.est_mineur ? 'Mineur' : null].filter(Boolean).join(' · ') : ''}</small></dd></div>
        <div><dt>Cours</dt><dd>{demande.matiere} · {demande.niveau}<small>{MODALITE_LABEL[demande.modalite]} · {demande.heures_semaine_souhaitees} h/sem{demande.rythme ? ` · ${demande.rythme}` : ''}</small></dd></div>
        <div><dt>Lieu</dt><dd>{lieu || '—'}{demande.localisation_point_repere && <small>Repère : {demande.localisation_point_repere}</small>}</dd></div>
        <div><dt>Tarif client</dt><dd>{demande.tarif_horaire_client ? `${fcfa(demande.tarif_horaire_client)}/h` : 'À fixer'}
          <small>{demande.tarif_horaire_client ? `Prof : ${fcfa(plafondTarifProf(demande.tarif_horaire_client))}/h maximum` : 'Requis avant toute proposition'}</small></dd></div>
        <div><dt>Attente</dt><dd>{attente(demande.date_soumission)}<small>Soumise le {dateFr(demande.date_soumission)}</small></dd></div>
        <div className="full"><dt>Disponibilités</dt><dd>{demande.disponibilites || <span className="ks-mu">Non précisées</span>}</dd></div>
        <div className="full"><dt>Objectifs</dt><dd>{demande.objectifs || <span className="ks-mu">Non précisés</span>}</dd></div>
        {b?.besoins_specifiques && <div className="full"><dt>Besoins spécifiques</dt><dd>{b.besoins_specifiques}</dd></div>}
      </dl>

      <div className="ad-tarif">
        <Field required label="Tarif client (FCFA/h)"><input inputMode="numeric" value={tarif} onChange={(e) => setTarif(e.target.value)} placeholder="5 000" /></Field>
        <Field required label="Notes administratives"><textarea rows={3} aria-required="true" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Résumé de l’appel, contraintes…" /></Field>
      </div>
      <Msg {...msg} />
      <div className="ad-q-foot">
        <p className="ks-sm ks-mu">
          {demande.statut === 'soumise'
            ? 'La demande passera « En cours de traitement » : vous pourrez ensuite proposer un enseignant.'
            : 'Le tarif client sert de base au calcul de la marge de chaque enseignant.'}
        </p>
        <button type="button" className="ks-btn p ad-q-btn" disabled={busy} onClick={save}>
          <Icon name="check" size={16} /> {busy ? 'Enregistrement…' : demande.tarif_horaire_client ? 'Mettre à jour le tarif' : 'Valider le tarif client'}
        </button>
      </div>
    </section>
  )
}

function Propositions({ demande, onChange }: { demande: DemandeAdmin; onChange: () => void }) {
  const [compatibles, setCompatibles] = useState(true)
  // Choix d'un enseignant dans une fenêtre, ouverte par le bouton « + »
  const [choix, setChoix] = useState(false)
  const profs = useApi(async () => {
    const ctx = await loadMatchingContext()
    return { valides: ctx.certifies, zones: ctx.zones, charge: ctx.charge }
  })
  const [tarifs, setTarifs] = useState<Record<number, string>>({})
  const [sentIds, setSentIds] = useState<number[]>(() => readSent()[demande.id] ?? [])
  // Propositions déjà envoyées pour cette demande : API admin, sinon cache local
  const sent = useApi(async () => {
    const fromApi = await listPropositionsAdmin({ demande_cours_id: demande.id }).catch(() => null)
    if (fromApi) return fromApi
    return Promise.all(sentIds.map((id) => getProposition(id).catch(() => null)))
  }, [demande.id, sentIds.join(',')])
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState<number | null>(null)

  const client = demande.tarif_horaire_client
  // Classement automatique : matière, proximité, note, marge, charge (voir lib/matching.ts)
  const ranked = (profs.data?.valides ?? [])
    .map((e) => ({ e, s: suggerer(e, profs.data?.zones.get(e.id) ?? [], demande, client, profs.data?.charge.get(e.id) ?? 0) }))
    .sort((a, b) => Number(a.s.bloquant) - Number(b.s.bloquant) || b.s.score - a.s.score)
  const list = ranked.filter((x) => !compatibles || !x.s.bloquant)
  const nbCompatibles = ranked.filter((x) => !x.s.bloquant).length

  const send = async (enseignantId: number, defaut: number | null) => {
    const t = Number.parseInt((tarifs[enseignantId] ?? String(defaut ?? '')).replace(/\D/g, ''), 10)
    if (!client) { setMsg({ error: 'Enregistrez d’abord le tarif client (qualification).' }); return }
    if (!t) { setMsg({ error: 'Indiquez le tarif proposé à l’enseignant.' }); return }
    const trop = controleTarifProf(t, client)
    if (trop) { setMsg({ error: trop }); return }
    setBusy(enseignantId)
    setMsg({})
    try {
      const p = await createProposition({ demande_cours_id: demande.id, enseignant_id: enseignantId, tarif_horaire_propose: t, duree_validite_heures: 48 })
      addSent(demande.id, p.id)
      setSentIds(readSent()[demande.id] ?? [])
      setMsg({ ok: 'Proposition envoyée — expire dans 48 h.' })
      setChoix(false)
      onChange()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(null)
    }
  }
  const affecter = async (id: number) => {
    if (!window.confirm('Confirmer l’affectation officielle ? La mission sera créée et les coordonnées dévoilées.')) return
    try { await confirmerAffectation(id); await sent.reload(); onChange() } catch (x) { window.alert(errorMessage(x)) }
  }

  const byProf = new Map((sent.data ?? []).filter(Boolean).map((p) => [p!.enseignant_id, p!]))
  const prof = (id: number) => profs.data?.valides.find((e) => e.id === id)
  const name = (id: number) => prof(id)?.user.full_name ?? `Enseignant #${id}`
  const pastille = (id: number) => {
    const u = prof(id)?.user
    return <EleveAvatar avatar={u ? avatarCompte(u) : null} graine={u ? graineCompte(u) : `e${id}`} texte={initialesDe(name(id))} size={32} />
  }

  const envoyees = (sent.data ?? []).filter(Boolean)
  return (
    <section className="ks-card ad-panel">
      <div className="ad-panel-head">
        <span className="ad-step">2</span>
        <div>
          <h2>Proposer un enseignant</h2>
          <span className="ks-mu ks-sm">{client ? `Tarif client : ${fcfa(client)}/h` : 'Fixez d’abord le tarif client'}</span>
        </div>
      </div>

      <Msg {...msg} />

      {envoyees.length > 0 && (
        <div className="ad-sent">
          <h3>Propositions envoyées</h3>
          {envoyees.map((p) => (
            <div key={p!.id} className="ad-sent-row">
              {pastille(p!.enseignant_id)}
              <span><b><Link to={`/admin/enseignants/${p!.enseignant_id}`} className="ad-tlink">{name(p!.enseignant_id)}</Link></b><small>{fcfa(p!.tarif_horaire_propose)}/h{p!.statut === 'en_attente' ? delai(p!.date_expiration) : ''}{p!.statut === 'refusee' && p!.motif_refus ? ` · motif : ${p!.motif_refus}` : ''}</small></span>
              <Bd s={p!.statut === 'option_posee' ? { label: 'Accord du prof', tone: 'ok' } : PROPOSITION_STATUT[p!.statut]} />
              {p!.statut === 'option_posee' && <button type="button" className="ks-btn sm ok" onClick={() => affecter(p!.id)}>Confirmer l’affectation</button>}
            </div>
          ))}
        </div>
      )}

      <button type="button" className="ad-add" disabled={!client} onClick={() => { setMsg({}); setChoix(true) }}
        title={client ? 'Choisir un enseignant et lui envoyer une proposition' : 'Fixez d’abord le tarif client'}>
        <span className="ad-add-plus" aria-hidden="true"><Icon name="plus" size={20} /></span>
        <span><b>Ajouter une proposition</b><small>{client ? `${profs.data ? nbCompatibles : '…'} enseignant${nbCompatibles > 1 ? 's' : ''} compatible${nbCompatibles > 1 ? 's' : ''}` : 'Fixez d’abord le tarif client'}</small></span>
      </button>

      {choix && (
        <Modal wide title="Ajouter une proposition" onClose={() => setChoix(false)}>
          <div className="ad-filters">
            <span className="ks-mu ks-sm">Classés automatiquement par pertinence ·</span>
            <button type="button" aria-pressed={compatibles} className={compatibles ? 'on' : ''} onClick={() => setCompatibles(true)}>
              <Icon name="sparkle" size={14} /> {`Compatibles à plus de ${SEUIL_COMPATIBILITE} %`} ({profs.data ? nbCompatibles : '…'})
            </button>
            <button type="button" aria-pressed={!compatibles} className={!compatibles ? 'on' : ''} onClick={() => setCompatibles(false)}>
              Tous ({profs.data ? ranked.length : '…'})
            </button>
          </div>
          <Msg error={msg.error} />
          <Loadable loading={profs.loading} error={profs.error} onRetry={profs.reload} empty={!list.length}
            emptyText={compatibles ? 'Aucun enseignant certifié n’enseigne cette matière dans cette zone. Affichez « Tous » pour élargir.' : 'Aucun enseignant certifié.'}>
            {list.map(({ e, s: sug }, rank) => {
              const defaut = String(sug.tarifConseille ?? e.tarif_horaire ?? '')
              const t = Number.parseInt((tarifs[e.id] ?? defaut).replace(/\D/g, ''), 10) || 0
              const deja = byProf.get(e.id)
              const marge = client ? client - t : null
              const tropCher = client ? t > plafondTarifProf(client) : false
              const zones = (profs.data?.zones.get(e.id) ?? []).map((z) => z.quartier ?? z.ville).join(', ')
              return (
                <article key={e.id} className={`ad-cand ${rank < 3 && !sug.bloquant ? 'top' : ''} ${sug.bloquant ? 'off' : ''}`}>
                  {rank < 3 && !sug.bloquant && <span className="ad-cand-rank">{rank === 0 ? <><Icon name="sparkle" size={14} /> Meilleure suggestion</> : `Suggestion n°${rank + 1}`}</span>}
                  <div className="ad-cand-top">
                    <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={(e.user.first_name?.[0] ?? '?').toUpperCase()} size={36} />
                    <span className="ad-cand-id">
                      <b><Link to={`/admin/enseignants/${e.id}`} className="ad-tlink" title="Voir la fiche de l’enseignant">{e.user.first_name} {e.user.last_name?.[0] ?? ''}.</Link>{e.statut_validation === 'valide' && <BadgeCertifie size={14} />}{sug.bloquant && <em className="ad-hors" title="Ne remplit pas tous les critères de la demande (matière, zone ou compatibilité minimale)">Hors critères</em>}</b>
                      <small>{e.specialites} · {zones || 'zones non renseignées'}</small>
                    </span>
                    <span className={`ad-score ${sug.score >= 70 ? 'hi' : sug.score >= 45 ? 'md' : ''}`} title="Score de compatibilité">
                      <b>{sug.score}</b><small>%</small>
                    </span>
                  </div>
                  <ul className="ad-why">
                    {sug.raisons.map((r) => <li key={r.label} className={r.ok ? 'ok' : 'ko'}>{r.ok ? '✓' : '✕'} {r.label}</li>)}
                  </ul>
                  <div className="ad-cand-deal">
                    <label>
                      <span>Tarif prof (FCFA/h){client ? ` · max ${fcfa(plafondTarifProf(client))}` : ''}</span>
                      <input className={`ks-input ${tropCher ? 'err' : ''}`} inputMode="numeric" value={tarifs[e.id] ?? defaut} aria-invalid={tropCher}
                        onChange={(x) => setTarifs({ ...tarifs, [e.id]: x.target.value })} />
                    </label>
                    <div className={`ad-marge ${marge == null ? '' : marge > 0 && !tropCher ? 'ok' : 'er'}`}>
                      <span>{tropCher ? 'Marge insuffisante' : 'Marge / h'}</span>
                      <b>{marge == null ? '—' : fcfa(marge)}</b>
                    </div>
                    {deja && ['en_attente', 'option_posee', 'acceptee'].includes(deja.statut)
                      ? <Bd s={{ label: deja.statut === 'en_attente' ? 'Envoyée · 48 h' : PROPOSITION_STATUT[deja.statut].label, tone: 'ok' }} />
                      : <button type="button" className="ks-btn sm p" disabled={busy === e.id || !client || tropCher} title={tropCher ? 'Tarif au-dessus du plafond autorisé' : undefined} onClick={() => send(e.id, sug.tarifConseille ?? e.tarif_horaire)}>Proposer</button>}
                  </div>
                </article>
              )
            })}
          </Loadable>
        </Modal>
      )}
    </section>
  )
}

// Délai restant d'une proposition en attente
function delai(exp: string | null) {
  const h = heuresRestantes(exp)
  return h == null ? '' : h > 0 ? ` · expire dans ${h} h` : ' · délai de réponse dépassé'
}

const A_TRAITER: string[] = ['soumise', 'en_cours_traitement']
type Onglet = 'a_traiter' | 'proposee' | 'affectee' | 'fermees' | 'toutes'
const ONGLETS: [Onglet, string][] = [['a_traiter', 'À traiter'], ['proposee', 'Proposées'], ['affectee', 'Affectées'], ['fermees', 'Annulées / clôturées'], ['toutes', 'Toutes']]
const dansOnglet = (d: DemandeAdmin, o: Onglet) =>
  o === 'toutes' ? true
    : o === 'a_traiter' ? A_TRAITER.includes(d.statut)
      : o === 'proposee' ? d.statut === 'proposee'
        : o === 'affectee' ? d.statut === 'affectee'
          : d.statut === 'annulee' || d.statut === 'cloturee'

// Recherche sans accents ni casse
const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// Ancienneté d'une demande, en jours
function attente(iso: string) {
  const j = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return j <= 0 ? 'Aujourd’hui' : j === 1 ? '1 jour' : `${j} jours`
}

// 4B — Qualification & proposition
export default function AdminDemandes() {
  // ?id=… : ouverture directe d'une demande (depuis la fiche client), quel que soit son statut
  const [params] = useSearchParams()
  const [onglet, setOnglet] = useState<Onglet>(() => (params.get('id') ? 'toutes' : 'a_traiter'))
  const demandes = useApi(async () => (await listDemandes()) as DemandeAdmin[])
  const annuaire = useAnnuaire().data
  const [selected, setSelected] = useState<number | null>(() => Number(params.get('id')) || null)
  const [q, setQ] = useState('')
  const [ville, setVille] = useState('')
  const [matiere, setMatiere] = useState('')
  const [tri, setTri] = useState<'anciennes' | 'recentes'>('anciennes')

  const all = demandes.data ?? []
  const nomFamille = (d: DemandeAdmin) => annuaire?.familles.get(d.famille_id)?.full_name ?? ''
  const nomEleve = (d: DemandeAdmin) => annuaire?.eleves.get(d.beneficiaire_id)?.nom_complet ?? ''
  const villes = [...new Set(all.map((d) => d.localisation_ville))].sort()
  const matieres = [...new Set(all.map((d) => d.matiere))].sort()
  const nq = norm(q.trim())
  const filtre = (d: DemandeAdmin) =>
    (!ville || d.localisation_ville === ville) && (!matiere || d.matiere === matiere) &&
    (!nq || norm([`d-${d.id}`, d.matiere, d.niveau, d.localisation_quartier, d.localisation_ville, d.commune_arrondissement ?? '', nomFamille(d), nomEleve(d), d.notes_administratives ?? ''].join(' ')).includes(nq))
  const list = all.filter((d) => dansOnglet(d, onglet) && filtre(d))
    .sort((a, b) => (tri === 'anciennes' ? 1 : -1) * a.date_soumission.localeCompare(b.date_soumission))
  const demande = list.find((d) => d.id === selected) ?? list[0]
  const count = (o: Onglet) => all.filter((d) => dansOnglet(d, o) && filtre(d)).length
  const filtresActifs = Boolean(q || ville || matiere)

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Demandes" text="Qualifiez chaque demande, fixez le tarif client, puis proposez un enseignant validé." />
      <div className="ad-seg" role="tablist">
        {ONGLETS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={onglet === k} className={onglet === k ? 'on' : ''} onClick={() => setOnglet(k)}>
            {l} <span>{demandes.data ? count(k) : '…'}</span>
          </button>
        ))}
      </div>
      <div className="ad-tools">
        <input className="ks-input" type="search" placeholder="N° D-…, famille, élève, matière, quartier, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une demande" />
        <select className="ks-input" value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label="Matière">
          <option value="">Toutes les matières</option>
          {matieres.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="ks-input" value={ville} onChange={(e) => setVille(e.target.value)} aria-label="Ville">
          <option value="">Toutes les villes</option>
          {villes.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <select className="ks-input" value={tri} onChange={(e) => setTri(e.target.value as typeof tri)} aria-label="Tri">
          <option value="anciennes">Plus anciennes d’abord</option>
          <option value="recentes">Plus récentes d’abord</option>
        </select>
        {filtresActifs && <button type="button" className="ks-btn sm" onClick={() => { setQ(''); setVille(''); setMatiere('') }}>Effacer les filtres</button>}
      </div>
      <Loadable loading={demandes.loading} error={demandes.error} onRetry={demandes.reload}>
        {list.length === 0 ? (
          <div className="ks-card cp-empty">
            <Illu name="recherche" />
            <b>{filtresActifs ? 'Aucune demande ne correspond à la recherche' : 'Aucune demande dans cette catégorie'}</b>
            <p className="ks-mu ks-sm">{filtresActifs ? 'Modifiez ou effacez les filtres.' : 'Les nouvelles demandes des familles arrivent ici.'}</p>
          </div>
        ) : (
          <div className="ad-md">
            <nav className="ad-list" aria-label="Demandes">
              <p className="ks-sm ks-mu ad-list-count">{list.length} demande{list.length > 1 ? 's' : ''}</p>
              {list.map((d) => (
                <button key={d.id} type="button" className={`ad-item ${d.id === demande?.id ? 'on' : ''}`} onClick={() => setSelected(d.id)}>
                  <span className="ks-sp">
                    <b>{d.matiere} · {d.niveau}</b>
                    <Bd s={DEMANDE_STATUT[d.statut]} />
                  </span>
                  {(nomEleve(d) || nomFamille(d)) && <small className="ad-who">{nomEleve(d)}{nomEleve(d) && nomFamille(d) ? ' · ' : ''}{nomFamille(d) && `famille ${nomFamille(d)}`}</small>}
                  <small className="ad-loc"><Icon name="pin" size={13} /> {d.localisation_quartier}, {d.localisation_ville}</small>
                  <small className="ks-sp">
                    <span>D-{d.id} · {A_TRAITER.includes(d.statut) ? `en attente depuis ${attente(d.date_soumission).toLowerCase()}` : dateFr(d.date_soumission)}</span>
                    <span>{d.tarif_horaire_client ? `${fcfa(d.tarif_horaire_client)}/h` : 'Tarif à fixer'}</span>
                  </small>
                  {!d.notes_administratives && A_TRAITER.includes(d.statut) && <small className="ad-item-warn">Notes administratives à saisir</small>}
                </button>
              ))}
            </nav>
            {demande && (
              <div className="ad-detail">
                <Qualification key={`q${demande.id}`} demande={demande} onSaved={demandes.reload} />
                <Propositions key={`p${demande.id}`} demande={demande} onChange={demandes.reload} />
              </div>
            )}
          </div>
        )}
      </Loadable>
    </AppShell>
  )
}
