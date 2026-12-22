// Image de profil d'un élève (bénéficiaire) : photo, avatar illustré, ou couleur douce par défaut.
// Valeur stockée (champ `avatar` de l'API) : null | "avatar:<id>" | data URL d'une photo compressée.
// Tant que l'API ne renvoie pas encore le champ, le choix est gardé dans ce navigateur.

import type { Beneficiaire } from './backend'

/* ---------- Couleurs douces (fond pastel + encre foncée de la même teinte, contraste ≥ 7:1) ---------- */
export type Teinte = { nom: string; bg: string; ink: string }
export const TEINTES: Teinte[] = [
  { nom: 'Bleu ciel', bg: '#cfe8fb', ink: '#1d4b73' },
  { nom: 'Menthe', bg: '#cdeedd', ink: '#1b5a3d' },
  { nom: 'Lavande', bg: '#e2dbf7', ink: '#47368a' },
  { nom: 'Pêche', bg: '#fde0cc', ink: '#83401a' },
  { nom: 'Rose poudré', bg: '#f8d7e5', ink: '#87304f' },
  { nom: 'Jaune beurre', bg: '#f6ebbd', ink: '#665112' },
  { nom: 'Sauge', bg: '#dce8d5', ink: '#3b5831' },
  { nom: 'Lagon', bg: '#cdeeee', ink: '#1c5b5b' },
]

// Même élève → même couleur, partout (graine : prénom + nom, stable avant et après la création)
export function teinteDe(graine: string | number): Teinte {
  const s = String(graine).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return TEINTES[(h >>> 0) % TEINTES.length]
}
export const graineDe = (b: { prenom?: string | null; nom?: string | null; id?: number }) =>
  `${b.prenom ?? ''} ${b.nom ?? ''}`.trim() || String(b.id ?? '?')

/* ---------- Avatars illustrés ---------- */
export type Coiffure = 'court' | 'afro' | 'couettes' | 'tresses' | 'chignon' | 'bandeau' | 'casquette' | 'rase'
export type AvatarDef = { id: string; nom: string; peau: string; cheveux: string; coiffure: Coiffure; haut: string; fond: string; accent?: string }
export const AVATARS: AvatarDef[] = [
  { id: 'eleve-1', nom: 'Cheveux courts', peau: '#8d5a3b', cheveux: '#1f1410', coiffure: 'court', haut: '#3b82c4', fond: '#cfe8fb' },
  { id: 'eleve-2', nom: 'Couettes', peau: '#6b4226', cheveux: '#1a110c', coiffure: 'couettes', haut: '#e46a9a', fond: '#f8d7e5' },
  { id: 'eleve-3', nom: 'Afro', peau: '#a86b45', cheveux: '#2a1a12', coiffure: 'afro', haut: '#2f9e6b', fond: '#cdeedd' },
  { id: 'eleve-4', nom: 'Tresses', peau: '#5a3620', cheveux: '#1a110c', coiffure: 'tresses', haut: '#7c5ce6', fond: '#e2dbf7' },
  { id: 'eleve-5', nom: 'Casquette', peau: '#c08457', cheveux: '#2a1a12', coiffure: 'casquette', haut: '#e0803a', fond: '#fde0cc', accent: '#d9534f' },
  { id: 'eleve-6', nom: 'Chignon', peau: '#8d5a3b', cheveux: '#1f1410', coiffure: 'chignon', haut: '#c9a227', fond: '#f6ebbd' },
  { id: 'eleve-7', nom: 'Bandeau', peau: '#6b4226', cheveux: '#1a110c', coiffure: 'bandeau', haut: '#2a9d9d', fond: '#cdeeee', accent: '#f08bb3' },
  { id: 'eleve-8', nom: 'Crâne rasé', peau: '#a86b45', cheveux: '#2a1a12', coiffure: 'rase', haut: '#5b8a4e', fond: '#dce8d5' },
]
export const avatarParId = (id: string) => AVATARS.find((a) => a.id === id) ?? null

/* ---------- Lecture / écriture ---------- */
export type Choix = { type: 'photo'; src: string } | { type: 'avatar'; def: AvatarDef } | { type: 'couleur' }

export function interpreter(v: string | null | undefined): Choix {
  if (v?.startsWith('avatar:')) { const def = avatarParId(v.slice(7)); if (def) return { type: 'avatar', def } }
  if (v && /^data:image\/(png|jpeg|webp);base64,/.test(v)) return { type: 'photo', src: v }
  return { type: 'couleur' }
}

const CLE = (id: number) => `km:avatar:b:${id}`
// Valeur courante : celle de l'API si elle connaît le champ, sinon celle gardée dans ce navigateur
export function avatarDe(b: Pick<Beneficiaire, 'id'> & { avatar?: string | null }): string | null {
  if (b.avatar !== undefined) return b.avatar
  try { return localStorage.getItem(CLE(b.id)) } catch { return null }
}
export function memoriserAvatar(id: number, v: string | null) {
  try { if (v) localStorage.setItem(CLE(id), v); else localStorage.removeItem(CLE(id)) } catch { /* quota / navigation privée */ }
}

/* ---------- Comptes utilisateurs (famille, enseignant, admin) : mêmes règles ---------- */
const CLE_COMPTE = (id: number) => `km:avatar:u:${id}`
export function avatarCompte(u: { id: number; avatar?: string | null }): string | null {
  if (u.avatar !== undefined) return u.avatar
  try { return localStorage.getItem(CLE_COMPTE(u.id)) } catch { return null }
}
export function memoriserAvatarCompte(id: number, v: string | null) {
  try { if (v) localStorage.setItem(CLE_COMPTE(id), v); else localStorage.removeItem(CLE_COMPTE(id)) } catch { /* quota / navigation privée */ }
}
// Photo choisie avant que l'API connaisse le champ : envoyée une fois au serveur pour être vue par tous
let envoiEnCours = false
export async function synchroniserAvatarCompte(
  u: { id: number; avatar?: string | null },
  envoyer: (v: string) => Promise<{ avatar?: string | null }>,
): Promise<{ avatar?: string | null } | null> {
  if (u.avatar !== null || envoiEnCours) return null // champ absent (API ancienne) ou déjà renseigné
  let local: string | null = null
  try { local = localStorage.getItem(CLE_COMPTE(u.id)) } catch { return null }
  if (!local) return null
  envoiEnCours = true
  try {
    const maj = await envoyer(local)
    if (maj.avatar === local) localStorage.removeItem(CLE_COMPTE(u.id))
    return maj
  } catch { return null } finally { envoiEnCours = false }
}
export const graineCompte = (u: { first_name?: string | null; last_name?: string | null; username?: string; id: number }) =>
  `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() || u.username || String(u.id)
export const initialesDe = (nom: string) => nom.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/* ---------- Photo : recadrage carré centré, 256 px, WebP (JPEG en repli) ---------- */
export const PHOTO_MAX_ENTREE = 10 * 1024 * 1024
const PHOTO_MAX_SORTIE = 190_000 // l'API accepte 200 000 caractères
export async function preparerPhoto(fichier: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(fichier.type)) throw new Error('Format non pris en charge : choisissez une photo JPEG, PNG ou WebP.')
  if (fichier.size > PHOTO_MAX_ENTREE) throw new Error('Photo trop lourde (10 Mo maximum).')
  const url = URL.createObjectURL(fichier)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode().catch(() => { throw new Error('Impossible de lire cette image.') })
    const cote = Math.min(img.naturalWidth, img.naturalHeight)
    const taille = 256
    const c = document.createElement('canvas')
    c.width = taille; c.height = taille
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('Votre navigateur ne permet pas de préparer la photo.')
    ctx.imageSmoothingQuality = 'high'
    // Recadrage centré, légèrement remonté (les visages sont souvent dans le haut de la photo)
    const sx = (img.naturalWidth - cote) / 2
    const sy = Math.max(0, (img.naturalHeight - cote) * 0.3)
    ctx.drawImage(img, sx, sy, cote, cote, 0, 0, taille, taille)
    for (const q of [0.85, 0.75, 0.6, 0.45]) {
      let out = c.toDataURL('image/webp', q)
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q)
      if (out.length <= PHOTO_MAX_SORTIE) return out
    }
    throw new Error('Photo trop détaillée : essayez une autre image.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
