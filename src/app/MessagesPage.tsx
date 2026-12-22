import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppShell from './AppShell'
import { Icon } from './icons'
import { EleveAvatar } from './EleveAvatar'
import { Illu, Loadable } from './ui'
import { BadgeCertifie } from './Certifie'
import {
  getFamille, getPresentationEnseignant, listConversations, listEnseignants, listMessages, listMissions, listMissionsAdmin,
  sendMessage, type Conversation, type Message, type Mission,
} from '../lib/backend'
import { useSession, type UserType } from '../lib/session'
import { avatarCompte, graineCompte, initialesDe } from '../lib/avatarEleve'
import { NOTIF_EVENT, type AppNotification } from '../lib/notifications'
import { errorMessage, useApi } from '../lib/useApi'
import './messages.css'

const MAX = 3000
const POLL_MS = 8000

// Personne affichée : nom + photo / avatar illustré (null → initiales sur couleur)
type Personne = { nom: string; avatar: string | null; graine: string }
// Élève d'un fil : sert aux mentions @Prénom et au choix de la mission concernée
type EleveFil = { id: number | null; prenom: string; matiere: string; missionId: number; convId: number }
// Fil affiché : UN fil par interlocuteur (famille ↔ enseignant), qui regroupe les conversations de toutes leurs missions
type Thread = {
  key: string
  convs: Conversation[]
  title: string
  subtitle: string
  famille: Personne
  prof: Personne
  eleves: EleveFil[]
  unread_count: number
  dernier: string
}
type MessageFil = Message & { eleve?: EleveFil }

// Pastille d'une personne, ou de l'équipe Kmertude
function Pastille({ p, size = 40, className = '' }: { p: Personne | 'equipe'; size?: number; className?: string }) {
  if (p === 'equipe') {
    return (
      <span className={`ms-av ms-av-team ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} aria-hidden="true">
        K<BadgeCertifie equipe size={Math.max(11, Math.round(size * 0.45))} className="ms-av-badge" />
      </span>
    )
  }
  return <EleveAvatar avatar={p.avatar} graine={p.graine} texte={initialesDe(p.nom)} size={size} className={`ms-av-img ${className}`} />
}
// En-tête et liste : l'interlocuteur ; pour l'admin, la famille avec l'enseignant en médaillon
function ThreadAvatar({ t, role, size = 40 }: { t: Thread; role: UserType; size?: number }) {
  if (role === 'administrateur') {
    return (
      <span className="ms-duo" style={{ width: size, height: size }}>
        <Pastille p={t.famille} size={size} />
        <Pastille p={t.prof} size={Math.round(size * 0.55)} className="ms-duo-sub" />
      </span>
    )
  }
  return <Pastille p={role === 'famille' ? t.prof : t.famille} size={size} />
}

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
  const people = new Map<string, Personne>()

  if (role === 'famille') {
    const ids = [...new Set(convs.map((c) => c.enseignant_id))]
    await Promise.all(ids.map(async (id) => {
      const p = await getPresentationEnseignant(id).catch(() => null)
      people.set(`e${id}`, { nom: p?.prenom ?? 'Votre enseignant', avatar: p?.avatar ?? null, graine: `e${id}` })
    }))
  } else {
    const ids = [...new Set(convs.map((c) => c.famille_id))]
    await Promise.all(ids.map(async (id) => {
      const f = await getFamille(id).catch(() => null)
      people.set(`f${id}`, { nom: f?.user.full_name ?? 'Famille', avatar: f ? avatarCompte(f.user) : null, graine: f ? graineCompte(f.user) : `f${id}` })
    }))
    if (role === 'administrateur') {
      for (const e of await listEnseignants().catch(() => [])) people.set(`e${e.id}`, { nom: e.user.full_name, avatar: avatarCompte(e.user), graine: graineCompte(e.user) })
    }
  }

  // Regroupement : une famille et un enseignant n'ont qu'un seul fil, quel que soit le nombre de missions
  const groupes = new Map<string, Thread>()
  for (const c of convs) {
    const key = `f${c.famille_id}-e${c.enseignant_id}`
    const m = byMission.get(c.mission_id)
    const prof = people.get(`e${c.enseignant_id}`) ?? { nom: 'Enseignant', avatar: null, graine: `e${c.enseignant_id}` }
    const famille = people.get(`f${c.famille_id}`) ?? { nom: 'Famille', avatar: null, graine: `f${c.famille_id}` }
    let g = groupes.get(key)
    if (!g) {
      const title = role === 'famille' ? prof.nom : role === 'enseignant' ? famille.nom : `${famille.nom} ↔ ${prof.nom}`
      g = { key, convs: [], title, subtitle: '', famille, prof, eleves: [], unread_count: 0, dernier: c.created_at }
      groupes.set(key, g)
    }
    g.convs.push(c)
    g.unread_count += c.unread_count
    const quand = c.dernier_message_at ?? c.created_at
    if (quand > g.dernier) g.dernier = quand
    g.eleves.push({ id: m?.beneficiaire_id ?? null, prenom: m?.beneficiaire?.prenom ?? `Mission #${c.mission_id}`, matiere: m?.matiere ?? '', missionId: c.mission_id, convId: c.id })
  }
  return [...groupes.values()].map((g) => {
    // La conversation la plus récente en premier : c'est la cible par défaut des nouveaux messages
    const ordre = new Map(g.convs.map((c) => [c.id, c.dernier_message_at ?? c.created_at]))
    g.eleves.sort((a, b) => (ordre.get(b.convId) ?? '').localeCompare(ordre.get(a.convId) ?? ''))
    g.subtitle = g.eleves.map((e) => [e.prenom, e.matiere].filter(Boolean).join(' · ')).join(' ; ')
    return g
  }).sort((a, b) => b.dernier.localeCompare(a.dernier))
}

// Lien vers le profil (suivi) d'un élève selon le rôle
const lienEleve = (role: UserType, id: number) =>
  role === 'administrateur' ? `/admin/beneficiaires/${id}` : role === 'enseignant' ? `/enseignant/progression/${id}` : `/client/progression?eleve=${id}`

// Texte d'un message : les @Prénom connus deviennent des liens vers le profil de l'élève
function Contenu({ texte, eleves, role }: { texte: string; eleves: EleveFil[]; role: UserType }) {
  const parts = texte.split(/(@[\p{L}][\p{L}'’-]*)/u)
  return (
    <>
      {parts.map((p, i) => {
        if (!p.startsWith('@')) return p
        const e = eleves.find((x) => x.prenom.toLowerCase() === p.slice(1).toLowerCase())
        if (!e) return p
        return e.id != null
          ? <Link key={i} to={lienEleve(role, e.id)} className="ms-mention" title={`Profil de ${e.prenom}`}>{p}</Link>
          : <span key={i} className="ms-mention">{p}</span>
      })}
    </>
  )
}

// Badge de l'équipe sur ses messages
const BadgeEquipe = () => <span className="ms-team-badge">Équipe Kmertude<BadgeCertifie equipe size={13} /></span>

function ThreadView({ thread, me, role, onBack, onActivity }: {
  thread: Thread
  me: number
  role: UserType
  onBack: () => void
  onActivity: () => void
}) {
  const ids = thread.convs.map((c) => c.id).join(',')
  // Messages de toutes les missions du fil, fusionnés par date ; chacun garde l'élève concerné
  const charger = useCallback(async (): Promise<MessageFil[]> => {
    const listes = await Promise.all(thread.convs.map(async (c) => {
      const eleve = thread.eleves.find((e) => e.convId === c.id)
      return (await listMessages(c.id)).map((m) => ({ ...m, eleve }))
    }))
    return listes.flat().sort((a, b) => a.date_envoi.localeCompare(b.date_envoi))
  // eslint-disable-next-line react-hooks/exhaustive-deps -- ids résume les conversations du fil
  }, [ids])
  const msgs = useApi(charger, [charger])
  // Mission visée par le prochain message (plusieurs élèves avec le même enseignant)
  const [cible, setCible] = useState<number>(thread.eleves[0]?.convId ?? thread.convs[0]!.id)
  const [mention, setMention] = useState<string | null>(null)
  const plusieurs = thread.eleves.length > 1
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { reload, setData } = msgs
  const count = msgs.data?.length ?? 0

  // Rafraîchissement périodique tant que l'onglet est visible
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void charger().then(setData).catch(() => null) }, POLL_MS)
    return () => window.clearInterval(t)
  }, [charger, setData])

  // Message reçu pour cette conversation (notification temps réel) → affichage immédiat
  useEffect(() => {
    const onNotif = (e: Event) => {
      const n = (e as CustomEvent<AppNotification>).detail
      if (n?.type === 'message' && thread.convs.some((c) => n.lien === `/messages?c=${c.id}`)) void charger().then(setData).catch(() => null)
    }
    window.addEventListener(NOTIF_EVENT, onNotif)
    return () => window.removeEventListener(NOTIF_EVENT, onNotif)
  }, [charger, setData, thread.convs])

  // Défilement vers le dernier message à chaque nouveau message
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [count])
  useEffect(() => { inputRef.current?.focus() }, [thread.key])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const contenu = text.trim()
    if (!contenu || busy) return
    setBusy(true)
    setErr('')
    try {
      // Une mention @Prénom envoie le message dans la mission de cet élève
      const mentionne = thread.eleves.find((x) => new RegExp(`@${x.prenom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(contenu))
      // …sauf si la mission choisie concerne déjà cet élève (même élève suivi dans deux matières)
      const choisi = thread.eleves.find((x) => x.convId === cible)
      const conv = mentionne && mentionne.prenom !== choisi?.prenom ? mentionne.convId : cible
      const m = await sendMessage(conv, contenu)
      setData((list) => [...(list ?? []), { ...m, eleve: thread.eleves.find((x) => x.convId === conv) }])
      setText('')
      onActivity()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }
  // Suggestions de mention : « @ » suivi du début d'un prénom
  const suggestions = mention == null ? [] : thread.eleves.filter((x, i, l) =>
    x.prenom.toLowerCase().startsWith(mention.toLowerCase()) && l.findIndex((y) => y.prenom === x.prenom) === i)
  const detecterMention = (valeur: string, curseur: number) => {
    const avant = valeur.slice(0, curseur)
    const m = /(?:^|\s)@([\p{L}'’-]*)$/u.exec(avant)
    setMention(m ? m[1]! : null)
  }
  const inserer = (e: EleveFil) => {
    const ta = inputRef.current
    const curseur = ta?.selectionStart ?? text.length
    const avant = text.slice(0, curseur).replace(/@([\p{L}'’-]*)$/u, `@${e.prenom} `)
    setText(avant + text.slice(curseur))
    setCible(e.convId)
    setMention(null)
    requestAnimationFrame(() => { ta?.focus(); ta?.setSelectionRange(avant.length, avant.length) })
  }
  // Entrée envoie (ou choisit la mention proposée), Maj+Entrée va à la ligne, Échap ferme les suggestions
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length > 0 && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); inserer(suggestions[0]!); return }
    if (e.key === 'Escape' && mention != null) { setMention(null); return }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() }
  }

  // Regroupement par jour, et par auteur pour les bulles consécutives
  const groups = useMemo(() => {
    const out: { day: string; items: (MessageFil & { first: boolean; last: boolean })[] }[] = []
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
        <ThreadAvatar t={thread} role={role} size={40} />
        <span className="ms-thread-id">
          <b>{thread.title}{role !== 'administrateur' && thread.convs.length > 1 ? <em className="ms-nb"> · {thread.convs.length} missions</em> : null}</b>
          <small>{thread.subtitle}</small>
        </span>
        <button type="button" className="ks-btn sm" onClick={reload} title="Actualiser">Actualiser</button>
      </header>

      <div className="ms-scroll" aria-live="polite">
        <Loadable loading={msgs.loading && !msgs.data} error={msgs.error} onRetry={reload}>
          {count === 0 ? (
            <div className="ms-empty">
              <Illu name="envoye" />
              <b>Démarrez la conversation</b>
              <p>{role === 'enseignant' ? 'Présentez-vous et proposez un créneau pour la première séance.' : role === 'famille' ? 'Posez vos questions à l’enseignant ou convenez d’un horaire.' : 'Les messages de cette mission apparaîtront ici.'}</p>
            </div>
          ) : groups.map((g) => (
            <div key={g.day} className="ms-day">
              <span className="ms-day-label">{g.day}</span>
              {g.items.map((m) => {
                const mine = m.sender_user_id === me
                const staff = m.sender_role === 'administrateur' && !mine
                const auteur = staff ? 'equipe' as const : m.sender_role === 'enseignant' ? thread.prof : thread.famille
                return (
                  <div key={m.id} className={`ms-msg ${mine ? 'mine' : 'theirs'} ${staff ? 'staff' : ''} ${m.first ? 'first' : ''} ${m.last ? 'last' : ''}`}>
                    {!mine && (m.last ? <Pastille p={auteur} size={28} className="ms-msg-av" /> : <span className="ms-msg-av" aria-hidden="true" />)}
                    {m.first && m.sender_role === 'administrateur' && <span className="ms-author"><BadgeEquipe /></span>}
                    {m.first && !mine && role === 'administrateur' && m.sender_role !== 'administrateur' && <span className="ms-author">{ROLE_LABEL[m.sender_role] ?? m.sender_role}</span>}
                    <p>
                      {plusieurs && m.eleve && m.first && <span className="ms-about">{m.eleve.prenom}{m.eleve.matiere ? ` · ${m.eleve.matiere}` : ''}</span>}
                      <Contenu texte={m.contenu} eleves={thread.eleves} role={role} />
                    </p>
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
        {plusieurs && (
          <div className="ms-cible">
            <span>À propos de</span>
            {thread.eleves.map((e) => (
              <button key={e.convId} type="button" className={cible === e.convId ? 'on' : ''} aria-pressed={cible === e.convId} onClick={() => setCible(e.convId)}>
                {e.prenom}{e.matiere ? ` · ${e.matiere}` : ''}
              </button>
            ))}
          </div>
        )}
        {suggestions.length > 0 && (
          <ul className="ms-suggest" role="listbox" aria-label="Mentionner un élève">
            {suggestions.map((e, i) => (
              <li key={e.convId} role="option" aria-selected={i === 0}>
                <button type="button" onMouseDown={(x) => { x.preventDefault(); inserer(e) }}>
                  <b>@{e.prenom}</b><small>{e.matiere}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="ms-compose-box">
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={MAX}
            onChange={(e) => {
              setText(e.target.value)
              detecterMention(e.target.value, e.target.selectionStart ?? e.target.value.length)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
            }}
            onKeyDown={onKey}
            placeholder={`Écrire à ${thread.title}… (@ pour citer un élève)`}
            aria-label="Votre message"
          />
          <button type="submit" className="ms-send" disabled={busy || !text.trim()} aria-label="Envoyer"><Icon name="send" size={18} /></button>
        </div>
        <small className="ms-hint">
          <span>Entrée pour envoyer · Maj + Entrée pour aller à la ligne · @ pour mentionner un élève</span>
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
  // ?c= : identifiant d'une conversation (notifications) ; ?mission= : depuis une fiche mission
  const current = all.find((t) => t.convs.some((c) => c.id === openId)) ?? (missionParam ? all.find((t) => t.convs.some((c) => c.mission_id === missionParam)) : undefined)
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
    setParams({ c: String(t.eleves[0]?.convId ?? t.convs[0]!.id) })
    // L'ouverture lit les messages, donc les marque comme lus
    setThreads((list) => list?.map((x) => (x.key === t.key ? { ...x, unread_count: 0, convs: x.convs.map((c) => ({ ...c, unread_count: 0 })) } : x)) ?? null)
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
            empty={shown.length === 0} illu={needle ? 'recherche' : 'messages'}
            emptyText={needle ? 'Aucune conversation trouvée.' : role === 'administrateur' ? 'Aucune conversation pour le moment.' : 'Une conversation s’ouvre automatiquement dès qu’une mission démarre.'}>
            <ul>
              {shown.map((t) => (
                <li key={t.key}>
                  <button type="button" className={`ms-item ${t.key === current?.key ? 'on' : ''} ${t.unread_count > 0 ? 'unread' : ''}`} onClick={() => open(t)}>
                    <ThreadAvatar t={t} role={role} size={44} />
                    <span className="ms-item-txt">
                      <span className="ms-item-top"><b>{t.title}</b><time>{quand(t.dernier)}</time></span>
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
          <ThreadView key={current.key} thread={current} me={session.user.id} role={role}
            onBack={() => setParams({})} onActivity={() => void loadThreads(role).then(setThreads).catch(() => null)} />
        ) : (
          <section className="ms-thread ms-placeholder">
            <div className="ms-empty">
              <Illu name="messages" />
              <b>Sélectionnez une conversation</b>
              <p>{role === 'enseignant'
                ? 'Un seul fil par famille, pour tous les élèves que vous suivez. Tapez @ pour citer un élève.'
                : role === 'famille'
                  ? 'Un seul fil par enseignant, pour tous vos enfants qu’il suit. Tapez @ pour citer un élève.'
                  : 'Un fil par famille et par enseignant, toutes missions confondues.'}</p>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  )
}
