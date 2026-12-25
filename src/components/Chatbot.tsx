import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '../app/icons'
import { useLang } from '../lib/i18n'
import { CHATBOT_SERVEUR, chatbotAvis, chatbotConfig, chatbotDemander, type ChatbotConfig, type ChatbotReponse } from '../lib/chatbot'
import { CONFIG_LOCALE, repondreLocal } from '../lib/chatbotLocal'
import './chatbot.css'

// Assistant du site : répond à partir du contenu public (pages du site, FAQ de l'équipe).
// Si le serveur ne propose pas encore le chatbot, il cherche directement dans l'export
// du site (chatbot/site.json) depuis le navigateur. Masqué si l'admin l'a désactivé.
type Message =
  | { de: 'moi'; texte: string }
  | { de: 'bot'; texte: string; rep?: ChatbotReponse; avis?: boolean }

const CLE = 'km:chatbot'
const TELEPHONE = '+237622244994'

function charger(): Message[] {
  try { return JSON.parse(sessionStorage.getItem(CLE) ?? '[]') as Message[] } catch { return [] }
}

function Lien({ url, children, className }: { url: string; children: React.ReactNode; className?: string }) {
  if (/^https?:\/\//.test(url)) return <a href={url} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
  return <Link to={url.startsWith('/') ? url : `/${url}`} className={className}>{children}</Link>
}

// Questions proposées discrètement : quelques idées, jamais imposées
function Idees({ liste, choisir }: { liste: string[]; choisir: (s: string) => void }) {
  if (!liste.length) return null
  return (
    <div className="kb-sugg" role="group" aria-label="Quelques idées de questions">
      <small>Quelques idées</small>
      {liste.map((s) => <button key={s} type="button" onClick={() => choisir(s)}>{s}</button>)}
    </div>
  )
}

export default function Chatbot() {
  const { pathname } = useLocation()
  const [lang] = useLang()
  const [config, setConfig] = useState<ChatbotConfig | null>(CHATBOT_SERVEUR ? null : CONFIG_LOCALE)
  const [local, setLocal] = useState(!CHATBOT_SERVEUR)
  const [ouvert, setOuvert] = useState(false)
  const [messages, setMessages] = useState<Message[]>(charger)
  const [saisie, setSaisie] = useState('')
  const [attente, setAttente] = useState(false)
  const fil = useRef<HTMLDivElement>(null)
  const champ = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let vivant = true
    if (!CHATBOT_SERVEUR) return
    chatbotConfig()
      .then((c) => { if (vivant && c?.actif) setConfig(c) })
      .catch(() => { if (vivant) { setLocal(true); setConfig(CONFIG_LOCALE) } })
    return () => { vivant = false }
  }, [])
  useEffect(() => { try { sessionStorage.setItem(CLE, JSON.stringify(messages.slice(-40))) } catch { /* stockage plein */ } }, [messages])
  // Défilement : on montre la dernière question en haut du fil, pour lire la réponse
  // depuis son début (la première carte est la plus pertinente), sinon on va en bas.
  useEffect(() => {
    const el = fil.current
    if (!el) return
    const questions = el.querySelectorAll<HTMLElement>('.kb-msg.moi')
    const derniere = questions[questions.length - 1]
    const top = derniere && !attente ? el.scrollTop + derniere.getBoundingClientRect().top - el.getBoundingClientRect().top - 8 : el.scrollHeight
    el.scrollTo({ top, behavior: 'smooth' })
  }, [messages, attente, ouvert])
  useEffect(() => {
    if (!ouvert) return
    champ.current?.focus()
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [ouvert])

  // Ouverture depuis la page (bouton « Envoyer un message ») : l'événement est annulé quand l'assistant le prend en charge
  const disponible = Boolean(config)
  useEffect(() => {
    if (!disponible) return
    const ouvrir = (e: Event) => { e.preventDefault(); setOuvert(true) }
    window.addEventListener('km:assistant', ouvrir)
    return () => window.removeEventListener('km:assistant', ouvrir)
  }, [disponible])

  // Back-office : l'admin teste le bot depuis sa page dédiée
  // Pas de chat dans les espaces connectés (famille, enseignant, admin, profil)
  if (!config || /^\/(admin|client|enseignant|profil)(\/|$)/.test(pathname)) return null

  const demander = async (question: string) => {
    const q = question.trim()
    if (q.length < 2 || attente) return
    setSaisie('')
    setMessages((m) => [...m, { de: 'moi', texte: q }])
    setAttente(true)
    try {
      const rep = local ? await repondreLocal(q) : await chatbotDemander(q, lang)
      setMessages((m) => [...m, { de: 'bot', texte: rep.reponse, rep }])
    } catch (e) {
      const trop = (e as { status?: number }).status === 429
      setMessages((m) => [...m, { de: 'bot', texte: trop ? 'Vous posez beaucoup de questions : patientez une minute.' : 'Je n’arrive pas à répondre pour le moment. Réessayez dans un instant.' }])
    } finally {
      setAttente(false)
    }
  }
  const envoyer = (e: FormEvent) => { e.preventDefault(); void demander(saisie) }
  const noter = (i: number, utile: boolean) => {
    const m = messages[i]
    if (m.de !== 'bot' || !m.rep || m.rep.id < 0 || m.avis !== undefined) return
    setMessages((l) => l.map((x, j) => (j === i ? { ...x, avis: utile } : x)))
    void chatbotAvis(m.rep.id, utile).catch(() => null)
  }

  return (
    <div className={`kb ${ouvert ? 'open' : ''}`}>
      {ouvert && (
        <section className="kb-panel" role="dialog" aria-label={config.nom}>
          <header className="kb-head">
            <span className="kb-avatar" aria-hidden="true"><Icon name="assistant" size={20} /></span>
            <span className="kb-head-txt">
              <b>{config.nom}</b>
              <small>Réponses tirées du site Skillway</small>
            </span>
            {messages.length > 0 && (
              <button type="button" className="kb-reset" onClick={() => setMessages([])} title="Effacer la conversation">Effacer</button>
            )}
            <button type="button" className="kb-x" onClick={() => setOuvert(false)} aria-label="Fermer l’assistant"><Icon name="x" size={18} /></button>
          </header>

          <div className="kb-fil" ref={fil} aria-live="polite">
            <div className="kb-msg bot"><p>{config.message_accueil}</p></div>
            {messages.length === 0 && <Idees liste={config.suggestions.slice(0, 3)} choisir={(s) => void demander(s)} />}
            {messages.map((m, i) => m.de === 'moi' ? (
              <div key={i} className="kb-msg moi"><p>{m.texte}</p></div>
            ) : (
              <div key={i} className={`kb-msg bot ${m.rep?.type ?? ''}`}>
                <p>{m.texte}</p>
                {m.rep?.type === 'ia' && m.rep.resultats.length > 0 && <small className="kb-sources">Sources</small>}
                {m.rep?.lien && <Lien url={m.rep.lien} className="kb-lien">Voir la page <Icon name="arrow" size={14} /></Lien>}
                {m.rep?.resultats.map((r) => (
                  <Lien key={`${r.url}-${r.section}`} url={r.url} className="kb-res">
                    <b>{r.section && r.section !== r.titre ? `${r.titre} · ${r.section}` : r.titre}</b>
                    <span>{r.extrait}</span>
                    <small>Ouvrir la page <Icon name="arrow" size={12} /></small>
                  </Lien>
                ))}
                {i === messages.length - 1 && <Idees liste={m.rep?.suggestions ?? []} choisir={(s) => void demander(s)} />}
                {m.rep?.type === 'aucune' && !m.rep.suggestions?.length && (
                  <div className="kb-actions">
                    <a href={`tel:${TELEPHONE}`} className="kb-act"><Icon name="phone" size={14} /> Appeler un conseiller</a>
                    <Link to="/demande" className="kb-act">Demander un cours</Link>
                  </div>
                )}
                {m.rep && m.rep.type !== 'aucune' && m.rep.type !== 'accueil' && m.rep.id >= 0 && (
                  m.avis === undefined ? (
                    <div className="kb-avis">
                      <span>Cette réponse vous aide ?</span>
                      <button type="button" onClick={() => noter(i, true)}>Oui</button>
                      <button type="button" onClick={() => noter(i, false)}>Non</button>
                    </div>
                  ) : <div className="kb-avis done">{m.avis ? 'Merci !' : 'Merci, nous allons améliorer cette réponse.'}</div>
                )}
              </div>
            ))}
            {attente && <div className="kb-msg bot kb-typing" aria-label="Recherche en cours"><i /><i /><i /></div>}
          </div>

          <form className="kb-form" onSubmit={envoyer}>
            <input ref={champ} value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={300}
              placeholder="Posez votre question…" aria-label="Votre question" autoComplete="off" />
            <button type="submit" disabled={saisie.trim().length < 2 || attente} aria-label="Envoyer"><Icon name="send" size={18} /></button>
          </form>
        </section>
      )}
      <button type="button" className="kb-fab" onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert} aria-label={ouvert ? 'Fermer l’assistant' : 'Ouvrir l’assistant'}>
        <Icon name={ouvert ? 'x' : 'chat'} size={24} />
      </button>
    </div>
  )
}
