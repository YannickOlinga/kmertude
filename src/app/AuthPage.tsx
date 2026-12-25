import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Illu, Req, SelectOther } from './ui'
import { Icon, type IconName } from './icons'
import { useReferentiels } from './referentiels'
import { DeuxFacteursRequis, HOME_BY_ROLE, MSG_EMAIL_EXIGE, login, loginDeuxFacteurs, normaliserIdentifiant, renvoyerCodeConnexion, registerEnseignant, registerFamille, useSession, type User } from '../lib/session'
import { NIVEAUX_ETUDES, parseFcfa } from '../lib/teacherApplications'
import { composerTelephone, exempleTelephone, messageTelephone, PAYS_DEFAUT, telephoneValide } from '../lib/telephone'
import IndicatifPays from '../components/IndicatifPays'
import { isValidEmail } from '../lib/teacherRequests'
import { errorMessage } from '../lib/useApi'
import { erreurMotDePasse, FORCE, force } from '../lib/motDePasse'
import { genererNomUtilisateur, nomUtilisateurSuivant } from '../lib/nomUtilisateur'
import ReglesMotDePasse from './ReglesMotDePasse'
import { MSG_EMAIL_PRIS, MSG_TEL_PRIS, MSG_USERNAME_PRIS } from '../lib/api'
import { img } from '../lib/asset'
import { cheminInterne } from '../lib/securite'
import Logo from '../components/Logo'
import ThemeToggle from './ThemeToggle'
import LangToggle from './LangToggle'
import './app.css'
import './theme-v.css'
import './auth.css'

type Role = 'famille' | 'enseignant'
const EMPTY = { first_name: '', last_name: '', username: '', email: '', phone: '', password: '', specialites: '', niveau_etudes: '', tarif: '' }
type Champ = keyof typeof EMPTY | 'cgu'

// Panneau visuel : photo + message, selon l'écran et le profil choisi
const PANNEAU: Record<'login' | Role, { photo: string; titre: string; points: [IconName, string][] }> = {
  login: {
    photo: '/connexion.jpg',
    titre: 'Heureux de vous revoir.',
    points: [['book', 'Suivez les séances et les comptes rendus'], ['trend', 'Voyez la progression de l’élève'], ['receipt', 'Réglez vos factures par Mobile Money']],
  },
  famille: {
    photo: '/inscription.jpg',
    titre: 'Des enseignants qualifiés, suivis par notre équipe.',
    points: [['phone', 'Un conseiller vous rappelle et fixe le tarif avec vous'], ['pen', 'Un compte rendu après chaque séance'], ['wallet', 'Une facture par mois, payable par Mobile Money']],
  },
  enseignant: {
    photo: '/z.jpg',
    titre: 'Donnez des cours près de chez vous.',
    points: [['inbox', 'Des missions selon vos matières et vos quartiers'], ['calendar', 'Vous planifiez vos séances'], ['wallet', 'Rémunération versée sur votre Mobile Money']],
  },
}

// Tous les champs de connexion et d'inscription sont obligatoires (étoile par défaut)
function Champ({ label, err, hint, children, id, required = true }: { label: string; err?: string; hint?: ReactNode; children: ReactNode; id: string; required?: boolean }) {
  return (
    <div className={`au-f ${err ? 'has-err' : ''}`}>
      <label htmlFor={id}>{label}{required && <Req />}</label>
      {children}
      {err ? <p className="au-err" id={`${id}-err`} role="alert">{err}</p> : hint ? <div className="au-hint">{hint}</div> : null}
    </div>
  )
}

function MotDePasse({ id, value, onChange, auto, err }: { id: string; value: string; onChange: (v: string) => void; auto: string; err?: string }) {
  const [voir, setVoir] = useState(false)
  return (
    <>
    <div className="au-input">
      <Icon name="lock" size={16} />
      <input id={id} type={voir ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto}
        autoCapitalize="none" autoCorrect="off" spellCheck={false}
        aria-invalid={Boolean(err)} aria-describedby={err ? `${id}-err` : undefined} />
      <button type="button" className="au-eye" onClick={() => setVoir(!voir)} aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={voir}>
        <Icon name={voir ? 'eyeOff' : 'eye'} size={16} />
      </button>
    </div>
    </>
  )
}

// Connexion en deux étapes : saisie du code reçu par e-mail
const DELAI_RENVOI = 60
function EtapeCode({ defi, onValide, onRetour }: { defi: DeuxFacteursRequis; onValide: (u: User) => void; onRetour: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [attente, setAttente] = useState(DELAI_RENVOI)
  useEffect(() => {
    if (attente <= 0) return
    const t = window.setTimeout(() => setAttente((a) => a - 1), 1000)
    return () => window.clearTimeout(t)
  }, [attente])

  const valider = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) { setError('Saisissez le code à 6 chiffres reçu par e-mail.'); return }
    setBusy(true); setError(''); setInfo('')
    try { onValide(await loginDeuxFacteurs(defi.challenge, code)) } catch (x) {
      setError(errorMessage(x)); setBusy(false)
    }
  }
  const renvoyer = async () => {
    setBusy(true); setError(''); setInfo('')
    try {
      await renvoyerCodeConnexion(defi.challenge)
      setCode(''); setAttente(DELAI_RENVOI); setInfo(`Nouveau code envoyé à ${defi.email}.`)
    } catch (x) { setError(errorMessage(x)) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={valider} noValidate>
      <Illu name="double-auth" size="sm" className="au-2fa-illu" />
      <h1>Vérification en deux étapes</h1>
      <p className="au-lead">Un code à 6 chiffres vient d’être envoyé à <b>{defi.email}</b>. Il est valable 10 minutes.</p>
      <Champ label="Code de vérification" id="au-code">
        <div className="au-input">
          <Icon name="mail" size={16} />
          <input id="au-code" className="au-code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
            inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" autoFocus aria-invalid={Boolean(error)} />
        </div>
      </Champ>
      {error && <div className="au-alert" role="alert"><Icon name="alert" size={16} /> {error}</div>}
      {info && <p className="au-hint" role="status">{info}</p>}
      <button type="submit" className="ks-btn p w au-submit" disabled={busy || code.length !== 6}>
        {busy ? <><span className="au-spin" aria-hidden="true" /> Vérification…</> : 'Valider'}
      </button>
      <div className="au-2fa-alt">
        <button type="button" className="au-link" onClick={renvoyer} disabled={busy || attente > 0}>
          {attente > 0 ? `Renvoyer le code (${attente} s)` : 'Renvoyer le code'}
        </button>
        <button type="button" className="au-link" onClick={onRetour} disabled={busy}>← Changer de compte</button>
      </div>
      <p className="au-foot">Pas reçu ? Vérifiez vos courriers indésirables.</p>
    </form>
  )
}

// 1A — Connexion · 1B — Inscription (jamais de compte Admin public)
export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const session = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const refs = useReferentiels()
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [role, setRole] = useState<Role>(params.get('profil') === 'enseignant' ? 'enseignant' : 'famille')
  const [f, setF] = useState(EMPTY)
  const [paysTel, setPaysTel] = useState(PAYS_DEFAUT)
  const [userTouched, setUserTouched] = useState(false)
  const [cgu, setCgu] = useState(false)
  // Inscription en deux étapes : 1. coordonnées, 2. compte (+ profil enseignant)
  const [etape, setEtape] = useState<1 | 2>(1)
  const [errs, setErrs] = useState<Partial<Record<Champ, string>>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [defi, setDefi] = useState<DeuxFacteursRequis | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  if (session && !busy) return <Navigate to={HOME_BY_ROLE[session.user.user_type]} replace />

  const next = params.get('next')
  // Uniquement un chemin interne (refuse //site-externe, /\site, javascript:…)
  const go = (u: User) => navigate(cheminInterne(next) ?? HOME_BY_ROLE[u.user_type], { replace: true })
  const set = (k: keyof typeof EMPTY, v: string) => {
    setF((x) => {
      const n = { ...x, [k]: v }
      // Nom d'utilisateur proposé automatiquement (prenom.nom) tant qu'il n'a pas été modifié
      if (!userTouched && (k === 'first_name' || k === 'last_name')) n.username = genererNomUtilisateur(n.first_name, n.last_name)
      return n
    })
    if (errs[k]) setErrs((e) => ({ ...e, [k]: undefined }))
  }

  // Met le focus sur le premier champ en erreur
  const focusErreur = (e: Partial<Record<Champ, string>>) => {
    const first = Object.keys(e)[0]
    if (first) window.setTimeout(() => formRef.current?.querySelector<HTMLElement>(`#au-${first}`)?.focus(), 0)
  }
  const run = async (action: () => Promise<User>) => {
    setBusy(true)
    setError('')
    try { go(await action()) } catch (x) {
      // Mot de passe correct, double authentification active : on passe à la saisie du code
      if (x instanceof DeuxFacteursRequis) { setPw(''); setDefi(x); setBusy(false); return }
      const m = errorMessage(x)
      // Email ou téléphone déjà utilisé par un autre compte : l'erreur s'affiche sous le champ concerné
      const champ: Champ | null = m === MSG_EMAIL_PRIS || m === MSG_EMAIL_EXIGE ? 'email' : m === MSG_TEL_PRIS ? 'phone' : m === MSG_USERNAME_PRIS && mode !== 'login' ? 'username' : null
      if (champ) {
        const e: Partial<Record<Champ, string>> = { [champ]: m }
        // Email ou téléphone : champs de la première étape, on y revient
        if (champ === 'email' || champ === 'phone') setEtape(1)
        // Nom d'utilisateur déjà pris : on en génère un autre, il reste à valider
        if (champ === 'username') {
          const suivant = nomUtilisateurSuivant(f.username)
          e.username = `« ${f.username} » est déjà pris. Nous vous proposons « ${suivant} » : validez ou modifiez-le.`
          setF((x) => ({ ...x, username: suivant }))
        }
        setErrs((x) => ({ ...x, ...e })); focusErreur(e)
      } else setError(m)
      setBusy(false)
    }
  }

  const submitLogin = (e: FormEvent) => {
    e.preventDefault()
    const ers: typeof errs = {}
    if (!normaliserIdentifiant(id)) ers.username = 'Saisissez votre email ou nom d’utilisateur.'
    if (!pw) ers.password = 'Saisissez votre mot de passe.'
    setErrs(ers)
    if (Object.keys(ers).length) { focusErreur(ers); return }
    void run(() => login(id, pw))
  }

  const erreursEtape1 = () => {
    const ers: typeof errs = {}
    if (f.first_name.trim().length < 2) ers.first_name = 'Prénom requis.'
    if (f.last_name.trim().length < 2) ers.last_name = 'Nom requis.'
    // Email obligatoire pour un enseignant, facultatif pour une famille
    if (role === 'enseignant' && !f.email.trim()) ers.email = 'L’email est obligatoire pour un enseignant.'
    else if (f.email.trim() && !isValidEmail(f.email)) ers.email = 'Adresse email invalide.'
    if (!telephoneValide(paysTel, f.phone)) ers.phone = messageTelephone(paysTel)
    return ers
  }
  const versEtape = (n: 1 | 2) => {
    setEtape(n)
    setError('')
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      formRef.current?.querySelector<HTMLElement>(n === 1 ? '#au-first_name' : '#au-username')?.focus({ preventScroll: true })
    }, 0)
  }

  const submitRegister = (e: FormEvent) => {
    e.preventDefault()
    if (etape === 1) {
      const ers = erreursEtape1()
      setErrs(ers)
      if (Object.keys(ers).length) { focusErreur(ers); return }
      versEtape(2)
      return
    }
    const ers: typeof errs = {}
    if (f.username.trim().length < 3) ers.username = '3 caractères minimum.'
    const ePw = erreurMotDePasse(f.password, f.username)
    if (ePw) ers.password = ePw
    let tarif = 0
    if (role === 'enseignant') {
      tarif = parseFcfa(f.tarif)
      if (!f.specialites.trim()) ers.specialites = 'Choisissez au moins une matière.'
      if (!f.niveau_etudes.trim()) ers.niveau_etudes = 'Indiquez votre niveau d’études.'
      if (!(tarif >= 500)) ers.tarif = 'Tarif horaire en FCFA (500 minimum).'
    }
    if (!cgu) ers.cgu = 'Veuillez accepter les conditions pour continuer.'
    setErrs(ers)
    if (Object.keys(ers).length) { focusErreur(ers); return }
    const email = f.email.replace(/\s+/g, '').toLowerCase()
    const base = {
      username: f.username.replace(/\s+/g, '').toLowerCase(), password: f.password,
      first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone: composerTelephone(paysTel, f.phone),
    }
    if (role === 'enseignant') {
      void run(() => registerEnseignant({ ...base, email, specialites: f.specialites.trim(), niveau_etudes: f.niveau_etudes.trim(), tarif_horaire: tarif }))
    } else {
      void run(() => registerFamille({ ...base, email: email || undefined, nombre_enfants: 1 }))
    }
  }

  const pan = PANNEAU[mode === 'login' ? 'login' : role]
  const fz = force(f.password)
  const aria = (k: Champ) => ({ id: `au-${k}`, 'aria-invalid': Boolean(errs[k]), 'aria-describedby': errs[k] ? `au-${k}-err` : undefined })

  return (
    <div className="ks ks-v au">
      {/* Panneau visuel (masqué en petit sur mobile) */}
      {/* Connexion : photo sans voile (texte posé sur une carte translucide) */}
      <aside className={`au-side ${mode === 'login' ? 'sans-voile' : ''}`}>
        <img key={pan.photo} {...img(pan.photo, '(max-width: 900px) 100vw, 45vw')} alt="" className={`au-photo ${pan.photo === '/inscription.jpg' ? 'portrait' : pan.photo === '/connexion.jpg' ? 'connexion' : ''}`} />
        <div className="au-side-in">
          <Logo tone="white" />
          <div className="au-pitch">
            <h2>{pan.titre}</h2>
            <ul>
              {pan.points.map(([ico, t]) => <li key={t}><span><Icon name={ico} size={16} /></span>{t}</li>)}
            </ul>
          </div>
        </div>
      </aside>

      <main className="au-main">
        <div className="au-prefs"><LangToggle /><ThemeToggle /></div>
        <div className="au-box">
          {mode === 'login' && defi ? (
            <EtapeCode defi={defi} onValide={(u) => { setBusy(true); go(u) }} onRetour={() => setDefi(null)} />
          ) : mode === 'login' ? (
            <form ref={formRef} onSubmit={submitLogin} noValidate>
              <h1>Se connecter</h1>
              <p className="au-lead">Accédez à votre espace Skillway.</p>

              <Champ label="Email ou nom d’utilisateur" id="au-username" err={errs.username}>
                <div className="au-input">
                  <Icon name="user" size={16} />
                  <input {...aria('username')} value={id} onChange={(e) => { setId(e.target.value); setErrs((x) => ({ ...x, username: undefined })) }}
                    onBlur={() => setId((v) => normaliserIdentifiant(v))} autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    autoComplete="username" placeholder="mkamga ou mkamga@mail.cm" autoFocus />
                </div>
              </Champ>
              <Champ label="Mot de passe" id="au-password" err={errs.password}>
                <MotDePasse id="au-password" value={pw} onChange={(v) => { setPw(v); setErrs((x) => ({ ...x, password: undefined })) }} auto="current-password" err={errs.password} />
              </Champ>

              {error && <div className="au-alert" role="alert"><Icon name="alert" size={16} /> {error}</div>}
              <button type="submit" className="ks-btn p w au-submit" disabled={busy}>
                {busy ? <><span className="au-spin" aria-hidden="true" /> Connexion…</> : 'Se connecter'}
              </button>

              <div className="au-sep"><span>Pas encore de compte ?</span></div>
              <div className="au-alt">
                <Link to="/register" className="ks-btn w">Créer un compte famille</Link>
                <Link to="/register?profil=enseignant" className="au-link">Vous êtes enseignant ? Rejoindre l’équipe →</Link>
              </div>
            </form>
          ) : (
            <form ref={formRef} onSubmit={submitRegister} noValidate>
              <h1>Créer un compte</h1>
              <p className="au-lead">Gratuit et sans engagement. Moins de 2 minutes.</p>

              <ol className="au-steps" aria-label="Étapes de l’inscription">
                {(['Vos coordonnées', role === 'enseignant' ? 'Compte et profil' : 'Votre compte'] as const).map((t, i) => {
                  const n = (i + 1) as 1 | 2
                  const etat = n < etape ? 'done' : n === etape ? 'on' : ''
                  return (
                    <li key={n} className={etat} aria-current={n === etape ? 'step' : undefined}>
                      <span className="au-steps-n">{n < etape ? <Icon name="check" size={13} /> : n}</span>
                      <span className="au-steps-t">{t}</span>
                    </li>
                  )
                })}
              </ol>

              {etape === 1 && <>

              <div className="au-roles" role="radiogroup" aria-label="Je suis">
                {([['famille', 'users', 'Parent ou apprenant', 'Je cherche des cours'], ['enseignant', 'cap', 'Enseignant', 'Je donne des cours']] as const).map(([r, ico, t, s]) => (
                  <button key={r} type="button" role="radio" aria-checked={role === r} className={`au-role ${role === r ? 'on' : ''}`} onClick={() => { setRole(r); setErrs((x) => ({ ...x, email: undefined })) }}>
                    <span className="au-role-ico"><Icon name={ico} size={18} /></span>
                    <span><b>{t}</b><small>{s}</small></span>
                    <i className="au-radio" aria-hidden="true" />
                  </button>
                ))}
              </div>

              <div className="au-row">
                <Champ label="Prénom" id="au-first_name" err={errs.first_name}>
                  <input className="au-plain" {...aria('first_name')} value={f.first_name} onChange={(e) => set('first_name', e.target.value)} autoComplete="given-name" />
                </Champ>
                <Champ label="Nom" id="au-last_name" err={errs.last_name}>
                  <input className="au-plain" {...aria('last_name')} value={f.last_name} onChange={(e) => set('last_name', e.target.value)} autoComplete="family-name" />
                </Champ>
              </div>
              <Champ label={role === 'enseignant' ? 'Email' : 'Email (facultatif)'} required={role === 'enseignant'} id="au-email" err={errs.email}
                hint={role === 'famille' ? 'Pour recevoir aussi vos factures et comptes rendus par email.' : undefined}>
                <div className="au-input">
                  <Icon name="mail" size={16} />
                  <input type="email" {...aria('email')} value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" placeholder="vous@exemple.cm" />
                </div>
              </Champ>
              <Champ label="Téléphone" id="au-phone" err={errs.phone} hint="Pour être rappelé par un conseiller.">
                <div className="au-input">
                  <IndicatifPays value={paysTel} onChange={setPaysTel} />
                  <input type="tel" {...aria('phone')} value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel-national" placeholder={exempleTelephone(paysTel)} inputMode="tel" />
                </div>
              </Champ>
              <button type="submit" className="ks-btn p w au-submit">Continuer <Icon name="arrow" size={16} /></button>
              </>}

              {etape === 2 && <>
              <button type="button" className="au-back" onClick={() => versEtape(1)}>
                <Icon name="back" size={14} /> {f.first_name.trim() ? `${f.first_name.trim()} ${f.last_name.trim()}` : 'Vos coordonnées'} · <u>modifier</u>
              </button>
              <Champ label="Nom d’utilisateur" id="au-username" err={errs.username} hint={role === 'famille' && !f.email.trim() ? 'Généré à partir de votre nom. Notez-le : il vous servira à vous connecter.' : 'Généré à partir de votre nom, modifiable.'}>
                <div className="au-input">
                  <Icon name="user" size={16} />
                  <input {...aria('username')} value={f.username} onChange={(e) => { setUserTouched(true); set('username', e.target.value) }} autoComplete="username" />
                </div>
              </Champ>
              <Champ label="Mot de passe" id="au-password" err={errs.password}
                hint={errs.password ? undefined : <ReglesMotDePasse value={f.password} />}>
                <MotDePasse id="au-password" value={f.password} onChange={(v) => set('password', v)} auto="new-password" err={errs.password} />
                {f.password && (
                  <div className={`au-strength s${fz}`} aria-live="polite">
                    <span>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= fz ? 'on' : ''} />)}</span>
                    <small>{FORCE[fz]}</small>
                  </div>
                )}
              </Champ>

              {role === 'enseignant' && (
                <fieldset className="au-teacher">
                  <legend>Votre profil enseignant</legend>
                  <div className={`au-sel ${errs.specialites ? 'has-err' : ''}`} id="au-specialites" tabIndex={-1}>
                    <SelectOther required label="Matière principale" options={refs?.systeme_educatif.matieres_courantes ?? []} value={f.specialites} onChange={(v) => set('specialites', v)} />
                    {errs.specialites && <p className="au-err" role="alert">{errs.specialites}</p>}
                  </div>
                  <div className={`au-sel ${errs.niveau_etudes ? 'has-err' : ''}`} id="au-niveau_etudes" tabIndex={-1}>
                    <SelectOther required label="Niveau d’études" options={NIVEAUX_ETUDES.filter((n) => !n.startsWith('Autre'))} value={f.niveau_etudes} onChange={(v) => set('niveau_etudes', v)} />
                    {errs.niveau_etudes && <p className="au-err" role="alert">{errs.niveau_etudes}</p>}
                  </div>
                  <Champ label="Tarif horaire souhaité" id="au-tarif" err={errs.tarif} hint="Indicatif : l’équipe le confirme à chaque mission.">
                    <div className="au-input">
                      <input {...aria('tarif')} inputMode="numeric" value={f.tarif} onChange={(e) => set('tarif', e.target.value)} placeholder="3 500" />
                      <span className="au-suffix">FCFA / h</span>
                    </div>
                  </Champ>
                </fieldset>
              )}

              <label className={`au-cgu ${errs.cgu ? 'has-err' : ''}`}>
                <input type="checkbox" id="au-cgu" checked={cgu} onChange={(e) => { setCgu(e.target.checked); setErrs((x) => ({ ...x, cgu: undefined })) }} />
                <span>J’accepte les <Link to="/conditions-generales" target="_blank">conditions générales</Link> et la <Link to="/donnees-personnelles" target="_blank">politique de données personnelles</Link>.<Req /></span>
              </label>
              {errs.cgu && <p className="au-err" role="alert">{errs.cgu}</p>}

              {error && <div className="au-alert" role="alert"><Icon name="alert" size={16} /> {error}</div>}
              <button type="submit" className="ks-btn p w au-submit" disabled={busy}>
                {busy ? <><span className="au-spin" aria-hidden="true" /> Création du compte…</> : role === 'enseignant' ? 'Créer mon compte enseignant' : 'Créer mon compte'}
              </button>
              </>}
              <p className="au-foot">Déjà inscrit ? <Link to="/login">Se connecter</Link></p>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
