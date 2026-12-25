// Cohérence classe / série : la série n'existe qu'au second cycle (2nde, 1ère, Tle, et équivalents anglophones).
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
const SECOND_CYCLE = /^(2nde|2de|seconde|1ere|premiere|tle|terminale|form (4|5|four|five)|lower sixth|upper sixth)\b/

export const classeAvecSerie = (classe: string) => SECOND_CYCLE.test(norm(classe))

// Prénom ou nom plausible : lettres, espaces, traits d'union et apostrophes ; pas de suite de consonnes au hasard
export function erreurNom(valeur: string, champ: 'Prénom' | 'Nom'): string {
  const v = valeur.trim()
  if (v.length < 2) return `${champ} : 2 caractères minimum.`
  if (!/^[\p{L}\p{M}][\p{L}\p{M}' ’.-]*$/u.test(v)) return `${champ} : lettres uniquement.`
  const lettres = norm(v).replace(/[^a-z]/g, '')
  if (lettres.length >= 4 && (!/[aeiouy]/.test(lettres) || /(.)\1{3}/.test(lettres))) return `${champ} : vérifiez l’orthographe.`
  return ''
}

// Fiche élève : premier problème trouvé, '' si tout est cohérent
export function erreurFicheEleve(f: { prenom: string; nom: string; classe_niveau: string; serie: string; etablissement_scolaire: string }, { identite = true, series = [] as string[] } = {}): string {
  if (identite) {
    const e = erreurNom(f.prenom, 'Prénom') || erreurNom(f.nom, 'Nom')
    if (e) return e
  }
  if (!f.classe_niveau.trim()) return 'Choisissez le niveau scolaire.'
  if (f.serie && !classeAvecSerie(f.classe_niveau)) return `Il n’y a pas de série en ${f.classe_niveau}.`
  if (f.serie && series.length > 0 && !series.includes(f.serie)) return 'Choisissez une série de la liste.'
  const etab = f.etablissement_scolaire.trim()
  if (etab && (etab.length < 3 || !/\p{L}{2}/u.test(etab))) return 'Établissement : indiquez le nom complet, ou laissez vide.'
  return ''
}
