import { useState } from 'react'
import { Bd, Field, Loadable, Modal, Msg } from '../ui'
import AccountEditor from './AccountEditor'
import { EleveAvatar } from '../EleveAvatar'
import { BadgeCertifie } from '../Certifie'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Icon } from '../icons'
import {
  DOCS_OBLIGATOIRES, DOCUMENT_LABEL, MISSION_STATUS, slotDocument, dateFr, deleteDocument, documentsRemplaces, downloadDocument, fcfa, getCoordonneesEnseignant, listDocumentsEnseignant, listMissionsAdmin,
  setDocumentStatut, validerEnseignant, type DocumentEnseignant, type Enseignant,
} from '../../lib/backend'
import { actualiserATraiter } from '../../lib/aTraiter'
import { errorMessage, useApi } from '../../lib/useApi'

const DOC = { valide: { label: 'Validé', tone: 'ok' }, refuse: { label: 'Refusé', tone: 'er' }, en_attente: { label: 'À vérifier', tone: 'wn' } } as const
export const ENS_STATUT = {
  en_attente: { label: 'À valider', tone: 'wn' },
  valide: { label: 'Certifié', tone: 'ok' },
  refuse: { label: 'Refusé', tone: 'er' },
  suspendu: { label: 'Suspendu', tone: 'er' },
} as const

type Decision = 'valide' | 'refuse' | 'suspendu'

// Revue d'un dossier enseignant : pièces (valider / refuser) puis décision sur le profil
// (certifier, refuser, suspendre — motif obligatoire pour refus et suspension).
// onDone(true) : décision prise, on ferme ; onDone(false) : simple mise à jour du compte, on rafraîchit la liste
export default function DossierReview({ ens, onClose, onDone }: { ens: Enseignant; onClose: () => void; onDone: (close?: boolean) => void }) {
  const docs = useApi(() => listDocumentsEnseignant(ens.id), [ens.id])
  const momo = useApi(() => getCoordonneesEnseignant(ens.id).catch(() => null), [ens.id])
  const missions = useApi(() => listMissionsAdmin({ enseignant_id: ens.id }).catch(() => []), [ens.id])
  const [tab, setTab] = useState<'dossier' | 'compte' | 'missions'>('dossier')
  const [motif, setMotif] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const remplaces = documentsRemplaces(docs.data ?? [])
  const docAction = async (d: DocumentEnseignant, statut: 'valide' | 'refuse') => {
    let m: string | undefined
    if (statut === 'refuse') {
      m = window.prompt('Motif du refus (visible par l’enseignant, 3 caractères minimum) :')?.trim()
      if (!m) return
      if (m.length < 3) { window.alert('Le motif doit contenir au moins 3 caractères.'); return }
    }
    try {
      await setDocumentStatut(d.id, statut, m)
      // Le remplaçant est validé : le document rejeté n'a plus à être conservé
      const rejete = remplaces.get(d.id)
      if (statut === 'valide' && rejete) await deleteDocument(rejete.id).catch(() => null)
      await docs.reload()
      void actualiserATraiter(true)
    } catch (x) { window.alert(errorMessage(x)) }
  }
  const open = async (d: DocumentEnseignant) => {
    try { window.open(URL.createObjectURL(await downloadDocument(d.id)), '_blank') } catch (x) { window.alert(errorMessage(x)) }
  }
  // Pièces obligatoires validées (pièce d'identité + diplôme ou justificatif d'études)
  const obligValidees = DOCS_OBLIGATOIRES.filter((sl) => slotDocument(sl, docs.data ?? [])?.statut === 'valide').length
  const manquantes = DOCS_OBLIGATOIRES.filter((sl) => slotDocument(sl, docs.data ?? [])?.statut !== 'valide').map((sl) => sl.label)

  const decide = async (statut: Decision) => {
    if (statut === 'valide' && manquantes.length > 0
      && !window.confirm(`Pièces obligatoires non validées : ${manquantes.join(', ')}.\nCertifier ce profil quand même ?`)) return
    if (statut !== 'valide' && motif.trim().length < 3) { setErr('Indiquez le motif (visible par l’enseignant).'); return }
    setBusy(true)
    setErr('')
    try { await validerEnseignant(ens.id, statut, motif.trim()); onDone(true) } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }

  const s = ens.statut_validation
  const m = momo.data
  return (
    <Modal wide title={ens.user.full_name} onClose={onClose}>
      <div className="ad-detail-sum">
        <EleveAvatar avatar={avatarCompte(ens.user)} graine={graineCompte(ens.user)} texte={initialesDe(ens.user.full_name)} size={36} />
        {s === 'valide' ? <BadgeCertifie label size={16} className="ad-cert" /> : <Bd s={ENS_STATUT[s]} />}
        {!ens.user.is_active && <Bd s={{ label: 'Compte désactivé', tone: 'er' }} />}
        <span>★ {ens.note_sur_5.toFixed(1)} ({ens.nombre_avis} avis)</span>
      </div>
      <div className="ad-seg" role="tablist">
        {([['dossier', 'Dossier & validation'], ['compte', 'Compte'], ['missions', 'Missions']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {l}{k === 'missions' && missions.data && <span>{missions.data.length}</span>}
          </button>
        ))}
      </div>
      {tab === 'compte' && <AccountEditor user={ens.user} onSaved={() => onDone(false)} />}
      {tab === 'missions' && (
        <Loadable loading={missions.loading} error={missions.error} empty={!missions.data?.length} emptyText="Aucune mission pour cet enseignant.">
          <div className="ad-mini">
            {missions.data?.map((m) => (
              <div key={m.id}>
                <span><b>{m.matiere} · {m.beneficiaire?.prenom ?? m.titre}</b><small>Depuis le {dateFr(m.date_debut)} · {m.nombre_heures_realisees} h · {m.tarif_horaire_enseignant ? fcfa(m.tarif_horaire_enseignant) : '—'}/h</small></span>
                <Bd s={MISSION_STATUS[m.status]} />
              </div>
            ))}
          </div>
        </Loadable>
      )}
      {tab === 'dossier' && <>
      {ens.motif_statut_validation && <p className="ks-sm ks-mu"><b>Dernier motif :</b> {ens.motif_statut_validation}</p>}
      <dl className="ad-facts">
        <div><dt>Email</dt><dd>{ens.user.email}</dd></div>
        <div><dt>Téléphone</dt><dd>{ens.user.phone ?? '—'}</dd></div>
        <div><dt>Spécialités</dt><dd>{ens.specialites ?? '—'}</dd></div>
        <div><dt>Niveau d’études</dt><dd>{ens.niveau_etudes ?? '—'}</dd></div>
        <div><dt>Tarif souhaité</dt><dd>{fcfa(ens.tarif_horaire)}/h</dd></div>
        <div>
          <dt>Mobile Money</dt>
          <dd>{m ? <>{m.operateur === 'mtn_momo' ? 'MTN' : 'Orange'} · {m.numero_mobile_money}</> : 'Non renseigné'}</dd>
        </div>
      </dl>
      <h3 className="ad-sub">Pièces justificatives</h3>
      {docs.data && (
        <div className={`ks-al ${manquantes.length ? 'wn' : 'ok'} ad-oblig`}>
          <b>{obligValidees}/{DOCS_OBLIGATOIRES.length} pièces obligatoires validées</b>
          {manquantes.length > 0 && <span> · À vérifier : {manquantes.join(', ')}</span>}
        </div>
      )}
      <Loadable loading={docs.loading} error={docs.error} empty={!docs.data?.length} emptyText="Aucun document téléversé.">
        <div className="ad-docs">
          {docs.data?.map((d) => (
            <div key={d.id} className="ad-doc">
              <span className="ad-doc-ico" aria-hidden="true"><Icon name={d.type_document === 'cni' ? 'idcard' : d.type_document === 'diplome' || d.type_document === 'justificatif_etudes' ? 'cap' : d.type_document === 'casier_judiciaire' ? 'shield' : 'file'} size={18} /></span>
              <span className="ad-doc-txt">
                <b>{DOCUMENT_LABEL[d.type_document]}{DOCS_OBLIGATOIRES.some((sl) => sl.types.includes(d.type_document)) && <em className="ad-req">Obligatoire</em>}</b><Bd s={DOC[d.statut]} />
                {remplaces.has(d.id) && <small className="ad-doc-remp"><Icon name="refresh" size={12} /> {`Remplace un document rejeté${remplaces.get(d.id)!.motif_rejet ? ` (motif : ${remplaces.get(d.id)!.motif_rejet})` : ''}`}</small>}
                {d.statut === 'refuse' && d.motif_rejet && <small className="ks-mu">Motif : {d.motif_rejet}</small>}
              </span>
              <span className="ad-doc-act">
                <button type="button" className="ks-btn sm" onClick={() => open(d)}>Ouvrir</button>
                {d.statut !== 'valide' && <button type="button" className="ks-btn sm ok" onClick={() => docAction(d, 'valide')}>Valider</button>}
                {d.statut !== 'refuse' && <button type="button" className="ks-btn sm er" onClick={() => docAction(d, 'refuse')}>Refuser</button>}
              </span>
            </div>
          ))}
        </div>
      </Loadable>
      <Field label="Motif (obligatoire pour refuser ou suspendre)"><input value={motif} onChange={(e) => setMotif(e.target.value)} /></Field>
      <Msg error={err} />
      <div className="ks-row">
        {s === 'valide' ? (
          <button type="button" className="ks-btn er" disabled={busy} onClick={() => decide('suspendu')}>Suspendre le profil</button>
        ) : (
          <>
            {s !== 'refuse' && <button type="button" className="ks-btn er" disabled={busy} onClick={() => decide('refuse')}>Refuser le profil</button>}
            <button type="button" className="ks-btn ok" disabled={busy} onClick={() => decide('valide')}>
              {s === 'suspendu' || s === 'refuse' ? 'Réactiver et certifier' : 'Certifier le profil'}
            </button>
          </>
        )}
      </div>
      </>}
    </Modal>
  )
}
