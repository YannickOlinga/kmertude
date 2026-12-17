// Cockpit › Accords des enseignants : confirmer l'affectation ou la refuser avec un motif.
import { useState, type FormEvent } from 'react'
import { Field, Modal, Msg } from '../ui'
import { ApiError } from '../../lib/api'
import { confirmerAffectation, fcfa, refuserAffectation, type DemandeCours, type PropositionAdmin } from '../../lib/backend'
import { errorMessage } from '../../lib/useApi'

export type Decision = 'confirmer' | 'refuser'

const MOTIFS = [
  ['profil', 'Profil inadapté à la demande'],
  ['famille', 'La famille a changé d’avis ou n’est plus joignable'],
  ['dispo', 'Disponibilités ou zone incompatibles'],
  ['autre', 'Autre motif'],
] as const
type Motif = (typeof MOTIFS)[number][0]

export default function AccordDecision({ p, d, prof, decision, onClose, onDone }: {
  p: PropositionAdmin
  d: DemandeCours | null
  prof: string
  decision: Decision
  onClose: () => void
  onDone: (decision: Decision) => void
}) {
  const [notes, setNotes] = useState('')
  const [motif, setMotif] = useState<Motif | ''>('')
  const [precision, setPrecision] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const refus = decision === 'refuser'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let texte = ''
    if (refus) {
      if (!motif) { setErr('Choisissez le motif du refus.'); return }
      if (motif === 'autre' && precision.trim().length < 5) { setErr('Précisez le motif (5 caractères minimum).'); return }
      const libelle = MOTIFS.find(([k]) => k === motif)![1]
      texte = motif === 'autre' ? precision.trim() : `${libelle}${precision.trim() ? ` — ${precision.trim()}` : ''}`
    }
    setBusy(true)
    setErr('')
    try {
      if (refus) await refuserAffectation(p.id, texte)
      else await confirmerAffectation(p.id, notes.trim() || undefined)
      onDone(decision)
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 404 && refus
        ? 'Le refus d’un accord sera disponible après la prochaine mise à jour du serveur.'
        : errorMessage(x))
      setBusy(false)
    }
  }

  return (
    <Modal title={refus ? 'Refuser l’accord' : 'Confirmer l’affectation'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="ad-decision">
        <dl className="ad-decision-recap">
          <div><dt>Enseignant</dt><dd>{prof}</dd></div>
          <div><dt>Demande</dt><dd>D-{p.demande_cours_id}{d ? ` · ${d.matiere} · ${d.niveau} · ${d.localisation_quartier}` : ''}</dd></div>
          <div><dt>Tarif enseignant</dt><dd>{fcfa(p.tarif_horaire_propose)}/h{d?.tarif_horaire_client ? ` (client ${fcfa(d.tarif_horaire_client)}/h)` : ''}</dd></div>
        </dl>

        {refus ? (
          <>
            <p className="ks-sm ks-mu">L’enseignant est prévenu avec le motif. Aucune mission n’est créée et la demande revient en traitement pour proposer quelqu’un d’autre.</p>
            <div className="ad-dmotifs" role="radiogroup" aria-label="Motif du refus">
              {MOTIFS.map(([k, l]) => (
                <label key={k} className={`ad-dmotif ${motif === k ? 'on' : ''}`}>
                  <input type="radio" name="motif-accord" checked={motif === k} onChange={() => { setMotif(k); setErr('') }} />
                  <span>{l}</span>
                </label>
              ))}
            </div>
            {motif && (
              <Field required={motif === 'autre'} label={motif === 'autre' ? 'Précisez le motif' : 'Précision (facultatif)'}>
                <textarea rows={2} value={precision} onChange={(e) => { setPrecision(e.target.value); setErr('') }} autoFocus={motif === 'autre'} />
              </Field>
            )}
          </>
        ) : (
          <>
            <p className="ks-sm ks-mu">La mission est créée, la conversation ouverte et les coordonnées dévoilées à l’enseignant et à la famille. Les autres propositions sur cette demande sont annulées.</p>
            <Field label="Notes d’affectation (facultatif)">
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex. premier cours prévu samedi, à confirmer avec la famille" />
            </Field>
          </>
        )}

        <Msg error={err} />
        <div className="ks-row ad-decision-acts">
          <button type="button" className="ks-btn" onClick={onClose} disabled={busy}>Annuler</button>
          <button type="submit" className={`ks-btn ${refus ? 'er' : 'ok'}`} disabled={busy || (refus && !motif)}>
            {busy ? (refus ? 'Refus…' : 'Confirmation…') : refus ? 'Refuser l’accord' : 'Confirmer l’affectation'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
