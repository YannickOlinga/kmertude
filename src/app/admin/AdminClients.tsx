import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Bd, CarteAjout, Field, Loadable, Modal, Msg } from '../ui'
import { loadClients, type ClientRow } from './clientsData'
import { createCompteFamille, fcfa } from '../../lib/backend'
import { isCanonicalPhone, normalizePhone } from '../../lib/teacherApplications'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'

type Filtre = 'tous' | 'actifs' | 'impayes' | 'inactifs'
const FILTRES: [Filtre, string][] = [['tous', 'Tous'], ['actifs', 'Avec cours en cours'], ['impayes', 'Impayés'], ['inactifs', 'Désactivés']]

// Mot de passe provisoire lisible (à transmettre au client, qui le changera)
function motDePasse() {
  const a = 'abcdefghjkmnpqrstuvwxyz'
  const n = '23456789'
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]
  return `Km-${Array.from({ length: 4 }, () => pick(a)).join('')}${Array.from({ length: 4 }, () => pick(n)).join('')}`
}

// Création d'un compte famille par l'admin (ex. client qui a appelé) — l'admin reste connecté
function NouveauClient({ onClose, onCreated }: { onClose: () => void; onCreated: (userId: number) => void }) {
  const [f, setF] = useState({ first_name: '', last_name: '', phone: '', email: '', password: motDePasse() })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ id: number; login: string } | null>(null)
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.first_name.trim().length < 2 || f.last_name.trim().length < 2) { setErr('Prénom et nom obligatoires.'); return }
    if (!isCanonicalPhone(f.phone)) { setErr('Téléphone : 9 chiffres commençant par 6 (+237 6XX XX XX XX).'); return }
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) { setErr('Email invalide.'); return }
    setBusy(true)
    setErr('')
    const phone = normalizePhone(f.phone)
    const username = `${f.first_name}.${f.last_name}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9.]/g, '').slice(0, 40) + phone.slice(-3)
    try {
      const res = await createCompteFamille({ username, email: f.email.trim(), password: f.password, first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone })
      setDone({ id: res.user.id, login: username })
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  if (done) {
    return (
      <Modal title="Compte client créé" onClose={() => onCreated(done.id)}>
        <p>Transmettez ces identifiants à {f.first_name} (il pourra changer son mot de passe) :</p>
        <dl className="ad-facts">
          <div><dt>Identifiant</dt><dd>{done.login}</dd></div>
          <div><dt>ou email</dt><dd>{f.email}</dd></div>
          <div className="full"><dt>Mot de passe provisoire</dt><dd>{f.password}</dd></div>
        </dl>
        <div className="ks-row">
          <button type="button" className="ks-btn" onClick={() => void navigator.clipboard?.writeText(`Identifiant : ${done.login}\nMot de passe : ${f.password}`)}>Copier</button>
          <button type="button" className="ks-btn p" onClick={() => onCreated(done.id)}>Ouvrir la fiche</button>
        </div>
      </Modal>
    )
  }
  return (
    <Modal title="Nouveau client" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ks-g2">
          <Field required label="Prénom"><input value={f.first_name} onChange={(e) => set('first_name', e.target.value)} autoFocus /></Field>
          <Field required label="Nom"><input value={f.last_name} onChange={(e) => set('last_name', e.target.value)} /></Field>
        </div>
        <Field required label="Téléphone"><input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+237 6XX XX XX XX" /></Field>
        <Field required label="Email"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field required label="Mot de passe provisoire">
          <span className="cf2-pass">
            <input value={f.password} onChange={(e) => set('password', e.target.value)} />
            <button type="button" className="cf2-ibtn" title="Générer" aria-label="Générer un mot de passe" onClick={() => set('password', motDePasse())}><Icon name="refresh" size={15} /></button>
          </span>
        </Field>
        <Msg error={err} />
        <div className="ks-row">
          <button type="button" className="ks-btn" onClick={onClose}>Annuler</button>
          <button type="submit" className="ks-btn p" disabled={busy || f.password.length < 8}>{busy ? 'Création…' : 'Créer le compte'}</button>
        </div>
      </form>
    </Modal>
  )
}

// /admin/clients — liste des familles ; la gestion complète se fait dans la fiche (/admin/clients/:id)
export default function AdminClients() {
  const navigate = useNavigate()
  const data = useApi(loadClients)
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)

  const all = data.data?.rows ?? []
  const match = (c: ClientRow, f: Filtre) =>
    f === 'tous' ? true : f === 'inactifs' ? !c.user.is_active : f === 'impayes' ? c.du > 0 : c.missionsActives > 0
  const needle = q.trim().toLowerCase()
  const shown = all.filter((c) => match(c, filtre)).filter((c) => !needle
    || [c.user.full_name, c.user.email, c.user.phone, c.user.username].some((x) => x?.toLowerCase().includes(needle)))
  const totalDu = all.reduce((s, c) => s + c.du, 0)

  return (
    <AppShell wide>
      <PageHero eyebrow="Back-office" title="Clients"
        text={data.data ? `${all.length} compte${all.length > 1 ? 's' : ''} famille · ${fcfa(totalDu)} restant à encaisser` : 'Parents et apprenants adultes.'}
        action={<button type="button" className="ks-btn ch-hero-cta" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> Nouveau client</button>} />

      {data.data?.legacy && (
        <p className="ks-sm ks-mu">Mode compatibilité : le backend ne propose pas encore <code>GET /users/familles</code>, la liste est reconstruite (plus lent).</p>
      )}
      <div className="ad-seg" role="tablist">
        {FILTRES.map(([f, l]) => (
          <button key={f} type="button" role="tab" aria-selected={filtre === f} className={filtre === f ? 'on' : ''} onClick={() => setFiltre(f)}>
            {l} <span>{data.data ? all.filter((c) => match(c, f)).length : '…'}</span>
          </button>
        ))}
      </div>
      <label className="ks-f" style={{ maxWidth: 360 }}>
        <input className="ks-input" type="search" placeholder="Nom, email, téléphone, identifiant…" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={shown.length === 0} emptyText="Aucun client dans cette catégorie.">
        <div className="ks-cards ad-profs">
          <CarteAjout titre="Nouveau client" texte="Créer le compte d’une famille ou d’un apprenant adulte" onClick={() => setCreating(true)} />
          {shown.map((c) => (
            <Link key={c.user.id} to={`/admin/clients/${c.user.id}`} className={`ad-prof cf2-card ${c.user.is_active ? '' : 'off'}`}>
              <div className="ad-prof-top">
                <EleveAvatar avatar={avatarCompte(c.user)} graine={graineCompte(c.user)} texte={initialesDe(c.user.full_name || c.user.username)} size={44} />
                <span className="ad-prof-id">
                  <b>{c.user.full_name || c.user.username}</b>
                  <small>{c.user.phone ?? c.user.email}</small>
                </span>
                {!c.user.is_active && <Bd s={{ label: 'Désactivé', tone: 'er' }} />}
              </div>
              <div className="ch-tags">
                <span>{c.nbBenefs === 0 ? 'Aucun élève' : `${c.nbBenefs} élève${c.nbBenefs > 1 ? 's' : ''}`}</span>
                {c.enRetard && <span className="ad-tag-er">Facture en retard</span>}
              </div>
              <div className="ad-client-nums">
                <span><b>{c.demandesEnCours}</b>demande{c.demandesEnCours > 1 ? 's' : ''}</span>
                <span><b>{c.missionsActives}</b>mission{c.missionsActives > 1 ? 's' : ''}</span>
                <span className={c.du > 0 ? (c.enRetard ? 'er' : 'wn') : ''}><b>{fcfa(c.du)}</b>à payer</span>
              </div>
              <span className="ks-btn w cf2-open">Gérer le client <Icon name="back" size={14} /></span>
            </Link>
          ))}
        </div>
      </Loadable>

      {creating && <NouveauClient onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); navigate(`/admin/clients/${id}`) }} />}
    </AppShell>
  )
}
