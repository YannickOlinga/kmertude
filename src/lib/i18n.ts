// Langue de l'interface : français (langue source) ou anglais.
// Le site est écrit en français ; en anglais, les textes affichés sont remplacés à la volée
// à partir d'un dictionnaire français → anglais (chargé seulement quand on choisit l'anglais).
// Ce qui n'est pas dans le dictionnaire (noms, messages, notes saisies…) reste tel quel.
// Préférence mémorisée dans localStorage « km:lang », appliquée sur <html lang>.
import { useSyncExternalStore } from 'react'

export type Lang = 'fr' | 'en'
const KEY = 'km:lang'
const listeners = new Set<() => void>()

function stored(): Lang {
  try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr' } catch { return 'fr' }
}
let lang: Lang = stored()
export const currentLang = () => lang

// ---------- Dictionnaire ----------
type Dict = { exact: Map<string, string>; motifs: [RegExp, string | ((...m: string[]) => string)][] }
let dict: Dict | null = null
let chargement: Promise<Dict> | null = null
const norm = (t: string) => t.replace(/\s+/g, ' ').trim()
function charger(): Promise<Dict> {
  chargement ??= import('./i18n-en').then((m) => {
    const exact = new Map<string, string>()
    for (const [fr, en] of Object.entries(m.EN)) exact.set(norm(fr), en)
    dict = { exact, motifs: m.MOTIFS }
    return dict
  })
  return chargement
}

// Traduit une chaîne entière ; null si inconnue
function traduire(src: string): string | null {
  if (!dict) return null
  const t = norm(src)
  if (!t) return null
  const direct = dict.exact.get(t)
  if (direct != null) return direct
  // Ponctuation finale ou étoile d'obligation : « Nom * », « Matière : », « Envoyer → »
  const m = /^(.*?)(\s*(?:\*|:|…|→|›|\.\.\.))$/.exec(t)
  if (m) { const base = dict.exact.get(m[1]); if (base != null) return base + m[2] }
  for (const [re, rep] of dict.motifs) {
    const r = re.exec(t)
    if (r) return typeof rep === 'string' ? t.replace(re, rep) : rep(...r)
  }
  return null
}
// Traduction ponctuelle depuis le code (exports, alertes…) : renvoie le français si absent
export const tr = (fr: string) => (lang === 'en' ? traduire(fr) ?? fr : fr)

// ---------- Application au DOM ----------
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-tip'] as const
type Etat = { fr: string; en: string }
const textes = new WeakMap<Text, Etat>()
const attributs = new WeakMap<Element, Map<string, Etat>>()
const IGNORER = 'script,style,code,pre,textarea,[translate="no"],.notranslate,[contenteditable="true"]'
// Attributs (placeholder des zones de texte compris) : seules les zones marquées « ne pas traduire » sont exclues
const IGNORER_ATTR = '[translate="no"],.notranslate'

function texte(n: Text) {
  const p = n.parentElement
  if (!p || p.closest(IGNORER)) return
  const v = n.nodeValue ?? ''
  const e = textes.get(n)
  // Valeur déjà traduite par nous : rien à faire ; sinon c'est un nouveau texte source (React l'a changé)
  if (e && v === (lang === 'en' ? e.en : e.fr)) return
  const fr = e && v === e.en ? e.fr : v
  if (lang === 'fr') { if (e && v === e.en) n.nodeValue = e.fr; textes.delete(n); return }
  const en = traduire(fr)
  if (en == null) { textes.delete(n); return }
  const lead = /^\s*/.exec(fr)![0], trail = /\s*$/.exec(fr)![0]
  const out = lead + en + trail
  textes.set(n, { fr, en: out })
  if (v !== out) n.nodeValue = out
}
function attrs(el: Element) {
  if (el.closest(IGNORER_ATTR)) return
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (v == null) continue
    let m = attributs.get(el)
    const e = m?.get(a)
    if (e && v === (lang === 'en' ? e.en : e.fr)) continue
    const fr = e && v === e.en ? e.fr : v
    if (lang === 'fr') { if (e && v === e.en) el.setAttribute(a, e.fr); m?.delete(a); continue }
    const en = traduire(fr)
    if (en == null) { m?.delete(a); continue }
    if (!m) { m = new Map(); attributs.set(el, m) }
    m.set(a, { fr, en })
    if (v !== en) el.setAttribute(a, en)
  }
}
function parcourir(racine: Node) {
  if (racine.nodeType === Node.TEXT_NODE) { texte(racine as Text); return }
  if (racine.nodeType !== Node.ELEMENT_NODE && racine.nodeType !== Node.DOCUMENT_NODE) return
  if (racine.nodeType === Node.ELEMENT_NODE) attrs(racine as Element)
  const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) texte(n as Text)
    else attrs(n as Element)
  }
}

let titreFr = ''
function titre() {
  if (lang === 'fr') { if (titreFr) document.title = titreFr; return }
  const en = traduire(document.title)
  if (en != null) { titreFr = document.title; document.title = en }
}

let observer: MutationObserver | null = null
function observer_() {
  observer ??= new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(parcourir)
      else if (m.type === 'characterData') texte(m.target as Text)
      else if (m.type === 'attributes' && m.target.nodeType === Node.ELEMENT_NODE) attrs(m.target as Element)
    }
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] })
}

function appliquer() {
  document.documentElement.lang = lang
  parcourir(document.body)
  titre()
}

export async function setLang(l: Lang) {
  if (l === 'en') await charger()
  lang = l
  try { localStorage.setItem(KEY, l) } catch { /* navigation privée */ }
  appliquer()
  listeners.forEach((f) => f())
}

// Au démarrage : observe le DOM ; si l'anglais était choisi, charge le dictionnaire et traduit
export function initLang() {
  observer_()
  document.documentElement.lang = lang
  if (lang === 'en') charger().then(appliquer).catch(() => { /* dictionnaire indisponible : on reste en français */ })
}

export function useLang(): [Lang, (l: Lang) => Promise<void>] {
  const l = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, currentLang, () => 'fr' as Lang)
  return [l, setLang]
}
