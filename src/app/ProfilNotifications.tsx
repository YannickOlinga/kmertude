// Profil › Notifications : choix de l'e-mail et du SMS par catégorie, et envoi de test.
// Les notifications dans l'espace restent toujours actives. Tant que le serveur
// n'expose pas ces routes (404), la section l'indique au lieu d'échouer.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './icons'
import { Msg } from './ui'
import { ApiError } from '../lib/api'
import { modifierPreferencesNotif, preferencesNotif, testerNotif, type CanalNotif, type PreferencesNotif } from '../lib/backend'
import { errorMessage } from '../lib/useApi'
import './profil-notifications.css'

const absente = (x: unknown) => x instanceof ApiError && (x.status === 404 || x.status === 405)

function Interrupteur({ actif, onChange, label, disabled }: { actif: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={actif} aria-label={label} disabled={disabled}
      className={`pn-switch ${actif ? 'on' : ''}`} onClick={() => onChange(!actif)}>
      <i />
    </button>
  )
}

export default function ProfilNotifications({ telephone }: { telephone?: string | null }) {
  const [p, setP] = useState<PreferencesNotif | null>(null)
  const [indispo, setIndispo] = useState(false)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [test, setTest] = useState<CanalNotif | null>(null)

  // Rechargé quand le numéro du profil change (le SMS en dépend)
  useEffect(() => {
    let actif = true
    preferencesNotif()
      .then((r) => { if (actif) setP(r) })
      .catch((x) => { if (actif) { if (absente(x)) setIndispo(true); else setMsg({ error: errorMessage(x) }) } })
    return () => { actif = false }
  }, [telephone])

  const basculer = async (cle: string, canal: CanalNotif, valeur: boolean) => {
    if (!p) return
    const avant = p
    setP({ ...p, categories: p.categories.map((c) => (c.cle === cle ? { ...c, [canal]: valeur } : c)) })
    setMsg({})
    try { setP(await modifierPreferencesNotif({ [cle]: { [canal]: valeur } })) } catch (x) { setP(avant); setMsg({ error: errorMessage(x) }) }
  }

  const essayer = async (canal: CanalNotif) => {
    setTest(canal)
    setMsg({})
    try {
      await testerNotif(canal)
      setMsg({ ok: canal === 'email' ? `E-mail de test envoyé à ${p?.email ?? 'votre adresse'}.` : `SMS de test envoyé au ${p?.telephone ?? 'numéro du profil'}.` })
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setTest(null) }
  }

  return (
    <section className="ps pn" aria-labelledby="pn-titre">
      <h2 id="pn-titre" className="ps-titre">Notifications</h2>
      <p className="ks-mu ks-sm">Les alertes s’affichent toujours dans votre espace. Choisissez celles que vous recevez aussi par e-mail ou par SMS.</p>
      <div className="ks-card">
        {indispo ? <p className="ps-note"><Icon name="clock" size={14} /> Cette fonction sera disponible après la prochaine mise à jour de la plateforme.</p>
          : !p ? (msg.error ? <Msg {...msg} /> : <p className="ks-mu">Chargement…</p>)
          : <>
            <div className="pn-canaux">
              <div className="pn-canal">
                <Icon name="mail" size={16} />
                <span><b>E-mail</b><small>{p.email}</small></span>
                {p.email_disponible && <button type="button" className="ks-btn sm" onClick={() => void essayer('email')} disabled={test !== null}>{test === 'email' ? 'Envoi…' : 'Tester'}</button>}
              </div>
              <div className="pn-canal">
                <Icon name="phone" size={16} />
                <span><b>SMS</b><small>{p.telephone_valide ? p.telephone : 'Aucun numéro mobile'}</small></span>
                {p.telephone_valide && p.sms_disponible && <button type="button" className="ks-btn sm" onClick={() => void essayer('sms')} disabled={test !== null}>{test === 'sms' ? 'Envoi…' : 'Tester'}</button>}
              </div>
            </div>
            {!p.telephone_valide && <p className="ps-note"><Icon name="phone" size={14} /> Ajoutez un numéro mobile (6XX XX XX XX) dans vos informations personnelles pour recevoir les SMS.</p>}
            {p.telephone_valide && !p.sms_disponible && <p className="ps-note"><Icon name="clock" size={14} /> L’envoi de SMS sera activé prochainement : vos choix sont déjà enregistrés.</p>}
            {!p.email_disponible && <p className="ps-note"><Icon name="clock" size={14} /> L’envoi d’e-mails sera activé prochainement : vos choix sont déjà enregistrés.</p>}

            <table className="pn-table">
              <thead><tr><th scope="col">Catégorie</th><th scope="col">E-mail</th><th scope="col">SMS</th></tr></thead>
              <tbody>
                {p.categories.map((c) => (
                  <tr key={c.cle}>
                    <th scope="row"><b>{c.libelle}</b><small>{c.description}</small></th>
                    <td><Interrupteur actif={c.email} label={`${c.libelle} par e-mail`} onChange={(v) => void basculer(c.cle, 'email', v)} /></td>
                    <td><Interrupteur actif={c.sms && p.telephone_valide} disabled={!p.telephone_valide} label={`${c.libelle} par SMS`} onChange={(v) => void basculer(c.cle, 'sms', v)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Msg {...msg} />
            <p className="ks-mu ks-sm pn-pied">Pour les messages, vous n’êtes prévenu que si vous n’êtes pas connecté, au plus une fois par quart d’heure et par discussion. Une question ? <Link to="/messages">Écrivez-nous</Link>.</p>
          </>}
      </div>
    </section>
  )
}
