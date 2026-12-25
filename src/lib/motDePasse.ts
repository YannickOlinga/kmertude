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

// Conditions d'un nouveau mot de passe (inscription, changement, compte créé par l'admin).
// Les majuscules ne comptent pas (voir normalisation ci-dessus) : on n'en exige donc pas.
// Le serveur doit appliquer les mêmes règles : c'est lui qui fait foi.
export const MDP_MIN = 8
export const MDP_MAX = 64
const COURANTS = new Set(['password1', 'azerty123', 'qwerty123', 'motdepasse1', 'skillway1', 'skillway123', 'cameroun1', 'cameroun237', 'abcd1234', 'abc12345', 'a1234567'])
export const REGLES_MDP: { cle: string; label: string; ok: (pw: string) => boolean }[] = [
  { cle: 'longueur', label: '8 caractères minimum', ok: (pw) => pw.length >= MDP_MIN },
  { cle: 'lettre', label: 'Au moins une lettre', ok: (pw) => /\p{L}/u.test(pw) },
  { cle: 'chiffre', label: 'Au moins un chiffre', ok: (pw) => /\d/.test(pw) },
]
// Message d'erreur du premier critère non rempli, '' si le mot de passe convient
export function erreurMotDePasse(brut: string, identifiant = ''): string {
  const pw = normaliserMotDePasse(brut)
  const manque = REGLES_MDP.find((r) => !r.ok(pw))
  if (manque) return `Mot de passe : ${manque.label.toLowerCase()}.`
  if (pw.length > MDP_MAX) return '64 caractères maximum.'
  if (COURANTS.has(pw)) return 'Ce mot de passe est trop courant. Choisissez-en un autre.'
  if (identifiant && pw === normaliserIdentifiant(identifiant)) return 'Le mot de passe doit être différent du nom d’utilisateur.'
  return ''
}
