// Chatbot : questions des visiteurs (public) et administration de la base de connaissances.
// Le contenu public du site est exporté à chaque déploiement (chatbot/site.json) puis indexé par le backend.
import { api } from './api'

// Le module chatbot du serveur n'est appelé que s'il est déclaré installé
// (VITE_CHATBOT_API=true). Sinon le widget cherche dans l'export du site, sans requête au serveur.
export const CHATBOT_SERVEUR = import.meta.env.VITE_CHATBOT_API === 'true'

type Query = Record<string, string | number | boolean | undefined>
const pub = <T>(path: string, method = 'GET', body?: unknown) =>
  api<T>(`/chatbot${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })
const adm = <T>(path: string, method = 'GET', body?: unknown, query?: Query) =>
  api<T>(`/chatbot/admin${path}`, { auth: true, method, query, body: body === undefined ? undefined : JSON.stringify(body) })

/* ---------- Public ---------- */

export type ChatbotConfig = { actif: boolean; nom: string; message_accueil: string; suggestions: string[] }
export type ChatbotResultat = { titre: string; section: string | null; extrait: string; url: string }
export type ChatbotReponse = {
  id: number
  type: 'faq' | 'contenu' | 'ia' | 'accueil' | 'aucune'
  reponse: string
  lien: string | null
  resultats: ChatbotResultat[]
  suggestions?: string[]
}

export const chatbotConfig = () => pub<ChatbotConfig>('/config')
export const chatbotDemander = (question: string, langue?: string) => pub<ChatbotReponse>('/ask', 'POST', { question, langue })
export const chatbotAvis = (id: number, utile: boolean) => pub<null>(`/questions/${id}/avis`, 'POST', { utile })

/* ---------- Administration ---------- */

export type ChatbotReglages = ChatbotConfig & {
  message_inconnu: string
  intervalle_heures: number
  seuil: number
  max_pages: number
  ia_active: boolean
  ia_modele: string
  ia_consignes: string
  ia_max_jour: number
  ia_configuree: boolean
  ia_reponses_jour: number
  ia_derniere_erreur: string | null
  updated_at: string | null
}
export type ChatbotSource = {
  id: number
  url: string
  libelle: string | null
  actif: boolean
  statut: 'jamais' | 'ok' | 'erreur'
  erreur: string | null
  derniere_indexation: string | null
  nb_pages: number
  nb_passages: number
}
export type ChatbotPassage = { id: number; source_id: number; url: string; titre: string; section: string | null; contenu: string }
export type ChatbotFaq = {
  id: number
  question: string
  reponse: string
  mots_cles: string | null
  lien: string | null
  actif: boolean
  nb_utilisations: number
  updated_at: string | null
}
export type ChatbotFaqSaisie = Pick<ChatbotFaq, 'question' | 'reponse' | 'mots_cles' | 'lien' | 'actif'>
export type ChatbotQuestion = {
  id: number
  question: string
  langue: string | null
  type_reponse: ChatbotReponse['type']
  score: number
  faq_id: number | null
  utile: boolean | null
  traitee: boolean
  created_at: string
}
export type ChatbotStats = {
  questions_30j: number
  sans_reponse_30j: number
  taux_reponse: number | null
  avis_positifs_30j: number
  avis_negatifs_30j: number
  a_traiter: number
  passages: number
  faq: number
}
export type ChatbotTest = {
  type: ChatbotReponse['type']
  score: number
  seuil: number
  reponse: string | null
  resultats: ChatbotResultat[]
  candidats: { type: 'faq' | 'passage'; titre: string; score: number }[]
  reponse_ia: string | null
  erreur_ia: string | null
}

export const chatbotReglages = () => adm<ChatbotReglages>('/reglages')
export const chatbotModifierReglages = (data: Partial<Omit<ChatbotReglages, 'updated_at' | 'ia_configuree' | 'ia_reponses_jour' | 'ia_derniere_erreur'>>) => adm<ChatbotReglages>('/reglages', 'PUT', data)
export const chatbotStats = () => adm<ChatbotStats>('/stats')

export const chatbotSources = () => adm<ChatbotSource[]>('/sources')
export const chatbotAjouterSource = (url: string, libelle?: string) => adm<ChatbotSource>('/sources', 'POST', { url, libelle })
export const chatbotModifierSource = (id: number, data: { libelle?: string; actif?: boolean }) => adm<ChatbotSource>(`/sources/${id}`, 'PATCH', data)
export const chatbotSupprimerSource = (id: number) => adm<null>(`/sources/${id}`, 'DELETE')
export const chatbotIndexerSource = (id: number) => adm<ChatbotSource>(`/sources/${id}/indexer`, 'POST')
export const chatbotIndexerTout = () => adm<ChatbotSource[]>('/indexer', 'POST')
export const chatbotPassages = (query: { source_id?: number; q?: string; skip?: number; limit?: number }) =>
  adm<{ total: number; items: ChatbotPassage[] }>('/passages', 'GET', undefined, query)

export const chatbotFaqs = () => adm<ChatbotFaq[]>('/faq')
export const chatbotCreerFaq = (data: ChatbotFaqSaisie) => adm<ChatbotFaq>('/faq', 'POST', data)
export const chatbotModifierFaq = (id: number, data: Partial<ChatbotFaqSaisie>) => adm<ChatbotFaq>(`/faq/${id}`, 'PATCH', data)
export const chatbotSupprimerFaq = (id: number) => adm<null>(`/faq/${id}`, 'DELETE')

export type FiltreQuestions = 'toutes' | 'sans_reponse' | 'negatives'
export const chatbotQuestions = (filtre: FiltreQuestions, skip = 0, limit = 50) =>
  adm<{ total: number; items: ChatbotQuestion[] }>('/questions', 'GET', undefined, { filtre, skip, limit })
export const chatbotMarquerQuestion = (id: number, traitee: boolean) => adm<ChatbotQuestion>(`/questions/${id}`, 'PATCH', { traitee })
export const chatbotTester = (question: string) => adm<ChatbotTest>('/tester', 'POST', { question })
