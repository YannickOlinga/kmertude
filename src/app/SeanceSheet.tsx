import { useState } from 'react'
import { Icon } from './icons'
import { Bd, Modal, type Status } from './ui'
import { getPresentationEnseignant, type Course, type Mission } from '../lib/backend'
import { buildSheet, sheetPdf, sheetText, type SheetRole } from '../lib/seanceSheet'
import { useApi } from '../lib/useApi'

// Fiche détaillée d'une séance, téléchargeable en PDF et partageable
export default function SeanceSheet({ course, mission, role, status, onClose }: {
  course: Course
  mission?: Mission
  role: SheetRole
  status: Status
  onClose: () => void
}) {
  // La famille voit le prénom de l'enseignant (présentation publique)
  const prof = useApi(
    () => (role === 'famille' && mission ? getPresentationEnseignant(mission.enseignant_id).then((p) => p.prenom).catch(() => null) : Promise.resolve(null)),
    [role, mission?.enseignant_id],
  )
  const d = buildSheet(course, mission, role, prof.data)
  const [busy, setBusy] = useState<'pdf' | 'share' | null>(null)
  const [fallback, setFallback] = useState(false)
  const [msg, setMsg] = useState('')
  const fileName = `fiche-seance-${d.ref}.pdf`

  const download = async () => {
    setBusy('pdf')
    setMsg('')
    try {
      const blob = await sheetPdf(d)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = fileName
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    } catch {
      setMsg('Le PDF n’a pas pu être généré. Réessayez.')
    } finally {
      setBusy(null)
    }
  }

  // Partage natif (mobile : WhatsApp, mail…) avec le PDF en pièce jointe si possible, sinon le texte
  const share = async () => {
    setBusy('share')
    setMsg('')
    const text = sheetText(d)
    try {
      const file = new File([await sheetPdf(d)], fileName, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Fiche de séance ${d.ref}`, text: `Fiche de séance ${d.ref} — ${d.titre}` })
      } else if (navigator.share) {
        await navigator.share({ title: `Fiche de séance ${d.ref}`, text })
      } else {
        setFallback(true)
      }
    } catch (e) {
      // Partage annulé par l'utilisateur : rien à signaler
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFallback(true)
    } finally {
      setBusy(null)
    }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(sheetText(d)); setMsg('Fiche copiée dans le presse-papiers.') } catch { setMsg('Copie impossible sur ce navigateur.') }
  }
  const text = encodeURIComponent(sheetText(d))

  return (
    <Modal wide title={`Fiche de séance · ${d.ref}`} onClose={onClose}>
      <div className="ss">
        <div className="ss-head">
          <div>
            <h4>{d.titre}</h4>
            <p>{d.sousTitre}</p>
          </div>
          <Bd s={status} />
        </div>

        <dl className="ss-infos">
          {d.infos.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>

        {d.blocs.map((b) => (
          <section key={b.titre} className={`ss-block ${b.ton ?? ''}`}>
            <h5>{b.titre}</h5>
            <p>{b.texte}</p>
          </section>
        ))}
        {d.blocs.length === 0 && (
          <p className="ks-mu ks-sm ss-none">
            {role === 'enseignant' ? 'Le compte rendu apparaîtra ici une fois la séance déclarée.' : 'Le compte rendu de l’enseignant apparaîtra ici après la séance.'}
          </p>
        )}

        <h5 className="ss-sub">Suivi</h5>
        <ol className="ss-steps">
          {d.etapes.map((e) => (
            <li key={e.label} className={`${e.fait ? 'done' : ''} ${e.ton ?? ''}`}>
              <i aria-hidden="true" />
              <span>{e.label}</span>
              {e.date && <time>{new Date(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>}
            </li>
          ))}
        </ol>

        {msg && <p className="ks-sm ss-msg" role="status">{msg}</p>}
        {fallback && (
          <div className="ss-share" role="group" aria-label="Partager la fiche">
            <a className="ks-btn" href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className="ks-btn" href={`mailto:?subject=${encodeURIComponent(`Fiche de séance ${d.ref}`)}&body=${text}`}>E-mail</a>
            <button type="button" className="ks-btn" onClick={copy}>Copier le texte</button>
          </div>
        )}

        <div className="ss-actions">
          <button type="button" className="ks-btn" onClick={onClose}>Fermer</button>
          <button type="button" className="ks-btn" disabled={busy !== null} onClick={share}>
            <Icon name="share" size={16} /> {busy === 'share' ? 'Préparation…' : 'Partager'}
          </button>
          <button type="button" className="ks-btn p" disabled={busy !== null} onClick={download}>
            <Icon name="download" size={16} /> {busy === 'pdf' ? 'Génération…' : 'Télécharger le PDF'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
