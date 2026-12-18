// Blog : articles publiés (public) et gestion depuis le back-office.
import { api } from './api'

export type ArticleResume = {
  id: number
  titre: string
  slug: string
  extrait: string
  image_url: string | null
  categorie: string | null
  auteur: string | null
  tags: string[]
  publie: boolean
  date_publication: string | null
  temps_lecture: number
  created_at: string
  updated_at: string
}
export type Article = ArticleResume & { contenu: string }
export type ArticlesPage = { total: number; articles: ArticleResume[]; categories: string[] }
export type ArticleSaisie = {
  titre: string
  slug?: string | null
  extrait: string
  contenu: string
  image_url: string | null
  categorie: string | null
  auteur: string | null
  tags: string[]
  publie: boolean
}

export const listerArticles = (query: { q?: string; categorie?: string; skip?: number; limit?: number } = {}) =>
  api<ArticlesPage>('/blog', { query })
export const lireArticle = (slug: string) => api<Article>(`/blog/${encodeURIComponent(slug)}`)

const adm = <T>(path: string, method = 'GET', body?: unknown, query?: Record<string, string | number | undefined>) =>
  api<T>(`/blog/admin${path}`, { auth: true, method, query, body: body === undefined ? undefined : JSON.stringify(body) })
export const adminListerArticles = (q?: string) => adm<ArticlesPage>('/articles', 'GET', undefined, { q: q || undefined, limit: 100 })
export const adminLireArticle = (id: number) => adm<Article>(`/articles/${id}`)
export const adminCreerArticle = (data: ArticleSaisie) => adm<Article>('/articles', 'POST', data)
export const adminModifierArticle = (id: number, data: Partial<ArticleSaisie>) => adm<Article>(`/articles/${id}`, 'PUT', data)
export const adminSupprimerArticle = (id: number) => adm<null>(`/articles/${id}`, 'DELETE')

// Image d'un article : URL complète, ou chemin du site (/img/…) préfixé par la base Vite
export const imageArticle = (url: string | null) =>
  !url ? null : /^https?:\/\//.test(url) ? url : `${import.meta.env.BASE_URL}${url.replace(/^\/+/, '')}`

export const dateArticle = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
