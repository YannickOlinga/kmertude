import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../AppShell'
import PageHero from '../PageHero'
import { Icon } from '../icons'
import { Bd, CarteAjout, Field, Loadable, Msg } from '../ui'
import TexteArticle from '../../components/TexteArticle'
import {
  adminCreerArticle, adminLireArticle, adminListerArticles, adminModifierArticle, adminSupprimerArticle, dateArticle, imageArticle,
  type ArticleResume, type ArticleSaisie,
} from '../../lib/blog'
import { errorMessage, useApi } from '../../lib/useApi'
import '../space.css'
import '../history.css'
import './admin.css'
import './admin-blog.css'
import '../../pages/blog/blog.css'

// /admin/blog — rédiger, publier, dépublier et supprimer les articles du blog public (/blog)
const VIDE: ArticleSaisie = { titre: '', slug: '', extrait: '', contenu: '', image_url: null, categorie: null, auteur: 'Équipe Kmertude', tags: [], publie: false }
// Photos du site proposées comme image de couverture
const PHOTOS = ['etudiante-campus', 'etudiante', 'c', 'd', 'g', 'h', 'k', 'n', 'w', 'z', 'a', 'e'].map((p) => `/img/${p}-800.webp`)
const AIDE = '## Titre de partie\n### Sous-titre\n**gras**  *italique*\n- élément de liste\n1. liste numérotée\n> citation\n[texte du lien](https://…)'

type Edition = { id: number | null; f: ArticleSaisie; tags: string }

function Editeur({ ed, categories, onClose, onSaved }: { ed: Edition; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<ArticleSaisie>(ed.f)
  const [tags, setTags] = useState(ed.tags)
  const [apercu, setApercu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const set = <K extends keyof ArticleSaisie>(k: K, v: ArticleSaisie[K]) => setF((x) => ({ ...x, [k]: v }))

  const enregistrer = async (publie: boolean) => {
    if (f.titre.trim().length < 3) { setMsg({ error: 'Le titre doit contenir au moins 3 caractères.' }); return }
    if (publie && f.contenu.trim().length < 50) { setMsg({ error: 'Rédigez au moins quelques phrases avant de publier.' }); return }
    const data: ArticleSaisie = {
      ...f, publie,
      slug: f.slug?.trim() || null,
      categorie: f.categorie?.trim() || null,
      auteur: f.auteur?.trim() || null,
      image_url: f.image_url?.trim() || null,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
    }
    setBusy(true); setMsg({})
    try {
      if (ed.id == null) await adminCreerArticle(data)
      else await adminModifierArticle(ed.id, data)
      onSaved()
    } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }

  const img = imageArticle(f.image_url)
  return (
    <section className="ks-card ab-edit" aria-label={ed.id == null ? 'Nouvel article' : 'Modifier l’article'}>
      <div className="ks-sp">
        <h2 className="ab-h">{ed.id == null ? 'Nouvel article' : 'Modifier l’article'}</h2>
        <button type="button" className="ks-btn sm" onClick={onClose}>← Retour à la liste</button>
      </div>

      <div className="ab-grid">
        <div className="ab-col">
          <Field label="Titre" required><input value={f.titre} maxLength={200} onChange={(e) => set('titre', e.target.value)} placeholder="Ex. 5 conseils pour réviser le BEPC" /></Field>
          <Field label="Résumé (affiché dans la liste)">
            <textarea rows={2} maxLength={600} value={f.extrait} onChange={(e) => set('extrait', e.target.value)} placeholder="Une ou deux phrases qui donnent envie de lire." />
          </Field>
          <div className="ab-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!apercu} className={!apercu ? 'on' : ''} onClick={() => setApercu(false)}>Rédaction</button>
            <button type="button" role="tab" aria-selected={apercu} className={apercu ? 'on' : ''} onClick={() => setApercu(true)}>Aperçu</button>
          </div>
          {apercu ? (
            <div className="ab-apercu bl-texte">{f.contenu.trim() ? <TexteArticle texte={f.contenu} /> : <p className="ks-mu">Rien à afficher pour l’instant.</p>}</div>
          ) : (
            <textarea className="ab-contenu" rows={18} value={f.contenu} onChange={(e) => set('contenu', e.target.value)} aria-label="Contenu de l’article"
              placeholder={'Rédigez votre article ici.\n\nMise en forme :\n' + AIDE} />
          )}
          <p className="ks-sm ks-mu ab-aide">Mise en forme : « ## » titre, « - » liste, « **gras** », « *italique* », « [lien](https://…) ». Une ligne vide entre deux paragraphes.</p>
        </div>

        <div className="ab-col">
          <Field label="Catégorie">
            <input list="ab-cats" value={f.categorie ?? ''} maxLength={80} onChange={(e) => set('categorie', e.target.value)} placeholder="Ex. Méthodologie, Examens…" />
            <datalist id="ab-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Auteur"><input value={f.auteur ?? ''} maxLength={120} onChange={(e) => set('auteur', e.target.value)} /></Field>
          <Field label="Mots-clés (séparés par des virgules)"><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="BEPC, révisions, maths" /></Field>
          <Field label="Adresse de l’article">
            <input value={f.slug ?? ''} maxLength={220} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="Générée à partir du titre" />
          </Field>
          <Field label="Image de couverture (URL)">
            <input value={f.image_url ?? ''} maxLength={500} onChange={(e) => set('image_url', e.target.value)} placeholder="https://… ou choisissez une photo ci-dessous" />
          </Field>
          <div className="ab-photos" role="radiogroup" aria-label="Photos du site">
            {PHOTOS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={f.image_url === p} className={f.image_url === p ? 'on' : ''} onClick={() => set('image_url', f.image_url === p ? null : p)}>
                <img src={imageArticle(p)!} alt="" loading="lazy" />
              </button>
            ))}
          </div>
          {img && <img className="ab-cover" src={img} alt="Aperçu de la couverture" />}
        </div>
      </div>

      <Msg {...msg} />
      <div className="ks-row ab-acts">
        {ed.f.publie
          ? <button type="button" className="ks-btn" disabled={busy} onClick={() => void enregistrer(false)}>Dépublier (brouillon)</button>
          : <button type="button" className="ks-btn" disabled={busy} onClick={() => void enregistrer(false)}>Enregistrer le brouillon</button>}
        <button type="button" className="ks-btn p" disabled={busy} onClick={() => void enregistrer(true)}>
          <Icon name="send" size={16} /> {ed.f.publie ? 'Enregistrer et garder en ligne' : 'Publier'}
        </button>
      </div>
    </section>
  )
}

type Periode = '' | '7' | '30' | '90' | 'ancien'
type Tri = 'recent' | 'ancien' | 'modifie' | 'az' | 'za' | 'court' | 'long'
type Image = '' | 'avec' | 'sans'
type Duree = '' | 'court' | 'moyen' | 'long'
const PERIODES: [Periode, string][] = [['', 'Toutes les dates'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '3 derniers mois'], ['ancien', 'Plus de 3 mois']]
const TRIS: [Tri, string][] = [['recent', 'Plus récents'], ['ancien', 'Plus anciens'], ['modifie', 'Modifiés récemment'], ['az', 'Titre A → Z'], ['za', 'Titre Z → A'], ['court', 'Lecture la plus courte'], ['long', 'Lecture la plus longue']]
const DUREES: [Duree, string][] = [['', 'Toutes les durées'], ['court', 'Moins de 3 min'], ['moyen', '3 à 6 min'], ['long', 'Plus de 6 min']]
const dateRef = (a: ArticleResume) => a.date_publication ?? a.updated_at
const JOUR = 86_400_000

function Console() {
  const data = useApi(() => adminListerArticles())
  const [ed, setEd] = useState<Edition | null>(null)
  const [q, setQ] = useState('')
  const [onglet, setOnglet] = useState<'tous' | 'publies' | 'brouillons'>('tous')
  const [categorie, setCategorie] = useState('')
  const [tag, setTag] = useState('')
  const [periode, setPeriode] = useState<Periode>('')
  const [image, setImage] = useState<Image>('')
  const [duree, setDuree] = useState<Duree>('')
  const [tri, setTri] = useState<Tri>('recent')
  const filtres = Boolean(q.trim() || categorie || tag || periode || image || duree || tri !== 'recent' || onglet !== 'tous')
  const effacer = () => { setQ(''); setCategorie(''); setTag(''); setPeriode(''); setImage(''); setDuree(''); setTri('recent'); setOnglet('tous') }
  const [info, setInfo] = useState('')
  const [chargement, setChargement] = useState<number | null>(null)

  const ouvrir = async (a: ArticleResume) => {
    setChargement(a.id)
    try {
      const x = await adminLireArticle(a.id)
      setEd({ id: x.id, tags: x.tags.join(', '), f: { titre: x.titre, slug: x.slug, extrait: x.extrait, contenu: x.contenu, image_url: x.image_url, categorie: x.categorie, auteur: x.auteur, tags: x.tags, publie: x.publie } })
    } catch (e) { window.alert(errorMessage(e)) } finally { setChargement(null) }
  }
  const supprimer = async (a: ArticleResume) => {
    if (!window.confirm(`Supprimer définitivement « ${a.titre} » ? Cette action est irréversible.`)) return
    try { await adminSupprimerArticle(a.id); setInfo('Article supprimé.'); await data.reload() } catch (e) { window.alert(errorMessage(e)) }
  }
  const basculer = async (a: ArticleResume) => {
    try { await adminModifierArticle(a.id, { publie: !a.publie }); setInfo(a.publie ? 'Article repassé en brouillon.' : 'Article publié.'); await data.reload() } catch (e) { window.alert(errorMessage(e)) }
  }

  if (ed) {
    return <Editeur ed={ed} categories={data.data?.categories ?? []} onClose={() => setEd(null)}
      onSaved={() => { setInfo(ed.id == null ? 'Article enregistré.' : 'Modifications enregistrées.'); setEd(null); void data.reload() }} />
  }

  if (data.errorStatus === 404) {
    return (
      <div className="ks-card cp-empty">
        <b>Module blog pas encore installé sur le serveur</b>
        <p className="ks-mu ks-sm">Cet espace s’activera après la mise à jour du backend (branche feat/blog). Le blog public affiche « bientôt » en attendant.</p>
      </div>
    )
  }
  const tous = data.data?.articles ?? []
  const nq = q.trim().toLowerCase()
  const maintenant = Date.now()
  const agePeriode = (a: ArticleResume) => (maintenant - new Date(dateRef(a)).getTime()) / JOUR
  const list = tous.filter((a) => (onglet === 'tous' || (onglet === 'publies') === a.publie)
    && (!nq || [a.titre, a.extrait, a.categorie ?? '', a.auteur ?? '', a.tags.join(' ')].join(' ').toLowerCase().includes(nq))
    && (!categorie || (categorie === '—' ? !a.categorie : a.categorie === categorie))
    && (!tag || a.tags.some((t) => t.toLowerCase() === tag))
    && (!periode || (periode === 'ancien' ? agePeriode(a) > 90 : agePeriode(a) <= Number(periode)))
    && (!image || (image === 'avec') === Boolean(a.image_url))
    && (!duree || (duree === 'court' ? a.temps_lecture < 3 : duree === 'moyen' ? a.temps_lecture >= 3 && a.temps_lecture <= 6 : a.temps_lecture > 6)))
  list.sort((a, b) => {
    switch (tri) {
      case 'ancien': return dateRef(a).localeCompare(dateRef(b))
      case 'modifie': return b.updated_at.localeCompare(a.updated_at)
      case 'az': return a.titre.localeCompare(b.titre, 'fr')
      case 'za': return b.titre.localeCompare(a.titre, 'fr')
      case 'court': return a.temps_lecture - b.temps_lecture || a.titre.localeCompare(b.titre, 'fr')
      case 'long': return b.temps_lecture - a.temps_lecture || a.titre.localeCompare(b.titre, 'fr')
      default: return dateRef(b).localeCompare(dateRef(a))
    }
  })
  // Listes des menus, avec le nombre d'articles
  const compte = <K,>(cle: (a: ArticleResume) => K[]) => {
    const m = new Map<K, number>()
    for (const a of tous) for (const k of cle(a)) m.set(k, (m.get(k) ?? 0) + 1)
    return m
  }
  const cats = [...compte((a) => [a.categorie || '—'])].sort((x, y) => (x[0] === '—' ? 1 : y[0] === '—' ? -1 : x[0].localeCompare(y[0], 'fr')))
  const motsCles = [...compte((a) => [...new Set(a.tags.map((t) => t.toLowerCase()))])].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'fr'))
  return (
    <>
      <div className="ab-top">
        <span className="ks-mu ks-sm">{tous.length} article{tous.length > 1 ? 's' : ''}</span>
        <Link to="/blog" target="_blank" className="ks-btn sm">Voir le blog <Icon name="arrow" size={14} /></Link>
      </div>
      <Msg ok={info} />
      <Loadable loading={data.loading} error={data.error} onRetry={data.reload}>
        <div className="sh-bar">
          <div className="sh-filters" role="tablist" aria-label="Statut">
            {([['tous', 'Tous'], ['publies', 'Publiés'], ['brouillons', 'Brouillons']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={onglet === k} className={`sh-filter ${onglet === k ? 'on' : ''}`} onClick={() => setOnglet(k)}>
                <span>{l}</span><em>{tous.filter((a) => k === 'tous' || (k === 'publies') === a.publie).length}</em>
              </button>
            ))}
          </div>
          <div className="sh-tools">
            <label className="sh-search"><Icon name="search" size={16} /><input type="search" placeholder="Titre, auteur, mot-clé…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un article" /></label>
            <select className="ks-input sh-select" value={tri} onChange={(e) => setTri(e.target.value as Tri)} aria-label="Trier">
              {TRIS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        </div>
        <div className="sh-tools ab-filtres">
          <select className="ks-input sh-select" value={categorie} onChange={(e) => setCategorie(e.target.value)} aria-label="Catégorie">
            <option value="">Toutes les catégories</option>
            {cats.map(([c, n]) => <option key={c} value={c}>{c === '—' ? 'Sans catégorie' : c} ({n})</option>)}
          </select>
          <select className="ks-input sh-select" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Mot-clé" disabled={!motsCles.length}>
            <option value="">Tous les mots-clés</option>
            {motsCles.map(([t, n]) => <option key={t} value={t}>{t} ({n})</option>)}
          </select>
          <select className="ks-input sh-select" value={periode} onChange={(e) => setPeriode(e.target.value as Periode)} aria-label="Date de publication">
            {PERIODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className="ks-input sh-select" value={duree} onChange={(e) => setDuree(e.target.value as Duree)} aria-label="Durée de lecture">
            {DUREES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className="ks-input sh-select" value={image} onChange={(e) => setImage(e.target.value as Image)} aria-label="Image">
            <option value="">Avec ou sans image</option>
            <option value="avec">Avec image</option>
            <option value="sans">Sans image</option>
          </select>
          {filtres && <button type="button" className="sh-reset" onClick={effacer}>Effacer les filtres</button>}
        </div>
        {tous.length > 0 && (
          <p className="ks-mu ks-sm ab-compte">{list.length === tous.length ? `${tous.length} article${tous.length > 1 ? 's' : ''}` : `${list.length} sur ${tous.length} article${tous.length > 1 ? 's' : ''}`}</p>
        )}
        {tous.length > 0 && list.length === 0 && <p className="ks-mu ks-sm">Aucun article ne correspond à ces filtres.</p>}
        <ul className="ks-cards ab-list">
          <li><CarteAjout titre="Nouvel article" texte="Rédigez, prévisualisez puis publiez sur /blog" onClick={() => { setInfo(''); setEd({ id: null, f: VIDE, tags: '' }) }} /></li>
          {list.map((a) => (
            <li key={a.id} className="ks-card ab-card">
              <div className="ab-thumb">{a.image_url ? <img src={imageArticle(a.image_url)!} alt="" loading="lazy" /> : <span aria-hidden="true">K</span>}</div>
              <div className="ab-body">
                <div className="ab-main">
                  <Bd s={a.publie ? { label: 'En ligne', tone: 'ok' } : { label: 'Brouillon' }} />
                  <b>{a.titre}</b>
                  <small>{a.categorie ? `${a.categorie} · ` : ''}{a.publie ? `publié le ${dateArticle(a.date_publication)}` : `modifié le ${dateArticle(a.updated_at)}`} · {a.temps_lecture} min</small>
                </div>
                <div className="ab-acts-row">
                  <button type="button" className="ks-btn sm" disabled={chargement === a.id} onClick={() => void ouvrir(a)}><Icon name="pen" size={14} /> Modifier</button>
                  <button type="button" className="ks-btn sm" onClick={() => void basculer(a)}>{a.publie ? 'Dépublier' : 'Publier'}</button>
                  {a.publie && <Link to={`/blog/${a.slug}`} target="_blank" className="ks-btn sm" title="Voir l’article"><Icon name="eye" size={14} /></Link>}
                  <button type="button" className="ks-btn sm er" onClick={() => void supprimer(a)} aria-label={`Supprimer ${a.titre}`}><Icon name="trash" size={14} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Loadable>
    </>
  )
}

export default function AdminBlog() {
  return (
    <AppShell>
      <PageHero eyebrow="Back-office" title="Blog" text="Rédigez et publiez les articles du blog public : conseils, méthodes, actualités." />
      <Console />
    </AppShell>
  )
}
