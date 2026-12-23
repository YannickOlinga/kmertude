import { useState, type FormEvent } from 'react'
import { Icon } from '../icons'
import { Modal, Msg } from '../ui'
import { EtoilesNote, EtoilesSaisie } from '../Etoiles'
import { creerAvis, modifierAvis, type Avis, type Mission } from '../../lib/backend'
import { errorMessage } from '../../lib/useApi'

const COMMENTAIRE_MAX = 1000

// Note de la famille sur l'enseignant d'une mission : étoiles obligatoires, commentaire facultatif
export default function NoterEnseignant({ mission, prenom, avis, onSaved }: { mission: Mission; prenom: string; avis: Avis | null; onSaved: () => void }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      {avis ? (
        <button type="button" className="cm-note" onClick={() => setOuvert(true)} title="Modifier votre avis">
          <EtoilesNote note={avis.note_sur_5} size={15} />
          <span>Votre avis · <u>modifier</u></span>
        </button>
      ) : (
        <button type="button" className="ks-btn cm-noter" onClick={() => setOuvert(true)}>
          <Icon name="sparkle" size={16} /> Noter {prenom}
        </button>
      )}
      {ouvert && <Formulaire mission={mission} prenom={prenom} avis={avis} onClose={() => setOuvert(false)} onSaved={() => { setOuvert(false); onSaved() }} />}
    </>
  )
}

function Formulaire({ mission, prenom, avis, onClose, onSaved }: { mission: Mission; prenom: string; avis: Avis | null; onClose: () => void; onSaved: () => void }) {
  const [note, setNote] = useState(avis ? Math.round(avis.note_sur_5) : 0)
  const [commentaire, setCommentaire] = useState(avis?.commentaire ?? '')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  const envoyer = async (e: FormEvent) => {
    e.preventDefault()
    if (note < 1) { setMsg({ error: 'Choisissez une note de 1 à 5 étoiles.' }); return }
    setBusy(true); setMsg({})
    const texte = commentaire.trim() || null
    try {
      if (avis) await modifierAvis(avis.id, { note_globale: note * 100, commentaire: texte })
      else await creerAvis({ famille_id: mission.famille_id, enseignant_id: mission.enseignant_id, mission_id: mission.id, note_globale: note * 100, commentaire: texte })
      onSaved()
    } catch (x) {
      setMsg({ error: errorMessage(x) }); setBusy(false)
    }
  }

  return (
    <Modal title={avis ? `Modifier votre avis sur ${prenom}` : `Noter ${prenom}`} onClose={onClose}>
      <form onSubmit={envoyer} noValidate className="na">
        <p className="ks-mu ks-sm na-lead">Comment se passent les cours de {mission.matiere}{mission.beneficiaire?.prenom ? ` avec ${mission.beneficiaire.prenom}` : ''} ?</p>
        <EtoilesSaisie value={note} onChange={(n) => { setNote(n); setMsg({}) }} />
        <label className="na-champ">
          <span>Commentaire <small>(facultatif)</small></span>
          <textarea value={commentaire} maxLength={COMMENTAIRE_MAX} rows={4} onChange={(e) => setCommentaire(e.target.value)}
            placeholder="Ce qui vous plaît, ce qui pourrait être amélioré…" />
          <small className="na-compte">{commentaire.length} / {COMMENTAIRE_MAX}</small>
        </label>
        <p className="ks-mu ks-sm na-info">Votre avis est transmis à l’équipe Skillway et aide à améliorer l’accompagnement.</p>
        <Msg {...msg} />
        <button type="submit" className="ks-btn p w" disabled={busy || note < 1}>{busy ? 'Envoi…' : avis ? 'Enregistrer' : 'Envoyer mon avis'}</button>
      </form>
    </Modal>
  )
}
