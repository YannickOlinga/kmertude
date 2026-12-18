import type { CompteRendu } from '../lib/backend'

// Rubriques d'un compte rendu de séance, dans l'ordre d'affichage (tone : ok / wn)
export const CHAMPS_RAPPORT: [keyof CompteRendu, string, string?][] = [
  ['notions_abordees', 'Notions abordées'],
  ['progres_eleve', 'Progrès de l’élève', 'ok'],
  ['points_forts', 'Points forts', 'ok'],
  ['points_blocage', 'Points de blocage', 'wn'],
  ['points_amelioration', 'À améliorer', 'wn'],
  ['exercices_recommandes', 'Exercices recommandés'],
  ['recommandations', 'Recommandations'],
  ['remarques_parents', 'Message aux parents', 'ok'],
]
