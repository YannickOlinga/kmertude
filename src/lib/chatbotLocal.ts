// Chatbot sans serveur : recherche directement dans l'export du site (chatbot/site.json),
// depuis le navigateur. Utilisé tant que le backend ne propose pas le module chatbot,
// avec le même classement (BM25) et les mêmes textes par défaut que le serveur.
import type { ChatbotConfig, ChatbotReponse, ChatbotResultat } from './chatbot'

export const CONFIG_LOCALE: ChatbotConfig = {
  actif: true,
  nom: 'Assistant Skillway',
  message_accueil: 'Bonjour 👋 Je suis l’assistant de Skillway. Je peux vous renseigner sur nos cours particuliers, nos stages ou le fonctionnement du service. Que puis-je faire pour vous ?',
  suggestions: [
    'Comment fonctionnent les cours particuliers ?',
    'Comment devenir enseignant ?',
    'Comment se passe le paiement ?',
    'Quels niveaux sont proposés ?',
  ],
}
const INCONNU = 'Je n’ai malheureusement pas trouvé cette information sur le site. Un conseiller se fera un plaisir de vous répondre au +237 622 244 994, ou vous pouvez faire une demande de cours : nous vous rappellerons.'
const SEUIL = 1.2
const TAILLE = 700

const MOTS_VIDES = new Set(`
  a au aux avec ce ces cet cette c ca d dans de des du elle elles en et eux il ils je j l la le
  les leur leurs lui m ma mais me meme mes moi mon n ne nos notre nous on ou par pas pour qu que
  qui s sa se ses son sur t ta te tes toi ton tu un une vos votre vous y est sont etre ai as avez
  avons ont fait faire peut peux puis comment quoi quel quelle quels quelles combien ou est-ce
  plus moins tres bien aussi tout tous toute toutes si sans chez entre
  the an and or of to in on for with is are be can do does how what which who where when why my
  your you i we it this that these those at by from as not
  passe passer passent marche marcher faut falloir dois doit doivent devons devez veux veut
  voudrais voulons voulez aimerais aimerait savoir possible svp stp merci bonjour salut hello
  propose proposes proposez proposee proposees proposer proposent existe existent`.split(/\s+/).filter(Boolean))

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
// Synonymes ajoutés aux termes de la QUESTION (mêmes règles que le serveur)
const SYNONYMES: Record<string, string[]> = {
  niveau: ['primair', 'colleg', 'lyce', 'superieur'],
  pri: ['tarif', 'cout'], tarif: ['pri', 'cout'], cout: ['tarif', 'pri'],
  payer: ['paiement'], paye: ['paiement'], pay: ['paiement'],
  prof: ['enseignant'], professeur: ['enseignant'],
  math: ['mathematiqu'], mathematiqu: ['math'],
}
export const etendre = (requete: string[]) => [...new Set([...requete, ...requete.flatMap((t) => SYNONYMES[t] ?? [])])]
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

/* ---------- Tolérance aux fautes de frappe (mêmes règles que le serveur) ---------- */

/** Distance d'édition (Levenshtein), arrêtée dès qu'elle dépasse `maxi`. */
export function distance(a: string, b: string, maxi: number) {
  if (Math.abs(a.length - b.length) > maxi) return maxi + 1
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cour = [i]
    for (let j = 1; j <= b.length; j++) cour.push(Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    if (Math.min(...cour) > maxi) return maxi + 1
    prec = cour
  }
  return prec[b.length]
}
const tolerance = (m: string) => (m.length < 4 ? 0 : m.length < 8 ? 1 : 2)

/** Mot du vocabulaire le plus proche (même première lettre), sinon le mot inchangé. */
export function corriger(mot: string, vocabulaire: Set<string> | Map<string, number>, poids?: Map<string, number>) {
  const tol = tolerance(mot)
  if (!tol || vocabulaire.has(mot)) return mot
  let meilleur = mot, dMin = tol + 1
  for (const v of vocabulaire.keys()) {
    if (Math.abs(v.length - mot.length) > tol || v[0] !== mot[0]) continue
    const d = distance(mot, v, tol)
    if (d > tol) continue
    if (d < dMin || (d === dMin && poids && (poids.get(v) ?? 0) > (poids.get(meilleur) ?? 0))) { meilleur = v; dMin = d }
  }
  return meilleur
}

/* ---------- Petite conversation (mêmes règles que le serveur) ---------- */

const mots_ = (t: string) => new Set(t.split(' '))
const SALUTATIONS = mots_('bonjour bonsoir salut slt bjr bsr coucou cc hello helo hi hey yo wesh hola re allo alo morning evening')
const POLITESSE = mots_('a toi vous tous tout le monde la team equipe kmertude skillway assistant bot madame monsieur svp stp there good afternoon les amis chers')
const MERCI = mots_('merci thanks thank thx mrc')
const OK = mots_('ok okay oki super parfait top cool genial dac daccord nickel compris entendu beaucoup bcp you bien tres d accord much')
const REFLEXION = mots_('reflechi reflechie reflechis reflechit reflechir hesite hesiter hesitation')
const QUI_MOTS = mots_('qui tu toi vous es est etes t ai et e c ce quoi un une robot humain humaine ia bot chatbot assistant exactement donc alors au fait vraiment reel vrai personne machine ou pas ni')
const ARTIFICIEL = mots_('robot humain humaine ia bot chatbot machine personne reel')
const LEXIQUE = new Set([...SALUTATIONS, ...MERCI, ...REFLEXION, 'aurevoir', 'bientot', 'journee', 'soiree', 'robot', 'humain', 'chatbot', 'machine', 'comment', 'parfait', 'genial', 'super'])
const ADIEU = ['au revoir', 'aurevoir', 'bye', 'goodbye', 'ciao', 'a bientot', 'a plus', 'a+', 'bonne journee', 'bonne soiree', 'bonne nuit', 'see you']
const CA_VA = ['ca va', 'sa va', 'comment vas tu', 'comment tu vas', 'comment allez vous', 'how are you', 'tu vas bien', 'vous allez bien', 'cv']
const HESITATION = ['je sais pas', 'je ne sais pas', 'sais pas', 'jsp', 'pas sur', 'peut etre', 'bof', 'hmm', 'hm', 'euh', 'pas encore']
const IDENTITE = ['who are you', 'are you a bot', 'what are you']
const AIDE = ['aide', 'help', 'aidez moi', 'aide moi', 'besoin d aide', 'que peux tu faire', 'que pouvez vous faire', 'tu sais faire quoi', 'what can you do', 'menu']

type Genre = 'salutation' | 'cava' | 'merci' | 'aurevoir' | 'identite' | 'reflexion' | 'aide' | 'vague' | 'incompris'
// Plusieurs formulations pour ne pas se répéter, et peu de questions suggérées (mêmes textes que le serveur)
const CONVERSATION: Record<Genre, [string[], number]> = {
  salutation: [[
    'Bonjour ! Ravi de vous accueillir 😊 Qu’aimeriez-vous savoir sur Skillway ?',
    'Bonjour et bienvenue ! Je suis là pour répondre à vos questions sur nos cours et le fonctionnement de Skillway. Je vous écoute.',
    'Bonjour ! Comment puis-je vous aider aujourd’hui ?',
  ], 2],
  cava: [['Très bien, merci de demander 😊 Dites-moi si je peux vous aider en quoi que ce soit.', 'Ça va très bien, merci ! En quoi puis-je vous être utile ?'], 0],
  merci: [['Avec plaisir ! N’hésitez pas si vous avez une autre question.', 'Je vous en prie, ravi d’avoir pu vous aider 😊', 'Avec plaisir, je reste là si besoin !'], 0],
  aurevoir: [['À bientôt, et bonne continuation ! Si besoin, un conseiller reste joignable au +237 622 244 994, du lundi au samedi de 8 h à 19 h.', 'Au revoir et à très vite 👋 Bonne journée à vous !'], 0],
  identite: [['Je suis l’assistant virtuel de Skillway. Je réponds à partir des informations du site, et si vous préférez échanger avec une personne, un conseiller est joignable au +237 622 244 994.'], 0],
  reflexion: [[
    'Bien sûr, prenez tout votre temps 😊 Si vous hésitez, sachez qu’un conseiller pédagogique peut vous aider à y voir plus clair, gratuitement et sans engagement, au +237 622 244 994.',
    'Pas de souci, rien ne presse ! Je reste disponible si une question vous vient.',
  ], 0],
  aide: [['Avec plaisir ! Je peux vous renseigner sur les cours particuliers, les stages, les niveaux, le paiement ou le recrutement des enseignants.'], 4],
  vague: [['Je veux bien vous aider ! Pourriez-vous m’en dire un peu plus sur ce que vous cherchez ?', 'Avec plaisir ! Sur quel sujet puis-je vous renseigner ?'], 3],
  incompris: [['Désolé, je n’ai pas bien saisi 😅 Pourriez-vous reformuler votre question ?', 'Pardon, je ne suis pas sûr d’avoir compris. Pouvez-vous me le dire autrement ?'], 2],
}
const INTROS_CONTENU = [
  'Voici ce que j’ai trouvé à ce sujet :',
  'Bonne question ! Voici les informations du site qui devraient vous aider :',
  'J’ai trouvé ceci sur le site :',
]
const auHasard = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]

const normaliserMessage = (t: string) =>
  sansAccents((t ?? '').toLowerCase()).replace(/(.)\1{2,}/g, '$1').replace(/[^a-z0-9+]+/g, ' ').trim()
const echapper = (e: string) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const contient = (t: string, exprs: string[]) => exprs.some((e) => new RegExp(`(^| )${echapper(e)}( |$)`).test(t))
const inclus = (mots: Iterable<string>, ...ensembles: Set<string>[]) => [...mots].every((m) => ensembles.some((e) => e.has(m)))

/** Reconnaît les messages de politesse, même mal orthographiés : [genre, reste à chercher]. */
export function conversation(question: string): [Genre | null, string] {
  const bruts = normaliserMessage(question).split(' ').filter(Boolean)
  const mots = bruts.map((m) => corriger(m, LEXIQUE))
  let debut = 0
  while (debut < mots.length && debut < 3 && (SALUTATIONS.has(mots[debut]) || mots[debut] === 'good')) debut++
  const salue = debut > 0
  const resteMots = mots.slice(debut)
  const reste = resteMots.join(' ')
  const ens = new Set(resteMots)
  if (resteMots.length && resteMots.length <= 7 && inclus(ens, QUI_MOTS) && (ens.has('qui') || [...ens].some((m) => ARTIFICIEL.has(m)))) return ['identite', reste]
  if (contient(reste, IDENTITE)) return ['identite', reste]
  if (contient(reste, CA_VA) && resteMots.length <= 5) return ['cava', reste]
  if (resteMots.length <= 6 && contient(reste, ADIEU)) return ['aurevoir', reste]
  if (resteMots.length && inclus(ens, MERCI, OK, POLITESSE) && [...ens].some((m) => MERCI.has(m) || OK.has(m))) return ['merci', reste]
  if (resteMots.length <= 6 && ([...ens].some((m) => REFLEXION.has(m)) || contient(reste, HESITATION))) return ['reflexion', reste]
  if (resteMots.length <= 4 && contient(reste, AIDE)) return ['aide', reste]
  if (salue && inclus(ens, POLITESSE)) return ['salutation', reste]
  if (!termes(reste).length) return ['vague', reste]
  return [null, salue ? bruts.slice(debut).join(' ') : question]
}

type Passage = { url: string; titre: string; section: string | null; contenu: string; freq: Map<string, number>; long: number }
type Index = { passages: Passage[]; idf: Map<string, number>; df: Map<string, number>; moyenne: number }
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
  return { passages, idf, df, moyenne: n ? passages.reduce((a, p) => a + p.long, 0) / n : 0 }
}

/** Charge l'export du site (une seule fois). Renvoie null s'il est absent. */
export function chargerIndexLocal(): Promise<Index | null> {
  charge ??= fetch(`${import.meta.env.BASE_URL}chatbot/site.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<Export>) : null))
    .then((d) => (d?.pages?.length ? construire(d) : null))
    .catch(() => null)
  return charge
}

/** Termes de la question, fautes corrigées et synonymes ajoutés, avec leur poids. */
function preparer(texte: string, index: Index): [string[], Map<string, number>, string[]] {
  const poids = new Map<string, number>()
  const corriges: string[] = []
  for (const t of termes(texte)) {
    const c = corriger(t, index.df, index.df)
    // Mot corrigé : poids plein s'il désigne un vrai sujet du site, réduit sinon
    if (c !== t) poids.set(c, (index.df.get(c) ?? 0) >= 3 ? 0.8 : 0.4)
    if (!corriges.includes(c)) corriges.push(c)
  }
  const requete = etendre(corriges)
  for (const t of requete) if (!corriges.includes(t) && !poids.has(t)) poids.set(t, 0.7)
  return [requete, poids, corriges]
}

/** Part des mots de la question (ou de leurs synonymes) présents dans le passage. */
const couverture = (p: Passage, mots: string[]) =>
  mots.length ? mots.filter((t) => p.freq.has(t) || (SYNONYMES[t] ?? []).some((x) => p.freq.has(x))).length / mots.length : 0

const accueil = (genre: Genre): ChatbotReponse => {
  const [textes, nb] = CONVERSATION[genre]
  return { id: -1, type: 'accueil', reponse: auHasard(textes), lien: null, resultats: [], suggestions: CONFIG_LOCALE.suggestions.slice(0, nb) }
}

export async function repondreLocal(question: string): Promise<ChatbotReponse> {
  const [genre, reste] = conversation(question)
  if (genre) return accueil(genre)
  const index = await chargerIndexLocal()
  // Message court sans réponse : on propose de reformuler plutôt qu'un conseiller
  const aucune: ChatbotReponse = normaliserMessage(question).split(' ').length <= 3
    ? { ...accueil('incompris'), type: 'aucune' }
    : { id: -1, type: 'aucune', reponse: INCONNU, lien: null, resultats: [] }
  if (!index) return aucune
  const [requete, poids, mots] = preparer(reste, index)
  if (!requete.length) return aucune
  const K1 = 1.4, B = 0.72
  const scores = index.passages.map((p) => {
    const norme = K1 * (1 - B + (B * p.long) / (index.moyenne || 1))
    let s = 0
    for (const t of requete) { const f = p.freq.get(t); if (f) s += (poids.get(t) ?? 1) * (index.idf.get(t) ?? 0) * f * (K1 + 1) / (f + norme) }
    return s
  })
  const ordre = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a])
  const meilleur = scores[ordre[0]] ?? 0
  if (meilleur < SEUIL) return aucune
  // La meilleure page doit couvrir au moins la moitié des mots de la question
  if (mots.length >= 2 && couverture(index.passages[ordre[0]], mots) < 0.5) return aucune
  const resultats: ChatbotResultat[] = []
  const vus = new Set<string>()
  for (const i of ordre) {
    if (scores[i] < Math.max(SEUIL, meilleur * 0.6) || resultats.length >= 3) break
    const p = index.passages[i]
    const cle = `${p.url}|${p.section}`
    if (vus.has(cle)) continue
    vus.add(cle)
    resultats.push({ titre: p.titre || 'Skillway', section: p.section, extrait: extrait(p.contenu, requete), url: p.url })
  }
  return { id: -1, type: 'contenu', reponse: auHasard(INTROS_CONTENU), lien: null, resultats }
}
