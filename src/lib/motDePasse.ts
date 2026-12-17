// Robustesse d'un mot de passe : 0 (trop court) à 4 (excellent)
export function force(pw: string) {
  if (!pw) return 0
  let s = pw.length >= 8 ? 1 : 0
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s += 1
  if (/\d/.test(pw)) s += 1
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s += 1
  return pw.length < 8 ? Math.min(s, 1) : s
}
export const FORCE = ['Trop court', 'Faible', 'Moyen', 'Bon', 'Excellent']
