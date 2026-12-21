// Profil › Sécurité : changement de mot de passe et double authentification par e-mail.
// Tant que le serveur n'expose pas ces routes (404), la section l'indique au lieu d'échouer.
import { useEffect, useState, type FormEvent } from 'react'
import { Field, Illu, Msg } from './ui'
import { Icon } from './icons'
import { ApiError } from '../lib/api'
import { activer2FA, changerMotDePasse, demarrer2FA, desactiver2FA, statut2FA, type Statut2FA } from '../lib/backend'
import { FORCE, force, normaliserMotDePasse } from '../lib/motDePasse'
import { refreshMe } from '../lib/session'
import { errorMessage } from '../lib/useApi'
import './profil-securite.css'

const BIENTOT = 'Cette fonction sera disponible après la prochaine mise à jour de la plateforme.'
const absente = (x: unknown) => x instanceof ApiError && (x.status === 404 || x.status === 405)
const message = (x: unknown) => (absente(x) ? BIENTOT : errorMessage(x))

function ChampSecret({ label, value, onChange, auto, autoFocus }: { label: string; value: string; onChange: (v: string) => void; auto: string; autoFocus?: boolean }) {
  const [voir, setVoir] = useState(false)
  return (
    <Field label={label}>
      <span className="ps-secret">
        <input type={voir ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus={autoFocus} />
        <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={voir}>
          <Icon name={voir ? 'eyeOff' : 'eye'} size={16} />
        </button>
      </span>
    </Field>
  )
}

function MotDePasse() {
  const vide = { actuel: '', nouveau: '', confirmation: '' }
  const [f, setF] = useState(vide)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof vide) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setMsg({}) }
  const fz = force(f.nouveau)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!f.actuel) return setMsg({ error: 'Saisissez votre mot de passe actuel.' })
    if (normaliserMotDePasse(f.nouveau).length < 8) return setMsg({ error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' })
    if (f.nouveau.length > 64) return setMsg({ error: '64 caractères maximum.' })
    if (normaliserMotDePasse(f.nouveau) === normaliserMotDePasse(f.actuel)) return setMsg({ error: 'Le nouveau mot de passe doit être différent de l’actuel.' })
    if (normaliserMotDePasse(f.nouveau) !== normaliserMotDePasse(f.confirmation)) return setMsg({ error: 'Les deux nouveaux mots de passe ne correspondent pas.' })
    setBusy(true)
    setMsg({})
    try {
      await changerMotDePasse(f.actuel, f.nouveau)
      setF(vide)
      setMsg({ ok: 'Mot de passe modifié. Utilisez-le à votre prochaine connexion.' })
    } catch (x) { setMsg({ error: message(x) }) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="ks-card" noValidate>
      <h3>Mot de passe</h3>
      <ChampSecret label="Mot de passe actuel" value={f.actuel} onChange={set('actuel')} auto="current-password" />
      <div className="ks-g2">
        <div>
          <ChampSecret label="Nouveau mot de passe" value={f.nouveau} onChange={set('nouveau')} auto="new-password" />
          {f.nouveau && (
            <div className={`ps-force s${fz}`} aria-live="polite">
              <span>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= fz ? 'on' : ''} />)}</span>
              <small>{FORCE[fz]}</small>
            </div>
          )}
        </div>
        <ChampSecret label="Confirmer le nouveau mot de passe" value={f.confirmation} onChange={set('confirmation')} auto="new-password" />
      </div>
      <p className="ks-mu ks-sm">8 caractères minimum, sans espace. Les majuscules ne comptent pas : mélangez lettres, chiffres et symboles.</p>
      <Msg {...msg} />
      <button type="submit" className="ks-btn p" disabled={busy || !f.actuel || !f.nouveau}>{busy ? 'Modification…' : 'Modifier le mot de passe'}</button>
    </form>
  )
}

type Etape = 'repos' | 'mdp' | 'code' | 'desactiver'

function DoubleAuthentification() {
  const [statut, setStatut] = useState<Statut2FA | null>(null)
  const [indispo, setIndispo] = useState('')
  const [etape, setEtape] = useState<Etape>('repos')
  const [mdp, setMdp] = useState('')
  const [code, setCode] = useState('')
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let actif = true
    statut2FA()
      .then((s) => { if (actif) setStatut(s) })
      .catch((x) => { if (actif) setIndispo(message(x)) })
    return () => { actif = false }
  }, [])

  const annuler = () => { setEtape('repos'); setMdp(''); setCode(''); setMsg({}) }
  const action = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMsg({})
    try { await fn() } catch (x) { setMsg({ error: message(x) }) } finally { setBusy(false) }
  }

  const envoyer = (e?: FormEvent) => {
    e?.preventDefault()
    if (!mdp) return setMsg({ error: 'Saisissez votre mot de passe.' })
    void action(async () => {
      const r = await demarrer2FA(mdp)
      setEmail(r.email_masque)
      setCode('')
      setEtape('code')
      setMsg({ ok: `Code envoyé à ${r.email_masque}. Il est valable 10 minutes.` })
    })
  }
  const confirmer = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setMsg({ error: 'Le code contient 6 chiffres.' })
    void action(async () => {
      setStatut(await activer2FA(code))
      setEtape('repos'); setMdp(''); setCode('')
      setMsg({ ok: 'Double authentification activée. Un code vous sera demandé à chaque connexion.' })
      void refreshMe().catch(() => undefined)
    })
  }
  const desactiver = (e: FormEvent) => {
    e.preventDefault()
    if (!mdp) return setMsg({ error: 'Saisissez votre mot de passe.' })
    void action(async () => {
      setStatut(await desactiver2FA(mdp))
      setEtape('repos'); setMdp('')
      setMsg({ ok: 'Double authentification désactivée.' })
      void refreshMe().catch(() => undefined)
    })
  }

  const actif = Boolean(statut?.enabled)
  return (
    <div className="ks-card">
      <div className="ps-head">
        <h3>Double authentification par e-mail</h3>
        {statut && <span className={`ps-etat ${actif ? 'on' : ''}`}><Icon name="shield" size={14} /> {actif ? 'Activée' : 'Désactivée'}</span>}
      </div>
      <p className="ks-mu ks-sm">
        À chaque connexion, en plus du mot de passe, un code à 6 chiffres est envoyé {statut ? <>à <b>{statut.email_masque}</b></> : 'à votre adresse e-mail'}.
        Même si quelqu’un connaît votre mot de passe, il ne peut pas se connecter sans ce code.
      </p>

      {indispo ? <p className="ps-note"><Icon name="clock" size={14} /> {indispo}</p>
        : !statut ? <p className="ks-mu ks-sm">Chargement…</p>
        : !statut.disponible && !actif ? <p className="ps-note"><Icon name="clock" size={14} /> L’envoi d’e-mails n’est pas encore configuré sur la plateforme. Cette option sera bientôt disponible.</p>
        : etape === 'mdp' ? (
          <form onSubmit={envoyer} noValidate>
            <ChampSecret label="Confirmez avec votre mot de passe" value={mdp} onChange={(v) => { setMdp(v); setMsg({}) }} auto="current-password" autoFocus />
            <Msg {...msg} />
            <div className="ps-actions">
              <button type="submit" className="ks-btn p" disabled={busy || !mdp}>{busy ? 'Envoi…' : 'Recevoir le code'}</button>
              <button type="button" className="ks-btn" onClick={annuler} disabled={busy}>Annuler</button>
            </div>
          </form>
        ) : etape === 'code' ? (
          <form onSubmit={confirmer} noValidate>
            <Field label={`Code reçu à ${email}`}>
              <input className="ps-code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setMsg((m) => ({ ok: m.ok })) }}
                inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" autoFocus />
            </Field>
            <Msg {...msg} />
            <div className="ps-actions">
              <button type="submit" className="ks-btn p" disabled={busy || code.length !== 6}>{busy ? 'Vérification…' : 'Activer'}</button>
              <button type="button" className="ks-btn" onClick={() => envoyer()} disabled={busy}>Renvoyer le code</button>
              <button type="button" className="ks-btn" onClick={annuler} disabled={busy}>Annuler</button>
            </div>
            <p className="ks-mu ks-sm">Pensez à vérifier vos courriers indésirables.</p>
          </form>
        ) : etape === 'desactiver' ? (
          <form onSubmit={desactiver} noValidate>
            <ChampSecret label="Confirmez avec votre mot de passe" value={mdp} onChange={(v) => { setMdp(v); setMsg({}) }} auto="current-password" autoFocus />
            <Msg {...msg} />
            <div className="ps-actions">
              <button type="submit" className="ks-btn p" disabled={busy || !mdp}>{busy ? 'Désactivation…' : 'Désactiver'}</button>
              <button type="button" className="ks-btn" onClick={annuler} disabled={busy}>Annuler</button>
            </div>
          </form>
        ) : (
          <>
            <Msg {...msg} />
            {actif
              ? <button type="button" className="ks-btn" onClick={() => { setMsg({}); setEtape('desactiver') }}>Désactiver</button>
              : <button type="button" className="ks-btn p" onClick={() => { setMsg({}); setEtape('mdp') }}>Activer la double authentification</button>}
          </>
        )}
    </div>
  )
}

export default function ProfilSecurite() {
  return (
    <section className="ps" aria-labelledby="ps-titre">
      <div className="ps-entete">
        <div>
          <h2 id="ps-titre" className="ps-titre">Sécurité</h2>
          <p className="ks-mu ks-sm">Mot de passe et double authentification pour protéger votre compte.</p>
        </div>
        <Illu name="securite" size="sm" />
      </div>
      <MotDePasse />
      <DoubleAuthentification />
    </section>
  )
}
