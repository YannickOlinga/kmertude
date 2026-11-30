import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import AppShell from './AppShell'
import { Icon } from './icons'
import { Loadable } from './ui'
import {
  getFamille, getPresentationEnseignant, listConversations, listEnseignants, listMessages, listMissions, listMissionsAdmin,
  sendMessage, type Conversation, type Message, type Mission,
} from '../lib/backend'
import { useSession, type UserType } from '../lib/session'
import { NOTIF_EVENT, type AppNotification } from '../lib/notifications'
import { errorMessage, useApi } from '../lib/useApi'
import './messages.css'

const MAX = 3000
const POLL_MS = 8000

// Fil enrichi pour l'affichage : interlocuteur, élève, matière
type Thread = Conversation & { title: string; subtitle: string; initial: string }

const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
function jourLabel(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Aujourd’hui'
  if (d.toDateString() === yesterday.toDateString()) return 'Hier'
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
function quand(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const days = (Date.now() - d.getTime()) / 86_400_000
  if (days < 1 && d.getDate() === new Date().getDate()) return heure(iso)
  if (days < 7) return d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
}
const ROLE_LABEL: Record<string, string> = { famille: 'Famille', enseignant: 'Enseignant', administrateur: 'Équipe Kmertude' }

// Charge les conversations et les enrichit selon le rôle (qui est l'interlocuteur ?)
async function loadThreads(role: UserType): Promise<Thread[]> {
  const [convs, missions] = await Promise.all([
    listConversations(),
    (role === 'administrateur' ? listMissionsAdmin() : listMissions()).catch(() => [] as Mission[]),
  ])
  const byMission = new Map(missions.map((m) => [m.id, m]))
  const names = new Map<string, string>()

  if (role === 'famille') {
    const ids = [...new Set(convs.map((c) => c.enseignant_id))]
    await Promise.all(ids.map(async (id) => names.set(`e${id}`, (await getPresentationEnseignant(id).catch(() => null))?.prenom ?? 'Votre enseignant')))
  } else {
    const ids = [...new Set(convs.map((c) => c.famille_id))]
    await Promise.all(ids.map(async (id) => names.set(`f${id}`, (await getFamille(id).catch(() => null))?.user.full_name ?? 'Famille')))
    if (role === 'administrateur') {
      for (const e of await listEnseignants().catch(() => [])) names.set(`e${e.id}`, e.user.full_name)
    }
  }

  return convs.map((c) => {
    const m = byMission.get(c.mission_id)
    const eleve = m?.beneficiaire?.prenom
    const cours = [m?.matiere, eleve].filter(Boolean).join(' · ') || `Mission #${c.mission_id}`
    const prof = names.get(`e${c.enseignant_id}`) ?? 'Enseignant'
    const fam = names.get(`f${c.famille_id}`) ?? 'Famille'
    const title = role === 'famille' ? prof : role === 'enseignant' ? fam : `${fam} ↔ ${prof}`
    return { ...c, title, subtitle: cours, initial: (title[0] ?? '?').toUpperCase() }
  }).sort((a, b) => (b.dernier_message_at ?? b.created_at).localeCompare(a.dernier_message_at ?? a.created_at))
}

function ThreadView({ thread, me, role, onBack, onActivity }: {
  thread: Thread
  me: number
  role: UserType
  onBack: () => void
  onActivity: () => void
}) {
  const msgs = useApi(() => listMessages(thread.id), [thread.id])
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { reload, setData } = msgs
  const count = msgs.data?.length ?? 0

  // Rafraîchissement périodique tant que l'onglet est visible
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void listMessages(thread.id).then(setData).catch(() => null) }, POLL_MS)
    return () => window.clearInterval(t)
  }, [thread.id, setData])

  // Message reçu pour cette conversation (notification temps réel) → affichage immédiat
  useEffect(() => {
    const onNotif = (e: Event) => {
      const n = (e as CustomEvent<AppNotification>).detail
      if (n?.type === 'message' && n.lien === `/messages?c=${thread.id}`) void listMessages(thread.id).then(setData).catch(() => null)
    }
    window.addEventListener(NOTIF_EVENT, onNotif)
    return () => window.removeEventListener(NOTIF_EVENT, onNotif)
  }, [thread.id, setData])

  // Défilement vers le dernier message à chaque nouveau message
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [count])
  useEffect(() => { inputRef.current?.focus() }, [thread.id])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const contenu = text.trim()
    if (!contenu || busy) return
    setBusy(true)
    setErr('')
    try {
      const m = await sendMessage(thread.id, contenu)
      setData((list) => [...(list ?? []), m])
      setText('')
      onActivity()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }
  // Entrée envoie, Maj+Entrée va à la ligne
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() }
  }

  // Regroupement par jour, et par auteur pour les bulles consécutives
  const groups = useMemo(() => {
    const out: { day: string; items: (Message & { first: boolean; last: boolean })[] }[] = []
    const list = msgs.data ?? []
    list.forEach((m, i) => {
      const day = jourLabel(m.date_envoi)
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] })
      const prev = list[i - 1]
      const next = list[i + 1]
      const sameAsPrev = prev && prev.sender_user_id === m.sender_user_id && jourLabel(prev.date_envoi) === day
      const sameAsNext = next && next.sender_user_id === m.sender_user_id && jourLabel(next.date_envoi) === day
      out[out.length - 1]!.items.push({ ...m, first: !sameAsPrev, last: !sameAsNext })
    })
    return out
  }, [msgs.data])

  return (
    <section className="ms-thread" aria-label={`Conversation avec ${thread.title}`}>
      <header className="ms-thread-head">
        <button type="button" className="ms-back" onClick={onBack} aria-label="Retour aux conversations"><Icon name="back" /></button>
        <span className="ms-av" aria-hidden="true">{thread.initial}</span>
        <span className="ms-thread-id">
          <b>{thread.title}</b>
          <small>{thread.subtitle}</small>
        </span>
        <button type="button" className="ks-btn sm" onClick={reload} title="Actualiser">Actualiser</button>
      </header>

      <div className="ms-scroll" aria-live="polite">
        <Loadable loading={msgs.loading && !msgs.data} error={msgs.error} onRetry={reload}>
          {count === 0 ? (
            <div className="ms-empty">
              <span className="ms-empty-ico" aria-hidden="true"><Icon name="chat" size={26} /></span>
              <b>Démarrez la conversation</b>
              <p>{role === 'enseignant' ? 'Présentez-vous et proposez un créneau pour la première séance.' : role === 'famille' ? 'Posez vos questions à l’enseignant ou convenez d’un horaire.' : 'Les messages de cette mission apparaîtront ici.'}</p>
            </div>
          ) : groups.map((g) => (
            <div key={g.day} className="ms-day">
              <span className="ms-day-label">{g.day}</span>
              {g.items.map((m) => {
                const mine = m.sender_user_id === me
                const staff = m.sender_role === 'administrateur' && !mine
                return (
                  <div key={m.id} className={`ms-msg ${mine ? 'mine' : ''} ${staff ? 'staff' : ''} ${m.first ? 'first' : ''} ${m.last ? 'last' : ''}`}>
                    {m.first && !mine && (role === 'administrateur' || staff) && <span className="ms-author">{ROLE_LABEL[m.sender_role] ?? m.sender_role}</span>}
                    <p>{m.contenu}</p>
                    {m.last && (
                      <small>
                        {heure(m.date_envoi)}
                        {mine && <span className="ms-read">{m.lu_par_destinataire ? ' · Lu' : ' · Envoyé'}</span>}
                      </small>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
          <div ref={endRef} />
        </Loadable>
      </div>

      <form className="ms-compose" onSubmit={send}>
        {err && <p className="ks-err" role="alert">{err}</p>}
        <div className="ms-compose-box">
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={MAX}
            onChange={(e) => {
              setText(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
            }}
            onKeyDown={onKey}
            placeholder={`Écrire à ${thread.title}…`}
            aria-label="Votre message"
          />
          <button type="submit" className="ms-send" disabled={busy || !text.trim()} aria-label="Envoyer"><Icon name="send" size={18} /></button>
        </div>
        <small className="ms-hint">
          <span>Entrée pour envoyer · Maj + Entrée pour aller à la ligne</span>
          {text.length > MAX * 0.8 && <span>{text.length} / {MAX}</span>}
        </small>
      </form>
    </section>
  )
}

// /messages — messagerie des missions (famille ↔ enseignant, supervision admin)
export default function MessagesPage() {
  const session = useSession()
  const role = session?.user.user_type ?? 'famille'
  const threads = useApi(() => loadThreads(role), [role])
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const openId = Number(params.get('c')) || null
  const missionParam = Number(params.get('mission')) || null

  const all = threads.data ?? []
  const needle = q.trim().toLowerCase()
  const shown = needle ? all.filter((t) => `${t.title} ${t.subtitle}`.toLowerCase().includes(needle)) : all
  const current = all.find((t) => t.id === openId) ?? (missionParam ? all.find((t) => t.mission_id === missionParam) : undefined)
  const unread = all.reduce((s, t) => s + t.unread_count, 0)

  // Liste rafraîchie périodiquement (nouveaux messages, non-lus)
  const { reload: reloadThreads, setData: setThreads } = threads
  useEffect(() => {
    const refresh = () => void loadThreads(role).then(setThreads).catch(() => null)
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') refresh() }, POLL_MS * 3)
    const onNotif = (e: Event) => { if ((e as CustomEvent<AppNotification>).detail?.type === 'message') refresh() }
    window.addEventListener(NOTIF_EVENT, onNotif)
    return () => { window.clearInterval(t); window.removeEventListener(NOTIF_EVENT, onNotif) }
  }, [role, setThreads])

  const open = (t: Thread) => {
    setParams({ c: String(t.id) })
    // L'ouverture lit les messages, donc les marque comme lus
    setThreads((list) => list?.map((x) => (x.id === t.id ? { ...x, unread_count: 0 } : x)) ?? null)
  }

  return (
    <AppShell wide>
      <div className={`ms ${current ? 'has-open' : ''}`}>
        <aside className="ms-list" aria-label="Conversations">
          <div className="ms-list-head">
            <h1>Messages</h1>
            {unread > 0 && <span className="ms-unread-total">{unread} non lu{unread > 1 ? 's' : ''}</span>}
          </div>
          <label className="ms-search">
            <input className="ks-input" type="search" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une conversation" />
          </label>
          <Loadable loading={threads.loading && !threads.data} error={threads.error} onRetry={reloadThreads}
            empty={shown.length === 0}
            emptyText={needle ? 'Aucune conversation trouvée.' : role === 'administrateur' ? 'Aucune conversation pour le moment.' : 'Une conversation s’ouvre automatiquement dès qu’une mission démarre.'}>
            <ul>
              {shown.map((t) => (
                <li key={t.id}>
                  <button type="button" className={`ms-item ${t.id === current?.id ? 'on' : ''} ${t.unread_count > 0 ? 'unread' : ''}`} onClick={() => open(t)}>
                    <span className="ms-av" aria-hidden="true">{t.initial}</span>
                    <span className="ms-item-txt">
                      <span className="ms-item-top"><b>{t.title}</b><time>{quand(t.dernier_message_at ?? t.created_at)}</time></span>
                      <span className="ms-item-bot">
                        <small>{t.subtitle}</small>
                        {t.unread_count > 0 && <span className="ms-badge" aria-label={`${t.unread_count} non lus`}>{t.unread_count}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Loadable>
        </aside>

        {current && session ? (
          <ThreadView key={current.id} thread={current} me={session.user.id} role={role}
            onBack={() => setParams({})} onActivity={() => void loadThreads(role).then(setThreads).catch(() => null)} />
        ) : (
          <section className="ms-thread ms-placeholder">
            <div className="ms-empty">
              <span className="ms-empty-ico" aria-hidden="true"><Icon name="mail" size={26} /></span>
              <b>Sélectionnez une conversation</b>
              <p>Chaque mission a son propre fil de discussion entre la famille et l’enseignant.</p>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  )
}
