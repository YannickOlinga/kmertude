import { useEffect, useState, type FormEvent } from 'react'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Bd, CarteAjout, Field, Illu, Loadable, Modal, Msg } from '../ui'
import { Icon } from '../icons'
import { dateFr } from '../../lib/backend'
import {
  CHATBOT_SERVEUR, chatbotAjouterSource, chatbotCreerFaq, chatbotFaqs, chatbotIndexerSource, chatbotIndexerTout, chatbotMarquerQuestion,
  chatbotModifierFaq, chatbotModifierReglages, chatbotModifierSource, chatbotPassages, chatbotQuestions, chatbotReglages,
  chatbotSources, chatbotStats, chatbotSupprimerFaq, chatbotSupprimerSource, chatbotTester,
  type ChatbotFaq, type ChatbotFaqSaisie, type ChatbotQuestion, type ChatbotReglages, type ChatbotSource, type ChatbotTest,
  type FiltreQuestions,
} from '../../lib/chatbot'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './admin-chatbot.css'

type Onglet = 'reglages' | 'sources' | 'faq' | 'questions' | 'tester'
const ONGLETS: [Onglet, string][] = [
  ['questions', 'Questions des visiteurs'], ['faq', 'Réponses (FAQ)'], ['sources', 'Sources et contenu'], ['reglages', 'Réglages'], ['tester', 'Tester'],
]
const INTERVALLES: [number, string][] = [[1, 'Toutes les heures'], [6, 'Toutes les 6 h'], [12, 'Toutes les 12 h'], [24, 'Une fois par jour'], [72, 'Tous les 3 jours'], [168, 'Une fois par semaine']]
const TYPE_REPONSE = {
  faq: { label: 'FAQ', tone: 'ok' as const },
  contenu: { label: 'Contenu du site', tone: undefined },
  ia: { label: 'Réponse IA', tone: 'ok' as const },
  accueil: { label: 'Politesse', tone: undefined },
  aucune: { label: 'Sans réponse', tone: 'wn' as const },
}

/* ---------- Réglages ---------- */

const MODELES: [string, string][] = [
  ['anthropic/claude-haiku-5.5', 'Claude Haiku 5.5 · rapide et économique (recommandé)'],
  ['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5 · plus fin, environ 20 fois plus cher'],
]

function Reglages({ r, onSaved }: { r: ChatbotReglages; onSaved: () => void }) {
  const [f, setF] = useState({ ...r, suggestionsTxt: r.suggestions.join('\n') })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }))
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMsg({})
    try {
      await chatbotModifierReglages({
        actif: f.actif, nom: f.nom.trim(), message_accueil: f.message_accueil.trim(), message_inconnu: f.message_inconnu.trim(),
        suggestions: f.suggestionsTxt.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 8),
        intervalle_heures: Number(f.intervalle_heures), seuil: Number(f.seuil), max_pages: Number(f.max_pages),
        ia_active: f.ia_active, ia_modele: f.ia_modele.trim(), ia_consignes: f.ia_consignes.trim(), ia_max_jour: Number(f.ia_max_jour),
      })
      setMsg({ ok: 'Réglages enregistrés.' })
      onSaved()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }
  return (
    <form className="ks-card acb-form" onSubmit={enregistrer}>
      <label className="acb-switch">
        <input type="checkbox" checked={f.actif} onChange={(e) => set('actif', e.target.checked)} />
        <span><b>Assistant visible sur le site</b><small>Décoché, la bulle disparaît pour tous les visiteurs.</small></span>
      </label>
      <div className="acb-grid">
        <Field label="Nom affiché" required><input className="ks-input" value={f.nom} maxLength={80} onChange={(e) => set('nom', e.target.value)} /></Field>
        <Field label="Relecture automatique du site">
          <select className="ks-input" value={f.intervalle_heures} onChange={(e) => set('intervalle_heures', Number(e.target.value))}>
            {INTERVALLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Message d’accueil" required>
        <textarea className="ks-input" rows={3} maxLength={1000} value={f.message_accueil} onChange={(e) => set('message_accueil', e.target.value)} />
      </Field>
      <Field label="Réponse quand rien n’est trouvé" required>
        <textarea className="ks-input" rows={3} maxLength={1000} value={f.message_inconnu} onChange={(e) => set('message_inconnu', e.target.value)} />
      </Field>
      <Field label="Questions suggérées (une par ligne, 8 au plus)">
        <textarea className="ks-input" rows={4} value={f.suggestionsTxt} onChange={(e) => set('suggestionsTxt', e.target.value)} />
      </Field>
      <fieldset className="acb-ia">
        <legend>Réponses rédigées par IA (OpenRouter)</legend>
        {r.ia_configuree ? (
          <p className={`acb-ia-etat ${r.ia_derniere_erreur ? 'er' : 'ok'}`}>
            {r.ia_derniere_erreur ? `Dernière erreur : ${r.ia_derniere_erreur}` : `Clé OpenRouter configurée · ${r.ia_reponses_jour} réponse${r.ia_reponses_jour > 1 ? 's' : ''} IA aujourd’hui`}
          </p>
        ) : (
          <p className="acb-ia-etat">Aucune clé OpenRouter sur le serveur : l’assistant répond avec la FAQ et les extraits du site. Ajoutez OPENROUTER_API_KEY dans la configuration du backend pour activer l’IA.</p>
        )}
        <label className="acb-switch">
          <input type="checkbox" checked={f.ia_active} onChange={(e) => set('ia_active', e.target.checked)} />
          <span><b>Laisser l’IA rédiger les réponses</b><small>Elle répond uniquement à partir du contenu du site et de la FAQ, et cite les pages utilisées. Vos réponses FAQ restent affichées telles quelles.</small></span>
        </label>
        <div className="acb-grid">
          <Field label="Modèle">
            <input className="ks-input" list="acb-modeles" value={f.ia_modele} maxLength={120} onChange={(e) => set('ia_modele', e.target.value)} />
            <datalist id="acb-modeles">
              {MODELES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </datalist>
          </Field>
          <Field label="Réponses IA par jour au plus">
            <input className="ks-input" type="number" min={0} max={100000} value={f.ia_max_jour} onChange={(e) => set('ia_max_jour', Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Consignes pour l’IA (facultatif)">
          <textarea className="ks-input" rows={3} maxLength={2000} value={f.ia_consignes} placeholder="Ex. Proposez toujours de faire une demande de cours. Vouvoyez le visiteur."
            onChange={(e) => set('ia_consignes', e.target.value)} />
        </Field>
        <p className="ks-mu ks-sm">Au-delà du plafond du jour, l’assistant revient à la recherche simple. Avec Claude Haiku 5.5, 1 000 réponses coûtent environ 0,30 $.</p>
      </fieldset>
      <details className="acb-avance">
        <summary>Réglages avancés</summary>
        <div className="acb-grid">
          <Field label="Exigence des réponses (seuil)">
            <input className="ks-input" type="number" min={0.1} max={20} step={0.1} value={f.seuil} onChange={(e) => set('seuil', Number(e.target.value))} />
          </Field>
          <Field label="Pages lues par source HTML">
            <input className="ks-input" type="number" min={1} max={200} value={f.max_pages} onChange={(e) => set('max_pages', Number(e.target.value))} />
          </Field>
        </div>
        <p className="ks-mu ks-sm">Un seuil plus haut donne des réponses plus sûres mais plus rares. Utilisez l’onglet « Tester » pour voir les scores.</p>
      </details>
      <Msg {...msg} />
      <div className="acb-foot">
        {r.updated_at && <small className="ks-mu">Modifié le {dateFr(r.updated_at, true)}</small>}
        <button type="submit" className="ks-btn p" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  )
}

/* ---------- Sources et contenu ---------- */

const STATUT_SOURCE = { ok: { label: 'À jour', tone: 'ok' as const }, erreur: { label: 'Erreur', tone: 'er' as const }, jamais: { label: 'Jamais lue', tone: 'wn' as const } }

function Contenu({ sources, sourceId, setSourceId }: { sources: ChatbotSource[]; sourceId: number | undefined; setSourceId: (n: number | undefined) => void }) {
  const [q, setQ] = useState('')
  const [rech, setRech] = useState('')
  const [page, setPage] = useState(0)
  const PAR = 20
  useEffect(() => { const t = window.setTimeout(() => { setRech(q.trim()); setPage(0) }, 300); return () => window.clearTimeout(t) }, [q])
  const data = useApi(() => chatbotPassages({ source_id: sourceId, q: rech || undefined, skip: page * PAR, limit: PAR }), [sourceId, rech, page])
  const total = data.data?.total ?? 0
  return (
    <section className="acb-contenu">
      <div className="ch-head"><h2>Contenu indexé {data.data && <span className="ad-count">{total}</span>}</h2></div>
      <div className="ad-tools">
        <input className="ks-input" type="search" placeholder="Rechercher dans le contenu lu…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher dans le contenu" />
        <select className="ks-input" value={sourceId ?? ''} onChange={(e) => { setSourceId(e.target.value ? Number(e.target.value) : undefined); setPage(0) }} aria-label="Source">
          <option value="">Toutes les sources</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.libelle || s.url}</option>)}
        </select>
      </div>
      <Loadable loading={data.loading && !data.data} error={data.error} onRetry={data.reload} empty={total === 0}
        emptyText={rech ? 'Aucun passage ne contient ce texte.' : 'Aucun contenu indexé : lancez une lecture des sources.'} illu={rech ? 'recherche' : 'lecture'}>
        <ul className="acb-passages">
          {data.data?.items.map((p) => (
            <li key={p.id} className="ks-card">
              <b>{p.titre || 'Sans titre'}{p.section && p.section !== p.titre ? ` · ${p.section}` : ''}</b>
              <small>{p.url}</small>
              <p>{p.contenu}</p>
            </li>
          ))}
        </ul>
        {total > PAR && (
          <div className="acb-pages">
            <button type="button" className="ks-btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Précédents</button>
            <span className="ks-mu ks-sm">{page * PAR + 1}–{Math.min(total, (page + 1) * PAR)} sur {total}</span>
            <button type="button" className="ks-btn sm" disabled={(page + 1) * PAR >= total} onClick={() => setPage(page + 1)}>Suivants →</button>
          </div>
        )}
      </Loadable>
    </section>
  )
}

function Sources({ onChange }: { onChange: () => void }) {
  const data = useApi(chatbotSources)
  const [url, setUrl] = useState('')
  const [libelle, setLibelle] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [sourceId, setSourceId] = useState<number | undefined>()
  const [version, setVersion] = useState(0)
  const sources = data.data ?? []

  const agir = async (cle: string, action: () => Promise<unknown>, ok: string) => {
    setBusy(cle)
    setMsg({})
    try { await action(); setMsg({ ok }); data.refresh(); setVersion((v) => v + 1); onChange() } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(null) }
  }
  const ajouter = (e: FormEvent) => {
    e.preventDefault()
    void agir('ajout', async () => {
      const s = await chatbotAjouterSource(url.trim(), libelle.trim() || undefined)
      setUrl(''); setLibelle('')
      await chatbotIndexerSource(s.id)
    }, 'Source ajoutée et lue.')
  }

  return (
    <>
      <div className="ch-head">
        <h2>Sources lues par l’assistant</h2>
        <button type="button" className="ks-btn sm" disabled={busy !== null || sources.length === 0}
          onClick={() => void agir('tout', chatbotIndexerTout, 'Toutes les sources ont été relues.')}>
          <Icon name="trend" size={14} /> {busy === 'tout' ? 'Lecture en cours…' : 'Tout relire maintenant'}
        </button>
      </div>
      <p className="ks-mu ks-sm acb-intro">
        Le site publie à chaque déploiement un export de toutes ses pages publiques (<code>chatbot/site.json</code>). L’assistant le relit automatiquement selon la fréquence choisie dans les réglages. Vous pouvez aussi ajouter d’autres pages web.
      </p>
      <Msg {...msg} />
      <Loadable loading={data.loading && !data.data} error={data.error} onRetry={data.reload} empty={sources.length === 0} emptyText="Aucune source." illu="lecture">
        <div className="acb-sources">
          {sources.map((s) => (
            <article key={s.id} className={`ks-card acb-source ${s.actif ? '' : 'off'}`}>
              <div className="acb-source-top">
                <span className="acb-source-txt">
                  <b>{s.libelle || s.url}</b>
                  {s.libelle && <a href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>}
                </span>
                <Bd s={s.actif ? STATUT_SOURCE[s.statut] : { label: 'Désactivée' }} />
              </div>
              <dl className="acb-source-meta">
                <div><dt>Dernière lecture</dt><dd>{s.derniere_indexation ? dateFr(s.derniere_indexation, true) : '—'}</dd></div>
                <div><dt>Pages</dt><dd>{s.nb_pages}</dd></div>
                <div><dt>Passages</dt><dd>{s.nb_passages}</dd></div>
              </dl>
              {s.erreur && <p className="ks-sm acb-err">{s.erreur}</p>}
              <div className="acb-source-acts">
                <button type="button" className="ks-btn sm" disabled={busy !== null} onClick={() => void agir(`i${s.id}`, () => chatbotIndexerSource(s.id), 'Source relue.')}>
                  {busy === `i${s.id}` ? 'Lecture…' : 'Relire'}
                </button>
                <button type="button" className="ks-btn sm" onClick={() => setSourceId(s.id)}>Voir le contenu</button>
                <button type="button" className="ks-btn sm" disabled={busy !== null}
                  onClick={() => void agir(`a${s.id}`, () => chatbotModifierSource(s.id, { actif: !s.actif }), s.actif ? 'Source désactivée.' : 'Source réactivée.')}>
                  {s.actif ? 'Désactiver' : 'Réactiver'}
                </button>
                <button type="button" className="ks-btn sm acb-danger" disabled={busy !== null}
                  onClick={() => { if (window.confirm(`Supprimer la source « ${s.libelle || s.url} » et tout son contenu indexé ?`)) void agir(`d${s.id}`, () => chatbotSupprimerSource(s.id), 'Source supprimée.') }}>
                  Supprimer
                </button>
              </div>
            </article>
          ))}
        </div>
      </Loadable>

      <form className="ks-card acb-ajout" onSubmit={ajouter}>
        <b>Ajouter une source</b>
        <div className="acb-grid">
          <Field label="Adresse (page web ou export .json)" required>
            <input className="ks-input" type="url" required placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <Field label="Nom (facultatif)"><input className="ks-input" maxLength={120} value={libelle} onChange={(e) => setLibelle(e.target.value)} /></Field>
        </div>
        <small className="ks-mu">Pour une page web, l’assistant lit aussi les pages liées du même site, dans la limite fixée dans les réglages.</small>
        <button type="submit" className="ks-btn p" disabled={busy !== null || !/^https?:\/\/.+/.test(url.trim())}>{busy === 'ajout' ? 'Lecture…' : 'Ajouter et lire'}</button>
      </form>

      <Contenu key={version} sources={sources} sourceId={sourceId} setSourceId={setSourceId} />
    </>
  )
}

/* ---------- FAQ ---------- */

const FAQ_VIDE: ChatbotFaqSaisie = { question: '', reponse: '', mots_cles: '', lien: '', actif: true }

function FaqForm({ initial, onClose, onSaved }: { initial: ChatbotFaqSaisie & { id?: number }; onClose: () => void; onSaved: (f: ChatbotFaq) => void }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = <K extends keyof ChatbotFaqSaisie>(k: K, v: ChatbotFaqSaisie[K]) => setF((x) => ({ ...x, [k]: v }))
  const valide = f.question.trim().length >= 3 && f.reponse.trim().length >= 2
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    const data = { question: f.question.trim(), reponse: f.reponse.trim(), mots_cles: f.mots_cles?.trim() || null, lien: f.lien?.trim() || null, actif: f.actif }
    try { onSaved(f.id ? await chatbotModifierFaq(f.id, data) : await chatbotCreerFaq(data)) } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  return (
    <Modal title={f.id ? 'Modifier la réponse' : 'Nouvelle réponse'} onClose={onClose}>
      <form className="acb-form" onSubmit={enregistrer}>
        <Field label="Question" required><input className="ks-input" maxLength={300} value={f.question} onChange={(e) => set('question', e.target.value)} placeholder="Ex. Comment se passe le paiement ?" /></Field>
        <Field label="Réponse" required><textarea className="ks-input" rows={5} maxLength={4000} value={f.reponse} onChange={(e) => set('reponse', e.target.value)} /></Field>
        <Field label="Autres mots que les visiteurs peuvent utiliser">
          <input className="ks-input" maxLength={500} value={f.mots_cles ?? ''} onChange={(e) => set('mots_cles', e.target.value)} placeholder="Ex. payer, tarif, Mobile Money, facture" />
        </Field>
        <Field label="Page du site à proposer (facultatif)">
          <input className="ks-input" maxLength={300} value={f.lien ?? ''} onChange={(e) => set('lien', e.target.value)} placeholder="/demande ou https://…" />
        </Field>
        <label className="ks-check"><input type="checkbox" checked={f.actif} onChange={(e) => set('actif', e.target.checked)} /> Réponse active</label>
        <Msg error={err} />
        <div className="acb-foot">
          <button type="button" className="ks-btn" onClick={onClose}>Annuler</button>
          <button type="submit" className="ks-btn p" disabled={busy || !valide}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Faq({ onChange }: { onChange: () => void }) {
  const data = useApi(chatbotFaqs)
  const [edition, setEdition] = useState<(ChatbotFaqSaisie & { id?: number }) | null>(null)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const liste = (data.data ?? []).filter((f) => !q.trim() || norm(`${f.question} ${f.reponse} ${f.mots_cles ?? ''}`).includes(norm(q.trim())))
  const supprimer = async (f: ChatbotFaq) => {
    if (!window.confirm(`Supprimer la réponse « ${f.question} » ?`)) return
    try { await chatbotSupprimerFaq(f.id); data.refresh(); onChange() } catch (x) { setErr(errorMessage(x)) }
  }
  return (
    <>
      <div className="ch-head">
        <h2>Réponses rédigées {data.data && <span className="ad-count">{data.data.length}</span>}</h2>
      </div>
      <p className="ks-mu ks-sm acb-intro">Prioritaires sur le contenu lu sur le site : idéal pour les questions fréquentes, les tarifs, les délais ou tout ce qui n’est pas écrit sur les pages.</p>
      {(data.data?.length ?? 0) > 5 && (
        <div className="ad-tools"><input className="ks-input" type="search" placeholder="Rechercher une réponse…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une réponse" /></div>
      )}
      <Msg error={err} />
      <Loadable loading={data.loading && !data.data} error={data.error} onRetry={data.reload}>
        {q && liste.length === 0 && <p className="ks-mu ks-sm">Aucune réponse ne correspond.</p>}
        <ul className="ks-cards acb-faq">
          <li><CarteAjout titre="Nouvelle réponse" texte="Une question fréquente et la réponse que l’assistant doit donner" onClick={() => setEdition({ ...FAQ_VIDE })} /></li>
          {liste.map((f) => (
            <li key={f.id} className={`ks-card ks-tile ${f.actif ? '' : 'off'}`}>
              <div className="acb-faq-top">
                <b>{f.question}</b>
                {!f.actif && <Bd s={{ label: 'Inactive' }} />}
              </div>
              <p>{f.reponse}</p>
              <div className="acb-faq-meta">
                {f.mots_cles && <span>Mots : {f.mots_cles}</span>}
                {f.lien && <span>Lien : {f.lien}</span>}
                <span>Utilisée {f.nb_utilisations} fois</span>
              </div>
              <div className="acb-source-acts ks-tile-acts">
                <button type="button" className="ks-btn sm" onClick={() => setEdition({ ...f })}>Modifier</button>
                <button type="button" className="ks-btn sm" onClick={() => void chatbotModifierFaq(f.id, { actif: !f.actif }).then(() => { data.refresh(); onChange() }).catch((x) => setErr(errorMessage(x)))}>
                  {f.actif ? 'Désactiver' : 'Activer'}
                </button>
                <button type="button" className="ks-btn sm acb-danger" onClick={() => void supprimer(f)}>Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      </Loadable>
      {edition && <FaqForm initial={edition} onClose={() => setEdition(null)} onSaved={() => { setEdition(null); data.refresh(); onChange() }} />}
    </>
  )
}

/* ---------- Questions des visiteurs ---------- */

const FILTRES: [FiltreQuestions, string][] = [['sans_reponse', 'Sans réponse'], ['negatives', 'Avis négatifs'], ['toutes', 'Toutes']]

function Questions({ onChange }: { onChange: () => void }) {
  const [filtre, setFiltre] = useState<FiltreQuestions>('sans_reponse')
  const [page, setPage] = useState(0)
  const PAR = 30
  const data = useApi(() => chatbotQuestions(filtre, page * PAR, PAR), [filtre, page])
  const [reponse, setReponse] = useState<ChatbotQuestion | null>(null)
  const [err, setErr] = useState('')
  const total = data.data?.total ?? 0
  const marquer = async (q: ChatbotQuestion, traitee: boolean) => {
    try { await chatbotMarquerQuestion(q.id, traitee); data.refresh(); onChange() } catch (x) { setErr(errorMessage(x)) }
  }
  return (
    <>
      <div className="ad-seg" role="tablist">
        {FILTRES.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={filtre === k} className={filtre === k ? 'on' : ''} onClick={() => { setFiltre(k); setPage(0) }}>{l}</button>
        ))}
      </div>
      <p className="ks-mu ks-sm acb-intro">
        {filtre === 'toutes' ? 'Toutes les questions posées, sans compte ni adresse : seul le texte est conservé.'
          : 'Questions à traiter : rédigez une réponse pour qu’elle soit trouvée la prochaine fois, ou marquez-la comme traitée.'}
      </p>
      <Msg error={err} />
      <Loadable loading={data.loading && !data.data} error={data.error} onRetry={data.reload} empty={total === 0}
        emptyText={filtre === 'toutes' ? 'Aucune question posée pour l’instant.' : 'Rien à traiter : toutes les questions ont trouvé une réponse.'} illu={filtre === 'toutes' ? 'messages' : 'termine'}>
        <ul className="acb-questions">
          {data.data?.items.map((q) => (
            <li key={q.id} className={`ks-card ${q.traitee ? 'off' : ''}`}>
              <div className="acb-q-txt">
                <b>{q.question}</b>
                <small>{dateFr(q.created_at, true)}{q.langue ? ` · ${q.langue.toUpperCase()}` : ''} · score {q.score.toFixed(1)}</small>
              </div>
              <div className="acb-q-tags">
                <Bd s={TYPE_REPONSE[q.type_reponse]} />
                {q.utile === true && <Bd s={{ label: 'Utile', tone: 'ok' }} />}
                {q.utile === false && <Bd s={{ label: 'Pas utile', tone: 'er' }} />}
                {q.traitee && <Bd s={{ label: 'Traitée' }} />}
              </div>
              <div className="acb-source-acts">
                <button type="button" className="ks-btn sm p" onClick={() => setReponse(q)}>Rédiger une réponse</button>
                <button type="button" className="ks-btn sm" onClick={() => void marquer(q, !q.traitee)}>{q.traitee ? 'Remettre à traiter' : 'Marquer traitée'}</button>
              </div>
            </li>
          ))}
        </ul>
        {total > PAR && (
          <div className="acb-pages">
            <button type="button" className="ks-btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Plus récentes</button>
            <span className="ks-mu ks-sm">{page * PAR + 1}–{Math.min(total, (page + 1) * PAR)} sur {total}</span>
            <button type="button" className="ks-btn sm" disabled={(page + 1) * PAR >= total} onClick={() => setPage(page + 1)}>Plus anciennes →</button>
          </div>
        )}
      </Loadable>
      {reponse && (
        <FaqForm initial={{ ...FAQ_VIDE, question: reponse.question }} onClose={() => setReponse(null)}
          onSaved={() => { void marquer(reponse, true); setReponse(null) }} />
      )}
    </>
  )
}

/* ---------- Tester ---------- */

function Tester() {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<ChatbotTest | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const lancer = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try { setRes(await chatbotTester(q.trim())) } catch (x) { setErr(errorMessage(x)) } finally { setBusy(false) }
  }
  return (
    <>
      <form className="ks-card acb-test" onSubmit={lancer}>
        <Field label="Question à essayer (non enregistrée dans le journal)">
          <input className="ks-input" value={q} maxLength={300} onChange={(e) => setQ(e.target.value)} placeholder="Ex. Comment devenir enseignant ?" />
        </Field>
        <button type="submit" className="ks-btn p" disabled={busy || q.trim().length < 2}>{busy ? 'Recherche…' : 'Tester'}</button>
      </form>
      <Msg error={err} />
      {res && (
        <section className="ks-card acb-test-res">
          <div className="acb-faq-top">
            <Bd s={TYPE_REPONSE[res.type]} />
            <small className="ks-mu">Score {res.score.toFixed(2)} · seuil {res.seuil}</small>
          </div>
          {res.reponse && <p>{res.reponse}</p>}
          {res.reponse_ia && (
            <div className="acb-test-ia">
              <small>Réponse rédigée par l’IA</small>
              <p>{res.reponse_ia}</p>
            </div>
          )}
          {res.erreur_ia && <p className="acb-err">IA indisponible : {res.erreur_ia}</p>}
          {res.resultats.map((r) => (
            <div key={`${r.url}-${r.section}`} className="acb-test-item">
              <b>{r.section && r.section !== r.titre ? `${r.titre} · ${r.section}` : r.titre}</b>
              <small>{r.url}</small>
              <span>{r.extrait}</span>
            </div>
          ))}
          {res.candidats.length > 0 && (
            <>
              <h3 className="acb-h3">Meilleurs candidats</h3>
              <table className="acb-cands">
                <thead><tr><th>Type</th><th>Titre</th><th>Score</th></tr></thead>
                <tbody>
                  {res.candidats.map((c, i) => (
                    <tr key={i} className={c.score >= res.seuil ? 'ok' : ''}>
                      <td>{c.type === 'faq' ? 'FAQ' : 'Passage'}</td><td>{c.titre}</td><td>{c.score.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}
    </>
  )
}

/* ---------- Page ---------- */

function NonInstalle() {
  return (
    <div className="ks-card cp-empty">
      <Illu name="enseignement" />
      <b>Module pas encore installé sur le serveur</b>
      <p className="ks-mu ks-sm">L’assistant fonctionne déjà sur le site : il cherche directement dans le contenu des pages. Cette console (réponses rédigées, IA, journal des questions) s’activera après la mise à jour du backend, avec VITE_CHATBOT_API=true dans la configuration du site.</p>
    </div>
  )
}

export default function AdminChatbot() {
  if (!CHATBOT_SERVEUR) {
    return (
      <AppShell>
        <PageHero eyebrow="Back-office" title="Chatbot" text="L’assistant du site répond aux visiteurs à partir du contenu public du site et de vos réponses rédigées." />
        <NonInstalle />
      </AppShell>
    )
  }
  return <Console />
}

function Console() {
  const [onglet, setOnglet] = useState<Onglet>('questions')
  const reglages = useApi(chatbotReglages)
  const stats = useApi(chatbotStats)
  const indisponible = reglages.errorStatus === 404 || reglages.errorStatus === 405
  const s = stats.data

  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Chatbot" text="L’assistant du site répond aux visiteurs à partir du contenu public du site et de vos réponses rédigées." />

      {indisponible ? <NonInstalle /> : (
        <>
          {reglages.data && (
            <p className={`acb-etat ${reglages.data.actif ? 'on' : ''}`}>
              <i aria-hidden="true" /> {reglages.data.actif ? 'Assistant en ligne sur le site' : 'Assistant désactivé : la bulle est masquée'}
            </p>
          )}
          <div className="ad-sums acb-sums">
            <div className="ad-sum"><span>Questions (30 j)</span><p><b>{s?.questions_30j ?? '…'}</b></p></div>
            <div className="ad-sum"><span>Taux de réponse</span><p><b>{s?.taux_reponse ?? '—'}</b>{s?.taux_reponse != null && <small>%</small>}</p><small>{s ? `${s.sans_reponse_30j} sans réponse` : ''}</small></div>
            <div className="ad-sum"><span>Avis des visiteurs</span><p><b>{s ? s.avis_positifs_30j : '…'}</b><small>utiles</small></p><small>{s ? `${s.avis_negatifs_30j} pas utiles` : ''}</small></div>
            <div className={`ad-sum ${s && s.a_traiter > 0 ? 'wn' : ''}`}><span>À traiter</span><p><b>{s?.a_traiter ?? '…'}</b></p><small>{s ? `${s.passages} passage${s.passages > 1 ? 's' : ''} · ${s.faq} réponse${s.faq > 1 ? 's' : ''}` : ''}</small></div>
          </div>

          <div className="ad-seg" role="tablist">
            {ONGLETS.map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={onglet === k} className={onglet === k ? 'on' : ''} onClick={() => setOnglet(k)}>
                {l}{k === 'questions' && s && s.a_traiter > 0 && <span>{s.a_traiter}</span>}
              </button>
            ))}
          </div>

          <div className="acb-body">
            {onglet === 'reglages' && (
              <Loadable loading={reglages.loading && !reglages.data} error={reglages.error} onRetry={reglages.reload}>
                {reglages.data && <Reglages key={reglages.data.updated_at ?? ''} r={reglages.data} onSaved={() => reglages.refresh()} />}
              </Loadable>
            )}
            {onglet === 'sources' && <Sources onChange={() => stats.refresh()} />}
            {onglet === 'faq' && <Faq onChange={() => stats.refresh()} />}
            {onglet === 'questions' && <Questions onChange={() => stats.refresh()} />}
            {onglet === 'tester' && <Tester />}
          </div>
        </>
      )}
    </AppShell>
  )
}
