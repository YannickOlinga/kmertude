// Nom d'utilisateur généré à partir de l'identité : « prenom.nom », puis « prenom.nom2 », « prenom.nom3 »…
const slug = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '')

export function genererNomUtilisateur(prenom: string, nom: string, essai = 1): string {
  const base = [slug(prenom), slug(nom)].filter(Boolean).join('.').slice(0, 40)
  if (!base) return ''
  // Le serveur demande 3 caractères au minimum
  return `${base.padEnd(3, '0')}${essai > 1 ? essai : ''}`
}
// Proposition suivante quand celle-ci est déjà prise (paul.essomba → paul.essomba2 → paul.essomba3)
export function nomUtilisateurSuivant(actuel: string): string {
  const m = /^(.*?)(\d*)$/.exec(actuel)!
  return `${m[1]}${m[2] ? Number(m[2]) + 1 : 2}`
}
