import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import Footer from '../../components/Footer'
import TexteArticle from '../../components/TexteArticle'
import { dateArticle, imageArticle, lireArticle, listerArticles, type ArticleResume } from '../../lib/blog'
import { useApi } from '../../lib/useApi'
import './blog.css'

const PAR_PAGE = 9

function Carte({ a, une }: { a: ArticleResume; une?: boolean }) {
  const img = imageArticle(a.image_url)
  return (
    <Link to={`/blog/${a.slug}`} className={`bl-card ${une ? 'une' : ''}`}>
      <div className="bl-card-img">{img ? <img src={img} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true">K</span>}</div>
      <div className="bl-card-txt">
        {a.categorie && <span className="bl-cat">{a.categorie}</span>}
        <h2>{a.titre}</h2>
        {a.extrait && <p>{a.extrait}</p>}
        <small>{dateArticle(a.date_publication)} · {a.temps_lecture} min de lecture</small>
      </div>
    </Link>
  )
}

function Liste() {
  const [params, setParams] = useSearchParams()
  const categorie = params.get('categorie') ?? ''
  const [saisie, setSaisie] = useState(params.get('q') ?? '')
  const q = params.get('q') ?? ''
  const [nb, setNb] = useState(PAR_PAGE)
  const data = useApi(() => listerArticles({ q: q || undefined, categorie: categorie || undefined, limit: 50 }), [q, categorie])

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (saisie.trim() === q) return
      setParams((p) => { if (saisie.trim()) p.set('q', saisie.trim()); else p.delete('q'); return p }, { replace: true })
    }, 350)
    return () => window.clearTimeout(t)
  }, [saisie, q, setParams])

  const choisir = (c: string) => setParams((p) => { if (c) p.set('categorie', c); else p.delete('categorie'); return p }, { replace: true })
  const articles = data.data?.articles ?? []
  const pasEncore = data.errorStatus === 404

  return (
    <main className="bl-page">
      <header className="bl-hero">
        <div className="bl-in">
          <span className="bl-eyebrow">Le blog Skillway</span>
          <h1>Conseils, méthodes et actualités scolaires</h1>
          <p>Des idées concrètes pour accompagner les élèves, du primaire au supérieur, et réussir les examens camerounais.</p>
        </div>
      </header>

      <div className="bl-in">
        {!pasEncore && (data.data?.categories.length || q) ? (
          <div className="bl-tools">
            <div className="bl-cats" role="tablist" aria-label="Catégories">
              <button type="button" role="tab" aria-selected={!categorie} className={!categorie ? 'on' : ''} onClick={() => choisir('')}>Tous les articles</button>
              {data.data?.categories.map((c) => (
                <button key={c} type="button" role="tab" aria-selected={categorie === c} className={categorie === c ? 'on' : ''} onClick={() => choisir(c)}>{c}</button>
              ))}
            </div>
            <input className="bl-search" type="search" placeholder="Rechercher un article…" value={saisie} onChange={(e) => setSaisie(e.target.value)} aria-label="Rechercher un article" />
          </div>
        ) : null}

        {data.loading ? (
          <div className="bl-grid" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="bl-card bl-skel" />)}</div>
        ) : pasEncore || (!data.error && articles.length === 0 && !q && !categorie) ? (
          <div className="bl-vide">
            <b>Nos premiers articles arrivent bientôt</b>
            <p>En attendant, découvrez nos <Link to="/en-primaire">cours par niveau</Link> ou <Link to="/demande">demandez un cours</Link>.</p>
          </div>
        ) : data.error ? (
          <div className="bl-vide"><b>Le blog est momentanément indisponible</b><p>{data.error}</p><button type="button" className="bl-btn" onClick={data.reload}>Réessayer</button></div>
        ) : articles.length === 0 ? (
          <div className="bl-vide"><b>Aucun article ne correspond</b><p>Essayez un autre mot ou une autre catégorie.</p></div>
        ) : (
          <>
            <div className="bl-grid">
              {articles.slice(0, nb).map((a, i) => <Carte key={a.id} a={a} une={i === 0 && !q && !categorie} />)}
            </div>
            {articles.length > nb && <button type="button" className="bl-btn bl-more" onClick={() => setNb(nb + PAR_PAGE)}>Voir plus d’articles</button>}
          </>
        )}
      </div>
    </main>
  )
}

function Lecture({ slug }: { slug: string }) {
  const art = useApi(() => lireArticle(slug), [slug])
  const autres = useApi(() => listerArticles({ limit: 4 }).catch(() => null), [])
  const a = art.data
  useEffect(() => {
    if (a) document.title = `${a.titre} · Blog Skillway`
    return () => { document.title = 'Skillway' }
  }, [a])
  if (art.loading) return <main className="bl-page"><div className="bl-in bl-read"><div className="bl-skel bl-skel-t" /></div></main>
  if (!a) {
    return (
      <main className="bl-page">
        <div className="bl-in bl-vide">
          <b>{art.errorStatus === 404 ? 'Article introuvable' : 'Article momentanément indisponible'}</b>
          <p>{art.errorStatus === 404 ? 'Il a peut-être été retiré ou son adresse a changé.' : art.error}</p>
          <Link to="/blog" className="bl-btn">← Tous les articles</Link>
        </div>
      </main>
    )
  }
  const img = imageArticle(a.image_url)
  const suite = (autres.data?.articles ?? []).filter((x) => x.id !== a.id).slice(0, 3)
  return (
    <main className="bl-page">
      <article className="bl-in bl-read">
        <Link to="/blog" className="bl-back">← Tous les articles</Link>
        {a.categorie && <Link to={`/blog?categorie=${encodeURIComponent(a.categorie)}`} className="bl-cat">{a.categorie}</Link>}
        <h1>{a.titre}</h1>
        <p className="bl-meta">{a.auteur ? `${a.auteur} · ` : ''}{dateArticle(a.date_publication)} · {a.temps_lecture} min de lecture</p>
        {img && <img className="bl-cover" src={img} alt="" />}
        {a.extrait && <p className="bl-chapo">{a.extrait}</p>}
        <div className="bl-texte"><TexteArticle texte={a.contenu} /></div>
        {a.tags.length > 0 && <ul className="bl-tags">{a.tags.map((t) => <li key={t}>#{t}</li>)}</ul>}
        <aside className="bl-cta">
          <div><b>Besoin d’un accompagnement ?</b><p>Un conseiller vous propose un enseignant vérifié, près de chez vous ou en ligne.</p></div>
          <Link to="/demande" className="bl-btn p">Demander un cours</Link>
        </aside>
      </article>
      {suite.length > 0 && (
        <section className="bl-in bl-suite" aria-labelledby="bl-suite-t">
          <h2 id="bl-suite-t">À lire aussi</h2>
          <div className="bl-grid">{suite.map((x) => <Carte key={x.id} a={x} />)}</div>
        </section>
      )}
    </main>
  )
}

// /blog (liste) et /blog/:slug (article)
export default function BlogPage() {
  const { slug } = useParams()
  return (
    <>
      <Navbar />
      {slug ? <Lecture slug={slug} /> : <Liste />}
      <Footer />
    </>
  )
}
