import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { displayName, logout, updateStoredUser, useSession, type UserType } from '../lib/session'
import { listConversations, updateUser } from '../lib/backend'
import { BadgeCertifie } from './Certifie'
import { Icon, type IconName } from './icons'
import Tour from './Tour'
import Logo from '../components/Logo'
import NotificationBell from './NotificationBell'
import { NOTIF_EVENT, type AppNotification } from '../lib/notifications'
import { restartTour } from './tourSteps'
import './app.css'
import './theme-v.css'
import './dark.css'
import './theme-acad.css'
import ThemeToggle from './ThemeToggle'
import LangToggle from './LangToggle'
import { EleveAvatar } from './EleveAvatar'
import { avatarCompte, graineCompte, synchroniserAvatarCompte } from '../lib/avatarEleve'

const NAV: Record<UserType, [string, string, IconName][]> = {
  famille: [
    ['/client', 'Accueil', 'home'], ['/client/demande', 'Demande', 'plus'], ['/client/missions', 'Missions', 'book'],
    ['/client/progression', 'Progression', 'trend'], ['/client/historique', 'Historique', 'clock'], ['/messages', 'Messages', 'chat'], ['/client/factures', 'Factures', 'receipt'],
  ],
  enseignant: [
    ['/enseignant', 'Accueil', 'home'], ['/enseignant/dossier', 'Dossier', 'folder'], ['/enseignant/propositions', 'Propositions', 'inbox'],
    ['/enseignant/seance', 'Séance', 'pen'], ['/enseignant/historique', 'Historique', 'clock'], ['/messages', 'Messages', 'chat'],
    ['/enseignant/gains', 'Gains', 'wallet'],
  ],
  administrateur: [
    ['/admin', 'Cockpit', 'chart'], ['/admin/statistiques', 'Statistiques', 'trend'], ['/admin/demandes', 'Demandes', 'list'], ['/admin/enseignants', 'Enseignants', 'user'],
    ['/admin/clients', 'Clients', 'home'], ['/admin/beneficiaires', 'Élèves', 'cap'],
    ['/admin/rapports', 'Rapports', 'file'], ['/admin/litiges', 'Litiges', 'flag'], ['/messages', 'Messages', 'chat'], ['/admin/finance', 'Finance', 'wallet'],
    ['/admin/blog', 'Blog', 'book'], ['/admin/chatbot', 'Chatbot', 'assistant'],
  ],
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'
const ROOTS = ['/client', '/enseignant', '/admin']

// Nombre de messages non lus (badge du menu), rafraîchi toutes les minutes quand l'onglet est visible
function useUnread(enabled: boolean) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    const load = () => {
      if (document.visibilityState !== 'visible') return
      listConversations().then((l) => { if (alive) setN(l.reduce((s, c) => s + c.unread_count, 0)) }).catch(() => null)
    }
    load()
    const t = window.setInterval(load, 60_000)
    // Nouveau message reçu en temps réel → badge mis à jour immédiatement
    const onNotif = (e: Event) => { if ((e as CustomEvent<AppNotification>).detail?.type === 'message') load() }
    window.addEventListener(NOTIF_EVENT, onNotif)
    return () => { alive = false; window.clearInterval(t); window.removeEventListener(NOTIF_EVENT, onNotif) }
  }, [enabled])
  return n
}

function UserBox({ side = false }: { side?: boolean }) {
  const session = useSession()
  const navigate = useNavigate()
  const user = session?.user
  useEffect(() => {
    if (!user) return
    void synchroniserAvatarCompte(user, (avatar) => updateUser(user.id, { avatar })).then((maj) => { if (maj) updateStoredUser(maj as typeof user) })
  }, [user])
  if (!session) return null
  const name = displayName(session.user)
  const admin = session.user.user_type === 'administrateur'
  const outils = (
    <>
      <NotificationBell />
      <LangToggle />
      <ThemeToggle />
      <button type="button" className="ks-help" title="Revoir le tutoriel" aria-label="Revoir le tutoriel" onClick={restartTour}>?</button>
    </>
  )
  const deconnexion = (
    <button type="button" className="ks-logout" title="Déconnexion" aria-label="Déconnexion"
      onClick={async () => { await logout(); navigate('/login', { replace: true }) }}>
      <Icon name="logout" />
    </button>
  )
  const avatar = <EleveAvatar avatar={avatarCompte(session.user)} graine={graineCompte(session.user)} texte={initials(name)} size={side ? 34 : 32} className="ks-uav" />

  // Barre latérale (back-office) : outils sur une rangée, carte du compte en dessous
  if (side) {
    return (
      <div className="ks-user ks-user-side">
        <div className="ks-side-tools">{outils}</div>
        <div className="ks-side-me">
          <Link to="/profil" className="ks-side-me-link" title="Mon profil" data-tour="profil">
            {avatar}
            <span className="ks-side-me-txt">
              <span className="ks-uname"><span className="ks-uname-t">{name}</span>{admin && <BadgeCertifie equipe size={14} />}</span>
              <small>{admin ? 'Administrateur' : 'Mon profil'}</small>
            </span>
          </Link>
          {deconnexion}
        </div>
      </div>
    )
  }

  return <UserBoxTop name={name} admin={admin} avatar={avatar} deconnexion={deconnexion}
    onLogout={async () => { await logout(); navigate('/login', { replace: true }) }} />
}

// En-tête des espaces famille / enseignant. Sur mobile, langue, thème, aide et déconnexion
// passent dans un menu « ⋯ » pour que la barre tienne sur une ligne.
function UserBoxTop({ name, admin, avatar, deconnexion, onLogout }: { name: string; admin: boolean; avatar: ReactNode; deconnexion: ReactNode; onLogout: () => void }) {
  const [ouvert, setOuvert] = useState(false)
  const boite = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  // Fermé à chaque changement de page
  const [page, setPage] = useState(pathname)
  if (page !== pathname) { setPage(pathname); setOuvert(false) }
  useEffect(() => {
    if (!ouvert) return
    const clic = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false) }
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('pointerdown', clic)
    document.addEventListener('keydown', touche)
    return () => { document.removeEventListener('pointerdown', clic); document.removeEventListener('keydown', touche) }
  }, [ouvert])
  return (
    <div className="ks-user" ref={boite}>
      <NotificationBell />
      <div className={`ks-user-more ${ouvert ? 'open' : ''}`} id="ks-user-more">
        <LangToggle />
        <ThemeToggle />
        <button type="button" className="ks-help" title="Revoir le tutoriel" aria-label="Revoir le tutoriel" onClick={() => { setOuvert(false); restartTour() }}>?<span className="ks-help-txt">Revoir le tutoriel</span></button>
        <button type="button" className="ks-more-logout" onClick={onLogout}>
          <Icon name="logout" size={16} /> Déconnexion
        </button>
      </div>
      <Link to="/profil" title="Mon profil" data-tour="profil">
        {avatar}
        <span className="ks-uname"><span className="ks-uname-t">{name}</span>{admin && <BadgeCertifie equipe size={14} />}</span>
      </Link>
      <span className="ks-user-logout">{deconnexion}</span>
      <button type="button" className="ks-more-btn" aria-label="Plus d’options" title="Plus d’options"
        aria-expanded={ouvert} aria-controls="ks-user-more" onClick={() => setOuvert((v) => !v)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </button>
    </div>
  )
}

// Gabarit des espaces connectés : onglets en haut (desktop), barre en bas (mobile), sidebar (admin)
export default function AppShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const session = useSession()
  const role = session?.user.user_type ?? 'famille'
  const unread = useUnread(Boolean(session))
  // Entrées secondaires : visibles dans le menu du haut, masquées dans la barre du bas sur mobile (place limitée)
  const SECONDARY = ['/client/historique', '/enseignant/historique', '/client/factures']
  const links = NAV[role].map(([to, label, icon]) => (
    <NavLink key={to} to={to} end={ROOTS.includes(to)} data-tour={to}
      className={({ isActive }) => [isActive ? 'active' : '', SECONDARY.includes(to) ? 'ks-nav-secondary' : ''].join(' ').trim()}>
      <Icon name={icon} />
      <span>{label}</span>
      {to === '/messages' && unread > 0 && <i className="ks-nav-badge" aria-label={`${unread} non lus`}>{unread > 9 ? '9+' : unread}</i>}
    </NavLink>
  ))
  const brand = <Logo tone="dark" size="sm" className="ks-brand" />
  const tour = session ? <Tour key={session.user.id} role={role} userId={session.user.id} /> : null

  if (role === 'administrateur') {
    return (
      // Back-office : même thème épuré que l'espace enseignant (theme-v.css)
      <div className="ks ks-admin ks-v">
        <aside className="ks-side" aria-label="Back-office">
          {brand}
          <span className="ks-side-tag">Back-office</span>
          <nav className="ks-side-nav" aria-label="Menu du back-office">{links}</nav>
          <UserBox side />
        </aside>
        <div className="ks-content"><main className="ks-main wide">{children}</main></div>
        {tour}
      </div>
    )
  }

  return (
    // Espaces famille et enseignant : thème épuré (theme-v.css), comme le back-office
    <div className="ks ks-v">
      <header className="ks-top">
        {brand}
        <nav className="ks-tabs" aria-label="Navigation principale">{links}</nav>
        <UserBox />
      </header>
      <main className={`ks-main ${wide ? 'wide' : ''}`}>{children}</main>
      <nav className="ks-bottom" aria-label="Navigation">{links}</nav>
      {tour}
    </div>
  )
}
