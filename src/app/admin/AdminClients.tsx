import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Bd, CarteAjout, Field, Loadable, Modal, Msg } from '../ui'
import { enAttente, loadClients, type ClientRow } from './clientsData'
import { createCompteFamille, fcfa } from '../../lib/backend'
import { composerTelephone, messageTelephone, TEL_VIDE, telephoneValide, type Tel } from '../../lib/telephone'
import { ChampTelephone } from '../../components/IndicatifPays'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'
import '../history.css'
import { erreurMotDePasse, normaliserMotDePasse } from '../../lib/motDePasse'

type Filtre = 'tous' | 'attente' | 'actifs' | 'demandes' | 'sans_eleve' | 'impayes' | 'inactifs'
// [clé, libellé, couleur de la pastille]
const FILTRES: [Filtre, string, string][] = [
  ['tous', 'Tous', ''], ['attente', 'En attente', 'amber'], ['actifs', 'Avec cours en cours', 'green'], ['demandes', 'Demande en attente', 'amber'],
  ['sans_eleve', 'Sans élève', 'gray'], ['impayes', 'Impayés', 'red'], ['inactifs', 'Désactivés', 'gray'],
]
type Eleves = '' | '0' | '1' | '2+'
type Tri = 'recents' | 'anciens' | 'nom' | 'du' | 'eleves' | 'missions'
const TRIS: [Tri, string][] = [
  ['recents', 'Plus récents'], ['anciens', 'Plus anciens'], ['nom', 'Nom (A → Z)'],
  ['du', 'Montant dû'], ['eleves', 'Nombre d’élèves'], ['missions', 'Nombre de missions'],
]
const sansAccent = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
const nomDe = (c: ClientRow) => c.user.full_name || c.user.username

// Mot de passe provisoire lisible (à transmettre au client, qui le changera)
function motDePasse() {
  const a = 'abcdefghjkmnpqrstuvwxyz'
  const n = '23456789'
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]
  return `km-${Array.from({ length: 4 }, () => pick(a)).join('')}${Array.from({ length: 4 }, () => pick(n)).join('')}`
}

// Création d'un compte famille par l'admin (ex. client qui a appelé) — l'admin reste connecté
function NouveauClient({ onClose, onCreated }: { onClose: () => void; onCreated: (userId: number) => void }) {
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', password: motDePasse() })
  const [tel, setTel] = useState<Tel>({ ...TEL_VIDE })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ id: number; login: string } | null>(null)
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.first_name.trim().length < 2 || f.last_name.trim().length < 2) { setErr('Prénom et nom obligatoires.'); return }
    if (!telephoneValide(tel.pays, tel.local)) { setErr(messageTelephone(tel.pays)); return }
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) { setErr('Email invalide.'); return }
    const eMdp = erreurMotDePasse(f.password)
    if (eMdp) { setErr(eMdp); return }
    setBusy(true)
    setErr('')
    const phone = composerTelephone(tel.pays, tel.local)
    const username = `${f.first_name}.${f.last_name}`.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9.]/g, '').slice(0, 40) + phone.slice(-3)
    try {
      const res = await createCompteFamille({ username, email: f.email.trim() || undefined, password: f.password, first_name: f.first_name.trim(), last_name: f.last_name.trim(), phone })
      setDone({ id: res.user.id, login: username })
    } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  if (done) {
    return (
      <Modal title="Compte client créé" onClose={() => onCreated(done.id)}>
        <p>Transmettez ces identifiants à {f.first_name} (il pourra changer son mot de passe) :</p>
        <dl className="ad-facts">
          <div><dt>Identifiant</dt><dd>{done.login}</dd></div>
          {f.email.trim() && <div><dt>ou email</dt><dd>{f.email}</dd></div>}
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
        <Field required label="Téléphone"><ChampTelephone value={tel} onChange={setTel} /></Field>
        <Field label="Email (facultatif)"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field required label="Mot de passe provisoire">
          <span className="cf2-pass">
            <input value={f.password} onChange={(e) => set('password', normaliserMotDePasse(e.target.value))} autoCapitalize="none" />
            <button type="button" className="cf2-ibtn" title="Générer" aria-label="Générer un mot de passe" onClick={() => set('password', motDePasse())}><Icon name="refresh" size={15} /></button>
          </span>
        </Field>
        <Msg error={err} />
        <div className="ks-row">
          <button type="button" className="ks-btn" onClick={onClose}>Annuler</button>
          <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Création…' : 'Créer le compte'}</button>
        </div>
      </form>
    </Modal>
  )
}

// /admin/clients — liste des familles ; la gestion complète se fait dans la fiche (/admin/clients/:id)
export default function AdminClients() {
  const navigate = useNavigate()
  const data = useApi(loadClients)
  const [filtre, setFiltre] = useState<Filtre>(() => (new URLSearchParams(window.location.search).get('filtre') === 'attente' ? 'attente' : 'tous'))
  const [q, setQ] = useState('')
  const [eleves, setEleves] = useState<Eleves>('')
  const [tri, setTri] = useState<Tri>('recents')
  const [creating, setCreating] = useState(false)

  const all = data.data?.rows ?? []
  const match = (c: ClientRow, f: Filtre) =>
    f === 'tous' ? true
      : f === 'attente' ? enAttente(c)
      : f === 'inactifs' ? !c.user.is_active
        : f === 'impayes' ? c.du > 0
          : f === 'demandes' ? c.demandesEnCours > 0
            : f === 'sans_eleve' ? c.nbBenefs === 0
              : c.missionsActives > 0
  const needle = sansAccent(q.trim())
  const chiffres = q.replace(/\D/g, '')
  const shown = all
    .filter((c) => match(c, filtre))
    .filter((c) => eleves === '' || (eleves === '2+' ? c.nbBenefs >= 2 : c.nbBenefs === Number(eleves)))
    .filter((c) => !needle
      || [c.user.full_name, c.user.email, c.user.username].some((x) => x && sansAccent(x).includes(needle))
      || (chiffres.length >= 3 && (c.user.phone ?? '').replace(/\D/g, '').includes(chiffres)))
    .sort((a, b) => {
      switch (tri) {
        case 'anciens': return a.user.created_at.localeCompare(b.user.created_at)
        case 'nom': return nomDe(a).localeCompare(nomDe(b), 'fr')
        case 'du': return b.du - a.du
        case 'eleves': return b.nbBenefs - a.nbBenefs
        case 'missions': return b.missionsActives - a.missionsActives
        default: return b.user.created_at.localeCompare(a.user.created_at)
      }
    })
  const filtres = q !== '' || eleves !== '' || tri !== 'recents' || filtre !== 'tous'
  const effacer = () => { setQ(''); setEleves(''); setTri('recents'); setFiltre('tous') }
  const totalDu = all.reduce((s, c) => s + c.du, 0)

  return (
    <AppShell wide>
      <PageHero eyebrow="Back-office" title="Clients"
        text={data.data ? `${all.length} compte${all.length > 1 ? 's' : ''} famille · ${fcfa(totalDu)} restant à encaisser` : 'Parents et apprenants adultes.'}
        action={<button type="button" className="ks-btn ch-hero-cta" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> Nouveau client</button>} />

      {data.data?.legacy && (
        <p className="ks-sm ks-mu">Mode compatibilité : le backend ne propose pas encore <code>GET /users/familles</code>, la liste est reconstruite (plus lent).</p>
      )}
      <div className="sh-bar">
        <div className="sh-filters" role="tablist" aria-label="Catégorie de clients">
          {FILTRES.map(([f, l, tone]) => {
            const n = all.filter((c) => match(c, f)).length
            return (
              <button key={f} type="button" role="tab" aria-selected={filtre === f}
                className={`sh-filter ${filtre === f ? 'on' : ''} ${data.data && n === 0 ? 'empty' : ''}`} onClick={() => setFiltre(f)}>
                {tone && <i className={`sh-dot ${tone}`} aria-hidden="true" />}<span>{l}</span><em>{data.data ? n : '…'}</em>
              </button>
            )
          })}
        </div>
        <div className="sh-tools">
          <label className="sh-search">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Nom, email, téléphone, identifiant…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un client" />
          </label>
          <select className="ks-input sh-select" value={eleves} onChange={(e) => setEleves(e.target.value as Eleves)} aria-label="Nombre d’élèves">
            <option value="">Tous les foyers</option>
            <option value="0">Aucun élève</option>
            <option value="1">1 élève</option>
            <option value="2+">2 élèves ou plus</option>
          </select>
          <select className="ks-input sh-select" value={tri} onChange={(e) => setTri(e.target.value as Tri)} aria-label="Trier">
            {TRIS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {filtres && <button type="button" className="sh-reset" onClick={effacer}>Effacer les filtres</button>}
        </div>
      </div>
      {data.data && (
        <p className="ks-mu ks-sm ad-clients-count">{shown.length === all.length ? `${all.length} client${all.length > 1 ? 's' : ''}` : `${shown.length} sur ${all.length} client${all.length > 1 ? 's' : ''}`}</p>
      )}

      <Loadable loading={data.loading} error={data.error} onRetry={data.reload} empty={shown.length === 0} emptyText="Aucun client ne correspond à ces filtres.">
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
