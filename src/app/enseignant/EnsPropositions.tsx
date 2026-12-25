import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { Bd, Field, Illu, Loadable, Modal, Msg, type Status } from '../ui'
import { useEnseignant } from './useEnseignant'
import { useDistances, useOrigines } from './useDistances'
import { kmTexte } from '../../lib/distance'
import {
  MODALITE_LABEL, PROPOSITION_STATUT, fcfa, heuresRestantes, listMesPropositions, repondreProposition, type Proposition,
} from '../../lib/backend'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import '../history.css'
import './ens.css'
import './ens-carte.css'
import type { PointCarte } from './EnsCarte'

const EnsCarte = lazy(() => import('./EnsCarte'))
import { TYPES_CARTE_ENSEIGNANT, useDirect } from '../../lib/direct'

const status = (p: Proposition): Status => {
  if (p.statut === 'en_attente') {
    const h = heuresRestantes(p.date_expiration)
    return { label: h != null ? `Expire dans ${h} h` : 'En attente', tone: 'wn' }
  }
  if (p.statut === 'option_posee') return { label: 'Acceptée · confirmation en cours', tone: 'wn' }
  return PROPOSITION_STATUT[p.statut]
}

// Une seule liste filtrable : à répondre, accord donné, missions actives, closes
type Filtre = 'toutes' | 'attente' | 'accord' | 'active' | 'close'
const FILTRES: [Filtre, string, string?][] = [
  ['toutes', 'Toutes'], ['attente', 'À répondre', 'wn'], ['accord', 'Accord donné', 'wn'], ['active', 'Missions actives', 'ok'], ['close', 'Refusées ou expirées'],
]
const dansFiltre = (p: Proposition, f: Filtre) => f === 'toutes'
  || (f === 'attente' && p.statut === 'en_attente')
  || (f === 'accord' && p.statut === 'option_posee')
  || (f === 'active' && p.statut === 'acceptee')
  || (f === 'close' && ['refusee', 'expiree', 'annulee_admin'].includes(p.statut))
const ORDRE: Record<string, number> = { en_attente: 0, option_posee: 1, acceptee: 2 }
const sansAccent = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Motifs de refus d'une affectation : le motif est obligatoire et transmis à l'équipe
const MOTIFS_REFUS = [
  ['deja_pris', 'Cours déjà pris', 'J’ai déjà accepté un autre cours sur ce créneau.'],
  ['indisponible', 'Indisponibilité', 'Je ne suis pas disponible aux horaires demandés.'],
  ['autre', 'Autre motif', ''],
] as const
type MotifRefus = (typeof MOTIFS_REFUS)[number][0]

// 3C — Propositions reçues (données anonymisées jusqu'à l'affectation)
export default function EnsPropositions() {
  const ens = useEnseignant()
  const props = useApi(listMesPropositions)
  // Liste et carte synchronisées avec la base (nouvelle proposition, accord confirmé ou refusé, expiration)
  const maj = useDirect(props.refresh, { types: TYPES_CARTE_ENSEIGNANT })
  const [busy, setBusy] = useState<number | null>(null)
  const [refus, setRefus] = useState<Proposition | null>(null)
  const [motif, setMotif] = useState('')
  const [typeMotif, setTypeMotif] = useState<MotifRefus | ''>('')
  const [err, setErr] = useState('')
  const ouvrirRefus = (p: Proposition) => { setRefus(p); setMotif(''); setTypeMotif(''); setErr('') }

  const certifie = ens.data?.statut_validation === 'valide'

  const accept = async (p: Proposition) => {
    setBusy(p.id)
    try { await repondreProposition(p.id, 'accepter'); await props.reload() } catch (x) { window.alert(errorMessage(x)) } finally { setBusy(null) }
  }
  const refuse = async () => {
    if (!refus) return
    if (!typeMotif) { setErr('Choisissez le motif du refus.'); return }
    if (typeMotif === 'autre' && motif.trim().length < 5) { setErr('Précisez le motif (5 caractères minimum).'); return }
    const libelle = MOTIFS_REFUS.find(([k]) => k === typeMotif)![1]
    const texte = typeMotif === 'autre' ? `Autre motif : ${motif.trim()}` : `${libelle}${motif.trim() ? ` — ${motif.trim()}` : ''}`
    setBusy(refus.id)
    setErr('')
    try { await repondreProposition(refus.id, 'refuser', texte); setRefus(null); await props.reload() } catch (x) { setErr(errorMessage(x)) } finally { setBusy(null) }
  }

  const [filtre, setFiltre] = useState<Filtre>('toutes')
  const [q, setQ] = useState('')
  const [matiere, setMatiere] = useState('')
  const [tri, setTri] = useState<'statut' | 'recentes' | 'anciennes'>('statut')

  const list = props.data ?? []
  const actives = list.filter((p) => ['en_attente', 'option_posee', 'acceptee'].includes(p.statut))
  const matieres = [...new Set(list.map((p) => p.demande.matiere))].sort((a, b) => a.localeCompare(b, 'fr'))
  const nq = sansAccent(q.trim())
  const base = list.filter((p) => (!matiere || p.demande.matiere === matiere)
    && (!nq || sansAccent([p.demande.matiere, p.demande.classe_niveau, p.demande.prenom_eleve, p.demande.localisation_quartier, p.demande.localisation_ville].join(' ')).includes(nq)))
  const visibles = base.filter((p) => dansFiltre(p, filtre)).sort((a, b) => tri === 'statut'
    ? (ORDRE[a.statut] ?? 3) - (ORDRE[b.statut] ?? 3) || b.date_envoi.localeCompare(a.date_envoi)
    : (tri === 'recentes' ? -1 : 1) * a.date_envoi.localeCompare(b.date_envoi))
  const filtresActifs = Boolean(q || matiere || filtre !== 'toutes')
  const nbAttente = list.filter((p) => p.statut === 'en_attente').length
  // Carte des propositions en cours (en attente de réponse ou accord donné), hors cours en ligne
  const points = useMemo<PointCarte[]>(() => (props.data ?? [])
    .filter((p) => (p.statut === 'en_attente' || p.statut === 'option_posee') && p.demande.modalite !== 'en_ligne')
    .map((p) => ({
      cle: `p${p.id}`, type: 'proposition', lien: '/enseignant/propositions',
      etiquette: p.statut === 'option_posee' ? 'Accord donné · confirmation en cours' : 'Réponse attendue',
      titre: `${p.demande.matiere} · ${p.demande.prenom_eleve}`,
      detail: `${p.demande.classe_niveau} · ${fcfa(p.tarif_horaire_propose)}/h`,
      lieu: { ville: p.demande.localisation_ville, quartier: p.demande.localisation_quartier },
    })), [props.data])
  // Distance entre chaque proposition et la zone d'intervention la plus proche
  const origines = useOrigines(ens.data?.id)
  const distances = useDistances(points, origines)
  const enLigne = actives.filter((p) => p.statut !== 'acceptee' && p.demande.modalite === 'en_ligne').length

  return (
    <AppShell>
      <PageHero eyebrow="Espace enseignant" title="Propositions reçues"
        text={nbAttente > 0
          ? `${nbAttente} proposition${nbAttente > 1 ? 's' : ''} attend${nbAttente > 1 ? 'ent' : ''} votre réponse. Elles sont valables 48 h.`
          : 'Les missions que notre équipe vous propose, selon vos matières et vos zones.'} />

      {ens.data && !certifie && (
        <div className="cp-block-banner">
          <div>
            <b>Profil pas encore certifié</b>
            <p>Vous pourrez accepter une mission dès que votre dossier sera validé.</p>
          </div>
          <Link to="/enseignant/dossier" className="ks-btn">Voir mon dossier</Link>
        </div>
      )}

      <Loadable loading={props.loading} error={props.error} onRetry={props.reload}>
        {list.length === 0 && (
          <div className="ks-card cp-empty">
            <Illu name="recherche" />
             <b>Aucune proposition pour le moment</b>
            <p className="ks-mu ks-sm">Complétez vos zones et vos matières pour recevoir des missions proches de chez vous.</p>
          </div>
        )}

        {points.length > 0 && (
          <section className="ks-card ep-carte" aria-labelledby="ep-carte-t">
            <div className="ks-sp">
              <h2 id="ep-carte-t" className="eh-h">Où se trouvent ces propositions</h2>
              <span className="ks-sm ks-mu ep-carte-meta">
                {points.length} sur la carte{enLigne > 0 ? ` · ${enLigne} en ligne` : ''}
                <span className="ec-direct" title={maj ? `Mis à jour à ${maj.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Synchronisée avec vos propositions'}><i aria-hidden="true" /> En direct</span>
              </span>
            </div>
            <Suspense fallback={<div className="ec-map" aria-busy="true" />}>
              <EnsCarte points={points} origines={origines} label="Carte des propositions de mission" />
            </Suspense>
          </section>
        )}

        {list.length > 0 && (
          <div className="sh-bar ep-bar">
            <div className="sh-filters" role="tablist" aria-label="Filtrer les propositions">
              {FILTRES.map(([f, l, tone]) => {
                const n = base.filter((p) => dansFiltre(p, f)).length
                return (
                  <button key={f} type="button" role="tab" aria-selected={filtre === f}
                    className={`sh-filter ${filtre === f ? 'on' : ''} ${n === 0 ? 'empty' : ''}`} onClick={() => setFiltre(f)}>
                    {tone && <i className={`sh-dot ${tone}`} aria-hidden="true" />}
                    <span>{l}</span>
                    <em>{n}</em>
                  </button>
                )
              })}
            </div>
            <div className="sh-tools">
              <label className="sh-search">
                <Icon name="search" size={16} />
                <input type="search" placeholder="Matière, classe, élève, quartier…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une proposition" />
              </label>
              {matieres.length > 1 && (
                <select className="ks-input sh-select" value={matiere} onChange={(e) => setMatiere(e.target.value)} aria-label="Matière">
                  <option value="">Toutes les matières</option>
                  {matieres.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              )}
              <select className="ks-input sh-select" value={tri} onChange={(e) => setTri(e.target.value as typeof tri)} aria-label="Trier">
                <option value="statut">À traiter d’abord</option>
                <option value="recentes">Plus récentes d’abord</option>
                <option value="anciennes">Plus anciennes d’abord</option>
              </select>
              {filtresActifs && <button type="button" className="sh-reset" onClick={() => { setQ(''); setMatiere(''); setFiltre('toutes') }}>Effacer les filtres</button>}
            </div>
          </div>
        )}

        {list.length > 0 && visibles.length === 0 && (
          <div className="ks-card cp-empty">
            <b>Aucune proposition ne correspond</b>
            <p className="ks-mu ks-sm">Modifiez la recherche ou choisissez un autre filtre.</p>
          </div>
        )}

        <div className="ks-cards ep-list">
          {visibles.map((p) => ['refusee', 'expiree', 'annulee_admin'].includes(p.statut) ? (
            <article key={p.id} className="ks-card ep-card ep-close">
              <div className="ks-sp">
                <div>
                  <h2 className="ep-title">{p.demande.matiere}</h2>
                  <span className="ks-mu ks-sm">{p.demande.classe_niveau} · {p.demande.modalite === 'en_ligne' ? 'En ligne' : p.demande.localisation_ville}</span>
                </div>
                <Bd s={status(p)} />
              </div>
              <span className="ks-sm ks-mu">{fcfa(p.tarif_horaire_propose)}/h · reçue le {new Date(p.date_envoi).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>
            </article>
          ) : (
            <article key={p.id} className={`ks-card ep-card ${p.statut === 'en_attente' ? 'new' : ''}`}>
              <div className="ks-sp">
                <div>
                  <h2 className="ep-title">{p.demande.matiere}</h2>
                  <span className="ks-mu ks-sm">{p.demande.classe_niveau}{p.demande.serie ? ` · Série ${p.demande.serie}` : ''}</span>
                </div>
                <Bd s={status(p)} />
              </div>

              <div className="ep-price">
                <b>{fcfa(p.tarif_horaire_propose)}</b><span>/ heure</span>
              </div>

              <dl className="ep-facts">
                <div><dt>Élève</dt><dd>{p.demande.prenom_eleve}</dd></div>
                <div><dt>Lieu</dt><dd>{p.demande.modalite === 'en_ligne' ? 'En ligne' : `${p.demande.localisation_quartier}, ${p.demande.localisation_ville}`}</dd></div>
                {distances.has(`p${p.id}`) && <div><dt>Distance</dt><dd>≈ {kmTexte(distances.get(`p${p.id}`)!.km)} <small className="ks-mu">de {distances.get(`p${p.id}`)!.zone}</small></dd></div>}
                <div><dt>Format</dt><dd>{MODALITE_LABEL[p.demande.modalite]}</dd></div>
                <div><dt>Volume</dt><dd>{p.demande.heures_semaine_souhaitees} h / semaine{p.demande.rythme ? ` · ${p.demande.rythme}` : ''}</dd></div>
                {p.demande.disponibilites && <div className="full"><dt>Disponibilités</dt><dd>{p.demande.disponibilites}</dd></div>}
                {p.demande.objectifs && <div className="full"><dt>Objectifs</dt><dd>{p.demande.objectifs}</dd></div>}
              </dl>

              {p.message_admin && <div className="cm-report"><b>Message du conseiller</b><p>{p.message_admin}</p></div>}

              {p.statut === 'acceptee' ? (
                <div className="ep-note ok"><b>Mission active.</b> Retrouvez les séances dans <Link to="/enseignant/seance">Séance</Link>.</div>
              ) : (
                <div className="ep-note lock"><Icon name="lock" size={15} /> Nom de famille, téléphone et point de repère restent masqués jusqu’à la confirmation de l’affectation.</div>
              )}
              {p.statut === 'option_posee' && (
                <div className="ep-pending">
                  <p className="ks-sm ks-mu">Votre accord est enregistré : l’équipe confirme l’affectation avec la famille.</p>
                  <button type="button" className="ks-btn er sm" disabled={busy === p.id} onClick={() => ouvrirRefus(p)}>Refuser l’affectation</button>
                </div>
              )}
              {p.statut === 'en_attente' && (
                <div className="ks-row">
                  <button type="button" className="ks-btn ok ep-btn" disabled={!certifie || busy === p.id} onClick={() => accept(p)}>
                    <Icon name="check" size={16} /> Accepter la mission
                  </button>
                  <button type="button" className="ks-btn er" disabled={busy === p.id} onClick={() => ouvrirRefus(p)}>Refuser</button>
                </div>
              )}
            </article>
          ))}
        </div>

      </Loadable>

      {refus && (
        <Modal title={refus.statut === 'option_posee' ? 'Refuser l’affectation' : 'Refuser la proposition'} onClose={() => setRefus(null)}>
          <p className="ks-sm ks-mu" style={{ marginTop: 0 }}>
            {refus.demande.matiere} · {refus.demande.classe_niveau} · {refus.demande.localisation_quartier}. Votre conseiller est prévenu et propose la mission à un autre enseignant.
          </p>
          <div className="ks-f">Motif du refus <span className="ks-req" aria-hidden="true">*</span></div>
          <div className="ep-motifs" role="radiogroup" aria-label="Motif du refus">
            {MOTIFS_REFUS.map(([k, l, aide]) => (
              <label key={k} className={`ep-motif ${typeMotif === k ? 'on' : ''}`}>
                <input type="radio" name="motif-refus" value={k} checked={typeMotif === k} onChange={() => { setTypeMotif(k); setErr('') }} />
                <span><b>{l}</b>{aide && <small>{aide}</small>}</span>
              </label>
            ))}
          </div>
          {typeMotif && (
            <Field required={typeMotif === 'autre'} label={typeMotif === 'autre' ? 'Précisez le motif' : 'Précision (facultatif)'}>
              <textarea rows={2} value={motif} onChange={(e) => setMotif(e.target.value)} autoFocus={typeMotif === 'autre'}
                placeholder={typeMotif === 'autre' ? 'Ex. trop éloigné de mon domicile' : 'Ex. disponible à partir de janvier'} />
            </Field>
          )}
          <Msg error={err} />
          <div className="ks-row">
            <button type="button" className="ks-btn" onClick={() => setRefus(null)}>Annuler</button>
            <button type="button" className="ks-btn er" disabled={busy === refus.id} onClick={refuse}>{busy === refus.id ? 'Envoi…' : 'Confirmer le refus'}</button>
          </div>
        </Modal>
      )}
    </AppShell>
  )
}
