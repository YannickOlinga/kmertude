import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, type IconName } from './icons'
import { CloseButton } from './ui'
import { NOTIF_EVENT, listNotifications, markAllRead, markRead, subscribe, type AppNotification } from '../lib/notifications'
import { cheminInterne } from '../lib/securite'
import { useSession } from '../lib/session'
import { surNouveauATraiter, useATraiter, type CleATraiter } from '../lib/aTraiter'
import './notifications.css'

const ICONS: [RegExp, IconName][] = [
  [/^message/, 'chat'], [/^proposition/, 'inbox'], [/^affectation/, 'users'], [/^demande/, 'list'],
  [/^seance_contestee|arbitree/, 'scale'], [/^seance/, 'pen'], [/^facture/, 'receipt'], [/^paiement/, 'checkCircle'],
  [/^bordereau/, 'money'], [/^profil_valide/, 'checkCircle'], [/^profil/, 'ban'], [/^document/, 'file'], [/^accords/, 'users'], [/^enseignants/, 'cap'], [/^clients/, 'home'], [/^litiges/, 'scale'],
]
const iconFor = (type: string): IconName => ICONS.find(([re]) => re.test(type))?.[1] ?? 'bell'

function ilya(iso: string | null) {
  if (!iso) return ''
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'À l’instant'
  if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`
  if (s < 86_400) return `Il y a ${Math.floor(s / 3600)} h`
  if (s < 172_800) return 'Hier'
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

type Toast = AppNotification & { key: number }

// Notifications du serveur équivalentes à une alerte calculée ici : évite d'afficher deux fois la même nouvelle
const EQUIVALENT: Record<CleATraiter, RegExp> = {
  accords: /^(proposition|affectation)/, enseignants: /^(profil|compte|inscription|enseignant)/, documents: /^document/,
  clients: /^(compte|inscription|client|famille|demande)/, demandes: /^demande/, litiges: /^seance_contestee/,
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [live, setLive] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [, tick] = useState(0) // rafraîchit les « il y a … »
  const rootRef = useRef<HTMLDivElement>(null)
  const admin = useSession()?.user.user_type === 'administrateur'
  const aTraiter = useATraiter(admin)
  const total = aTraiter.reduce((n, x) => n + x.n, 0)
  const recentes = useRef<{ type: string; at: number }[]>([])
  const [filtre, setFiltre] = useState<'toutes' | 'non_lues'>('toutes')

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try { setItems(await listNotifications(20)) } catch { setError(true) } finally { setLoading(false) }
  }, [])

  // Flux temps réel
  useEffect(() => subscribe((e) => {
    if (e.kind === 'status') setLive(e.live)
    if (e.kind === 'unavailable') { setUnavailable(true); setLive(false) }
    if (e.kind === 'unread' || e.kind === 'notification') setUnavailable(false)
    if (e.kind === 'unread') setUnread(e.unread)
    if (e.kind === 'notification') {
      const n = e.notification
      recentes.current = [...recentes.current.slice(-19), { type: n.type, at: Date.now() }]
      if (e.unread >= 0) setUnread(e.unread)
      setItems((list) => (list ? [n, ...list.filter((x) => x.id !== n.id)].slice(0, 30) : list))
      const key = n.id * 1000 + Math.floor(Math.random() * 1000)
      setToasts((t) => [...t.slice(-2), { ...n, key }])
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), 6000)
      window.dispatchEvent(new CustomEvent(NOTIF_EVENT, { detail: n }))
      // Onglet en arrière-plan : notification système si l'utilisateur l'a autorisée
      if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification(n.titre, { body: n.message ?? undefined, tag: `km-${n.id}` }) } catch { /* ignore */ }
      }
    }
  }), [])

  // Admin : nouveau compte à valider, accord, document remplacé… détecté par les compteurs
  useEffect(() => {
    if (!admin) return
    return surNouveauATraiter((a) => {
      if (recentes.current.some((r) => Date.now() - r.at < 120_000 && EQUIVALENT[a.cle].test(r.type))) return
      const key = -Date.now() - Math.floor(Math.random() * 1000)
      const t: Toast = { id: key, key, type: a.cle, titre: a.nouveau, message: a.n > 1 ? `${a.n} nouveaux éléments à traiter` : 'À traiter dans le cockpit', lien: a.to, lu: true, created_at: null }
      setToasts((x) => [...x.slice(-2), t])
      window.setTimeout(() => setToasts((x) => x.filter((y) => y.key !== key)), 10_000)
    })
  }, [admin])

  useEffect(() => { if (open && !items && !unavailable) void load() }, [open, items, unavailable, load])
  useEffect(() => { const t = window.setInterval(() => tick((x) => x + 1), 60_000); return () => window.clearInterval(t) }, [])

  // Fermeture : clic à l'extérieur ou Échap
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const openItem = (n: AppNotification) => {
    if (!n.lu) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, lu: true } : x)) ?? null)
      setUnread((u) => Math.max(0, u - 1))
      void markRead(n.id).catch(() => null)
    }
    setOpen(false)
    setToasts((t) => t.filter((x) => x.id !== n.id))
    const lien = cheminInterne(n.lien)
    if (lien) navigate(lien)
  }
  const readAll = async () => {
    setItems((list) => list?.map((x) => ({ ...x, lu: true })) ?? null)
    setUnread(0)
    await markAllRead().catch(() => null)
  }
  const canAskBrowser = typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default'

  return (
    <div className="nb" ref={rootRef}>
      <button type="button" data-tour="notifications" className={`nb-btn ${admin ? 'nb-large' : ''} ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)}
        aria-label={['Notifications', unread > 0 && `${unread} non lues`, total > 0 && `${total} à traiter`].filter(Boolean).join(' : ')} aria-expanded={open} aria-haspopup="dialog" title="Notifications">
        <Icon name="bell" size={18} />
        {admin && <span className="nb-btn-t">Notifications</span>}
        {total > 0 && <span className="nb-btn-todo">{`${total > 99 ? '99+' : total} à traiter`}</span>}
        {unread > 0 && <span className="nb-count">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <div className="nb-head-top">
              <b>Notifications</b>
              {unread > 0 && <span className="nb-head-count">{unread > 99 ? '99+' : unread}</span>}
              <CloseButton className="nb-x" onClick={() => setOpen(false)} />
            </div>
            <div className="nb-head-sub">
              <span className={`nb-live ${live ? 'on' : ''}`} title={live ? 'Mises à jour en direct' : 'Mises à jour toutes les 30 s'}>
                {unavailable ? 'Indisponible' : live ? 'En direct' : 'Actualisé toutes les 30 s'}
              </span>
              {unread > 0 && <button type="button" className="nb-link" onClick={readAll}>Tout marquer comme lu</button>}
            </div>
          </div>
          {aTraiter.length > 0 && (
            <div className="nb-todo">
              <span className="nb-todo-t">À traiter</span>
              {aTraiter.map((t) => (
                <button key={t.cle} type="button" className="nb-todo-i" onClick={() => { setOpen(false); navigate(t.to) }}>
                  <Icon name={t.icon} size={15} /><span>{t.label}</span><b>{t.n}</b>
                </button>
              ))}
            </div>
          )}
          {items && items.length > 0 && (
            <div className="nb-filtres" role="tablist" aria-label="Filtrer les notifications">
              <button type="button" role="tab" aria-selected={filtre === 'toutes'} className={filtre === 'toutes' ? 'on' : ''} onClick={() => setFiltre('toutes')}>Toutes</button>
              <button type="button" role="tab" aria-selected={filtre === 'non_lues'} className={filtre === 'non_lues' ? 'on' : ''} onClick={() => setFiltre('non_lues')}>Non lues{unread > 0 ? ` (${unread})` : ''}</button>
            </div>
          )}
          <div className="nb-list">
            {unavailable && (
              <div className="nb-empty">
                <span className="nb-empty-ico" aria-hidden="true"><Icon name="tool" size={22} /></span>
                <b>Bientôt disponible</b>
                <p>Les notifications seront actives après la prochaine mise à jour du serveur.</p>
              </div>
            )}
            {!unavailable && loading && !items && <p className="nb-state">Chargement…</p>}
            {!unavailable && error && <p className="nb-state">Impossible de charger les notifications. <button type="button" className="nb-link" onClick={load}>Réessayer</button></p>}
            {items?.length === 0 && (
              <div className="nb-empty">
                <span className="nb-empty-ico" aria-hidden="true"><Icon name="bell" size={22} /></span>
                <b>Rien de nouveau</b>
                <p>Vous serez prévenu ici dès qu’il se passe quelque chose : proposition, séance, facture…</p>
              </div>
            )}
            {filtre === 'non_lues' && items && items.length > 0 && items.every((n) => n.lu) && <p className="nb-state">Tout est lu.</p>}
            {items?.filter((n) => filtre === 'toutes' || !n.lu).map((n) => (
              <button key={n.id} type="button" className={`nb-item ${n.lu ? '' : 'unread'}`} onClick={() => openItem(n)}>
                <span className="nb-ico" aria-hidden="true"><Icon name={iconFor(n.type)} size={16} /></span>
                <span className="nb-txt">
                  <b>{n.titre}</b>
                  {n.message && <span className="nb-msg">{n.message}</span>}
                  <time>{ilya(n.created_at)}</time>
                </span>
                {!n.lu && <i className="nb-dot" aria-label="Non lue" />}
              </button>
            ))}
          </div>
          {canAskBrowser && (
            <div className="nb-foot">
              <button type="button" className="nb-link" onClick={() => void Notification.requestPermission().then(() => tick((x) => x + 1))}>
                Recevoir aussi les alertes quand l’onglet est en arrière-plan
              </button>
            </div>
          )}
        </div>
      )}

      {toasts.length > 0 && (
        <div className="nb-toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.key} className="nb-toast">
              <button type="button" className="nb-toast-main" onClick={() => openItem(t)}>
                <span className="nb-ico" aria-hidden="true"><Icon name={iconFor(t.type)} size={16} /></span>
                <span className="nb-txt"><b>{t.titre}</b>{t.message && <span className="nb-msg">{t.message}</span>}</span>
              </button>
              <button type="button" className="nb-toast-x" aria-label="Fermer" title="Fermer" onClick={() => setToasts((x) => x.filter((y) => y.key !== t.key))}><Icon name="x" size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
