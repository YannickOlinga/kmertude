import { useState } from 'react'
import { Bd, Field, Modal, Msg, Seg, SelectOther } from '../ui'
import { AdresseFields } from '../fields'
import { useReferentiels, type Adresse } from '../referentiels'
import DispoPicker from '../DispoPicker'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import {
  DEMANDE_STATUT, MODALITE_LABEL, dateFr, demandeModifiable, fcfa, updateDemande, type Beneficiaire, type DemandeCours, type Modalite,
} from '../../lib/backend'
import { errorMessage } from '../../lib/useApi'

const ETAPES: { statut: DemandeCours['statut']; label: string; texte: string }[] = [
  { statut: 'soumise', label: 'Envoyée', texte: 'Votre demande est bien reçue. Vous pouvez encore la modifier.' },
  { statut: 'en_cours_traitement', label: 'En traitement', texte: 'Un conseiller qualifie la demande et fixe le tarif.' },
  { statut: 'proposee', label: 'Enseignant proposé', texte: 'Un enseignant a reçu la proposition et doit répondre.' },
  { statut: 'affectee', label: 'Enseignant affecté', texte: 'La mission est créée : retrouvez-la dans « Mes cours ».' },
]

// Fiche détaillée d'une demande de la famille : consultation, et modification tant qu'elle n'est pas en traitement
export default function DemandeDetail({ demande, eleve, onClose, onSaved }: {
  demande: DemandeCours
  eleve?: Beneficiaire
  onClose: () => void
  onSaved: () => void
}) {
  const [edition, setEdition] = useState(false)
  const etape = ETAPES.findIndex((e) => e.statut === demande.statut)
  const lieu = [demande.localisation_quartier, demande.commune_arrondissement, demande.localisation_ville].filter(Boolean).join(', ')

  if (edition) return <EditionDemande demande={demande} onCancel={() => setEdition(false)} onClose={onClose} onSaved={() => { onSaved(); onClose() }} />

  return (
    <Modal wide title={`Demande D-${demande.id} · ${demande.matiere}`} onClose={onClose}>
      <div className="dd-head">
        {eleve && <EleveAvatar avatar={avatarDe(eleve)} prenom={eleve.prenom} graine={graineDe(eleve)} size={40} />}
        <span>
          <b>{eleve ? (eleve.user_id != null ? 'Pour moi-même' : `Pour ${eleve.prenom}`) : 'Élève'}</b>
          <small>{demande.niveau} · envoyée le {dateFr(demande.date_soumission, true)}</small>
        </span>
        <Bd s={DEMANDE_STATUT[demande.statut]} />
      </div>

      {etape >= 0 ? (
        <ol className="dd-steps">
          {ETAPES.map((e, i) => (
            <li key={e.statut} className={i < etape ? 'done' : i === etape ? 'on' : ''}>
              <b>{e.label}</b>
              {i === etape && <small>{e.texte}</small>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="ks-al">{demande.statut === 'annulee' ? 'Cette demande a été annulée.' : 'Cette demande est clôturée.'}</p>
      )}

      <dl className="dd-facts">
        <div><dt>Matière</dt><dd>{demande.matiere}</dd></div>
        <div><dt>Modalité</dt><dd>{MODALITE_LABEL[demande.modalite]}</dd></div>
        <div><dt>Volume</dt><dd>{demande.heures_semaine_souhaitees} h / semaine</dd></div>
        <div><dt>Rythme</dt><dd>{demande.rythme || 'Indifférent'}</dd></div>
        <div><dt>Tarif</dt><dd>{demande.tarif_horaire_client ? `${fcfa(demande.tarif_horaire_client)} / h` : 'Fixé par votre conseiller'}</dd></div>
        <div><dt>Lieu</dt><dd>{lieu}{demande.localisation_point_repere && <small>Repère : {demande.localisation_point_repere}</small>}</dd></div>
        <div className="full"><dt>Disponibilités</dt><dd>{demande.disponibilites || 'Non précisées'}</dd></div>
        <div className="full"><dt>Objectifs</dt><dd>{demande.objectifs || 'Non précisés'}</dd></div>
      </dl>

      <div className="dd-foot">
        {demandeModifiable(demande)
          ? <p className="ks-sm ks-mu">Modifiable jusqu’à sa prise en charge par un conseiller.</p>
          : <p className="ks-sm ks-mu">Pour changer cette demande, écrivez à votre conseiller.</p>}
        <span className="dd-acts">
          <button type="button" className="ks-btn" onClick={onClose}>Fermer</button>
          {demandeModifiable(demande) && <button type="button" className="ks-btn p" onClick={() => setEdition(true)}>Modifier la demande</button>}
        </span>
      </div>
    </Modal>
  )
}

function EditionDemande({ demande, onCancel, onClose, onSaved }: { demande: DemandeCours; onCancel: () => void; onClose: () => void; onSaved: () => void }) {
  const refs = useReferentiels()
  const [matiere, setMatiere] = useState(demande.matiere)
  const [modalite, setModalite] = useState<Modalite>(demande.modalite)
  const [heures, setHeures] = useState(demande.heures_semaine_souhaitees)
  const [adresse, setAdresse] = useState<Adresse>({
    ville: demande.localisation_ville,
    arrondissement: demande.commune_arrondissement ?? '',
    quartier: demande.localisation_quartier,
    repere: demande.localisation_point_repere ?? '',
  })
  const [rythme, setRythme] = useState(demande.rythme ?? '')
  const [dispo, setDispo] = useState(demande.disponibilites ?? '')
  const [objectifs, setObjectifs] = useState(demande.objectifs ?? '')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!matiere.trim()) { setMsg({ error: 'Choisissez la matière.' }); return }
    if (!adresse.ville.trim() || !adresse.quartier.trim()) { setMsg({ error: 'Ville et quartier sont obligatoires.' }); return }
    setBusy(true)
    setMsg({})
    try {
      await updateDemande(demande.id, {
        matiere: matiere.trim(),
        modalite,
        heures_semaine_souhaitees: heures,
        localisation_ville: adresse.ville.trim(),
        localisation_quartier: adresse.quartier.trim(),
        localisation_point_repere: adresse.repere?.trim() || null,
        rythme: rythme || null,
        disponibilites: dispo.trim() || null,
        objectifs: objectifs.trim() || null,
      })
      onSaved()
    } catch (x) {
      setMsg({ error: errorMessage(x) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal wide title={`Modifier la demande D-${demande.id}`} onClose={onClose}>
      <SelectOther required label="Matière" options={refs?.systeme_educatif.matieres_courantes ?? []} value={matiere} onChange={setMatiere} />
      <div className="ks-f">Modalité</div>
      <Seg value={modalite} onChange={setModalite} options={[['presentiel', 'À domicile'], ['en_ligne', 'En ligne'], ['hybride', 'Hybride']]} />
      <div className="ks-f">Heures par semaine</div>
      <div className="cd-stepper">
        <button type="button" onClick={() => setHeures((h) => Math.max(1, h - 1))} disabled={heures <= 1} aria-label="Une heure de moins">−</button>
        <span aria-live="polite"><b>{heures} h</b> / semaine</span>
        <button type="button" onClick={() => setHeures((h) => Math.min(40, h + 1))} disabled={heures >= 40} aria-label="Une heure de plus">+</button>
      </div>
      <AdresseFields value={adresse} onChange={setAdresse} requis={['ville', 'quartier']} />
      <SelectOther label="Rythme (facultatif)" options={refs?.systeme_educatif.rythmes_cours ?? []} value={rythme} onChange={setRythme} other={false} placeholder="Indifférent" />
      <DispoPicker value={dispo} onChange={setDispo} />
      <Field label="Objectifs (facultatif)"><textarea rows={2} value={objectifs} onChange={(e) => setObjectifs(e.target.value)} /></Field>
      <Msg {...msg} />
      <div className="dd-foot">
        <span />
        <span className="dd-acts">
          <button type="button" className="ks-btn" onClick={onCancel} disabled={busy}>Retour</button>
          <button type="button" className="ks-btn p" onClick={save} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
        </span>
      </div>
    </Modal>
  )
}
