// Correspondances entre le site public et les espaces connectés

/** Recherche saisie sur le site public (/demande?offer=…&subjects=…) → préremplissage de /client/demande */
export function versDemandeClient(params: URLSearchParams): string {
  const out = new URLSearchParams()
  const matiere = params.get('subjects')?.split(',').find((s) => s && s !== 'Autre')
  if (matiere) out.set('matiere', matiere)
  const q = out.toString()
  return q ? `/client/demande?${q}` : '/client/demande'
}
