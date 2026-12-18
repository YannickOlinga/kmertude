// Chatbot sans serveur : recherche directement dans l'export du site (chatbot/site.json),
// depuis le navigateur. Utilisé tant que le backend ne propose pas le module chatbot,
// avec le même classement (BM25) et les mêmes textes par défaut que le serveur.
import type { ChatbotConfig, ChatbotReponse, ChatbotResultat } from './chatbot'

export const CONFIG_LOCALE: ChatbotConfig = {
  actif: true,
  nom: 'Assistant Kmertude',
  message_accueil: 'Bonjour ! Je réponds à vos questions sur Kmertude : cours particuliers, stages, fonctionnement, devenir enseignant. Que voulez-vous savoir ?',
  suggestions: [
    'Comment fonctionnent les cours particuliers ?',
    'Comment devenir enseignant ?',
    'Comment se passe le paiement ?',
    'Quels niveaux sont proposés ?',
  ],
}
const INCONNU = 'Je n’ai pas trouvé de réponse précise sur le site. Un conseiller peut vous aider : appelez le +237 622 244 994 ou faites une demande de cours, on vous rappelle.'
const SEUIL = 1.2
const TAILLE = 700

const MOTS_VIDES = new Set(`
  a au aux avec ce ces cet cette c ca d dans de des du elle elles en et eux il ils je j l la le
  les leur leurs lui m ma mais me meme mes moi mon n ne nos notre nous on ou par pas pour qu que
  qui s sa se ses son sur t ta te tes toi ton tu un une vos votre vous y est sont etre ai as avez
  avons ont fait faire peut peux puis comment quoi quel quelle quels quelles combien ou est-ce
  plus moins tres bien aussi tout tous toute toutes si sans chez entre
  the an and or of to in on for with is are be can do does how what which who where when why my
  your you i we it this that these those at by from as not`.split(/\s+/).filter(Boolean))

const sansAccents = (t: string) => t.normalize('NFKD').replace(/\p{M}/gu, '')
function racine(mot: string) {
  if (mot.length > 5) {
    for (const fin of ['ements', 'ement', 'ations', 'ation', 'ables', 'able', 'euses', 'euse']) {
      if (mot.endsWith(fin) && mot.length - fin.length >= 4) return mot.slice(0, -fin.length)
    }
  }
  if (mot.length > 3 && /[sx]$/.test(mot)) mot = mot.slice(0, -1)
  if (mot.length > 4 && mot.endsWith('e')) mot = mot.slice(0, -1)
  return mot
}
export const termes = (texte: string) =>
  sansAccents(texte.toLowerCase()).split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !MOTS_VIDES.has(m)).map(racine)
const nettoyer = (t: string) => (t ?? '').replace(/\s+/g, ' ').trim()

function decouper(texte: string): string[] {
  texte = nettoyer(texte)
  if (texte.length <= TAILLE) return texte ? [texte] : []
  const morceaux: string[] = []
  let courant = ''
  for (const p of texte.split(/(?<=[.!?…:])\s+/)) {
    if (courant && courant.length + p.length + 1 > TAILLE) { morceaux.push(courant); courant = p } else courant = `${courant} ${p}`.trim()
    while (courant.length > TAILLE * 1.6) { morceaux.push(courant.slice(0, TAILLE)); courant = courant.slice(TAILLE) }
  }
  if (courant) morceaux.push(courant)
  return morceaux
}

function extrait(texte: string, requete: string[], taille = 280) {
  if (texte.length <= taille) return texte
  const phrases = texte.split(/(?<=[.!?…])\s+/)
  const cibles = new Set(requete)
  let meilleur = 0, max = -1
  phrases.forEach((p, i) => { const s = new Set(termes(p).filter((t) => cibles.has(t))).size; if (s > max) { meilleur = i; max = s } })
  let morceau = ''
  for (const p of phrases.slice(meilleur)) {
    if (morceau && morceau.length + p.length > taille) break
    morceau = `${morceau} ${p}`.trim()
  }
  if (morceau.length > taille) morceau = morceau.slice(0, taille).replace(/\s+\S*$/, '') + '…'
  return `${meilleur > 0 ? '… ' : ''}${morceau}${!morceau.endsWith('…') && morceau.length < texte.length ? ' …' : ''}`
}

type Passage = { url: string; titre: string; section: string | null; contenu: string; freq: Map<string, number>; long: number }
type Index = { passages: Passage[]; idf: Map<string, number>; moyenne: number }
type Export = { pages?: { url?: string; titre?: string; sections?: { titre?: string | null; texte?: string }[] }[] }

let charge: Promise<Index | null> | null = null

function construire(data: Export): Index {
  const passages: Passage[] = []
  for (const p of data.pages ?? []) {
    const url = String(p.url || '/'), titre = nettoyer(p.titre ?? '')
    const motsAdresse = url.split(/[^0-9A-Za-zÀ-ÿ]+/).filter((m) => m && !/^\d+$/.test(m)).join(' ')
    for (const s of p.sections ?? []) {
      const section = nettoyer(s.titre ?? '') || null
      for (const contenu of decouper(s.texte ?? '')) {
        const entete = [titre, section, motsAdresse].filter(Boolean).join(' ')
        const t = termes(`${entete} ${entete} ${contenu}`)
        const freq = new Map<string, number>()
        for (const m of t) freq.set(m, (freq.get(m) ?? 0) + 1)
        passages.push({ url, titre, section, contenu, freq, long: t.length })
      }
    }
  }
  const n = passages.length
  const df = new Map<string, number>()
  for (const p of passages) for (const m of p.freq.keys()) df.set(m, (df.get(m) ?? 0) + 1)
  const idf = new Map([...df].map(([m, f]) => [m, Math.log(1 + (n - f + 0.5) / (f + 0.5))]))
  return { passages, idf, moyenne: n ? passages.reduce((a, p) => a + p.long, 0) / n : 0 }
}

/** Charge l'export du site (une seule fois). Renvoie null s'il est absent. */
export function chargerIndexLocal(): Promise<Index | null> {
  charge ??= fetch(`${import.meta.env.BASE_URL}chatbot/site.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<Export>) : null))
    .then((d) => (d?.pages?.length ? construire(d) : null))
    .catch(() => null)
  return charge
}

export async function repondreLocal(question: string): Promise<ChatbotReponse> {
  const index = await chargerIndexLocal()
  const requete = [...new Set(termes(question))]
  const aucune: ChatbotReponse = { id: -1, type: 'aucune', reponse: INCONNU, lien: null, resultats: [] }
  if (!index || !requete.length) return aucune
  const K1 = 1.4, B = 0.72
  const scores = index.passages.map((p) => {
    const norme = K1 * (1 - B + (B * p.long) / (index.moyenne || 1))
    let s = 0
    for (const t of requete) { const f = p.freq.get(t); if (f) s += (index.idf.get(t) ?? 0) * f * (K1 + 1) / (f + norme) }
    return s
  })
  const ordre = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a])
  const meilleur = scores[ordre[0]] ?? 0
  if (meilleur < SEUIL) return aucune
  const resultats: ChatbotResultat[] = []
  const vus = new Set<string>()
  for (const i of ordre) {
    if (scores[i] < Math.max(SEUIL, meilleur * 0.45) || resultats.length >= 3) break
    const p = index.passages[i]
    const cle = `${p.url}|${p.section}`
    if (vus.has(cle)) continue
    vus.add(cle)
    resultats.push({ titre: p.titre || 'Kmertude', section: p.section, extrait: extrait(p.contenu, requete), url: p.url })
  }
  return { id: -1, type: 'contenu', reponse: 'Voici ce que j’ai trouvé sur le site :', lien: null, resultats }
}
