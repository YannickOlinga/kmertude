// Identifiants et mots de passe : sans aucun espace et en minuscules, à l'inscription comme à la connexion.
// Appliqué à chaque envoi au serveur, ce qui rend la saisie insensible aux majuscules et aux espaces.
export const normaliserIdentifiant = (v: string) => v.replace(/\s+/g, '').toLowerCase()
export const normaliserMotDePasse = (v: string) => v.replace(/\s+/g, '').toLowerCase()

// Robustesse d'un mot de passe (une fois normalisé) : 0 (trop court) à 4 (excellent)
export function force(brut: string) {
  const pw = normaliserMotDePasse(brut)
  if (!pw) return 0
  if (pw.length < 8) return 0
  let s = 1
  if (/[a-z]/.test(pw) && /\d/.test(pw)) s += 1
  if (/[^a-z0-9]/.test(pw)) s += 1
  if (pw.length >= 12) s += 1
  return s
}
export const FORCE = ['Trop court', 'Faible', 'Moyen', 'Bon', 'Excellent']
