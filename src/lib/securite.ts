// Protection des entrées côté navigateur.
// La validation qui fait foi reste celle du serveur : ces garde-fous réduisent la surface
// (caractères piégés, saisies démesurées, redirections et liens externes, injection de formules).

// Caractères invisibles ou de contrôle utilisés pour tromper l'affichage ou casser des formats :
// contrôles C0/C1 (sauf tabulation et retour à la ligne), zéro-largeur, inversions bidirectionnelles.
// eslint-disable-next-line no-control-regex -- volontaire : on DÉTECTE ces caractères pour les retirer
const PIEGES = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2064\\u2066-\\u2069\\uFEFF]', 'g')

export function nettoyer(valeur: string, max = 5000): string {
  return valeur.normalize('NFC').replace(PIEGES, '').slice(0, max)
}

// Nettoie récursivement un corps de requête (chaînes uniquement). Les mots de passe ne sont jamais modifiés.
const INTOUCHABLES = /password|mot_de_passe|token/i
// Champs longs légitimes (photo de profil en data URL, validée par l'API : 200 000 caractères max)
const LONGUEURS: Record<string, number> = { avatar: 200_000 }
export function nettoyerCorps(v: unknown, cle = ''): unknown {
  if (typeof v === 'string') return INTOUCHABLES.test(cle) ? v : nettoyer(v, LONGUEURS[cle] ?? 5000)
  if (Array.isArray(v)) return v.map((x) => nettoyerCorps(x, cle))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, nettoyerCorps(x, k)]))
  return v
}

// Chemin interne sûr (redirections après connexion, liens de notification) :
// doit commencer par un seul « / » — refuse //domaine, /\domaine, schémas (javascript:, https:…)
export function cheminInterne(p: string | null | undefined): string | null {
  if (!p) return null
  const s = p.trim()
  // eslint-disable-next-line no-control-regex -- volontaire : refuse espaces et caractères de contrôle
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\') || /[\s\u0000-\u001F]/.test(s)) return null
  try {
    const u = new URL(s, 'https://interne.invalid')
    return u.origin === 'https://interne.invalid' ? `${u.pathname}${u.search}${u.hash}` : null
  } catch { return null }
}

// Lien téléphone : chiffres et « + » uniquement
export const lienTel = (tel: string | null | undefined) => {
  const t = (tel ?? '').replace(/[^\d+]/g, '')
  return t.length >= 6 ? `tel:${t}` : undefined
}

// Export tableur : une cellule commençant par = + - @ (ou tabulation / retour) serait exécutée comme formule
export const celluleSure = (v: unknown) => {
  const s = String(v ?? '')
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
}

/* ---------- Garde global sur les champs de saisie ---------- */

// Longueur maximale par défaut quand un champ n'en déclare pas
function plafond(el: HTMLInputElement | HTMLTextAreaElement) {
  if (el instanceof HTMLTextAreaElement) return 3000
  switch (el.type) {
    case 'email': return 254
    case 'tel': return 20
    case 'search': return 100
    case 'url': return 500
    default: return 200
  }
}
const TYPES_TEXTE = new Set(['text', 'email', 'tel', 'search', 'url', ''])

let installe = false
// À appeler une fois au démarrage : s'applique à TOUS les champs, présents et futurs.
export function installerProtectionSaisie() {
  if (installe || typeof document === 'undefined') return
  installe = true
  const estTexte = (t: EventTarget | null): t is HTMLInputElement | HTMLTextAreaElement =>
    t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && TYPES_TEXTE.has(t.type))

  // 1) Plafond de longueur posé au premier focus (sans écraser un maxLength existant)
  document.addEventListener('focusin', (e) => {
    const el = e.target
    if (estTexte(el) && el.maxLength < 0) el.maxLength = plafond(el)
  }, true)

  // 2) Retrait des caractères piégés AVANT que React ne lise la valeur (phase de capture, document > racine React)
  document.addEventListener('input', (e) => {
    const el = e.target
    if (!estTexte(el)) return
    const propre = nettoyer(el.value, el.maxLength > 0 ? el.maxLength : plafond(el))
    if (propre !== el.value) {
      const pos = el.selectionStart
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, propre)
      if (pos != null) { try { el.setSelectionRange(Math.min(pos, propre.length), Math.min(pos, propre.length)) } catch { /* type sans sélection */ } }
    }
  }, true)

  // 3) Collage : même nettoyage (texte brut uniquement)
  document.addEventListener('paste', (e) => {
    const el = e.target
    if (!estTexte(el) || !e.clipboardData) return
    const brut = e.clipboardData.getData('text/plain')
    const propre = nettoyer(brut)
    if (propre === brut) return
    e.preventDefault()
    document.execCommand?.('insertText', false, propre)
  }, true)
}
