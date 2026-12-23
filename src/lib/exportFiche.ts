// Export d'une fiche (client, enseignant) : PDF mis en page (impression) ou tableur CSV.
// Même description pour les deux formats : tuiles de chiffres clés, blocs « champ : valeur » et tableaux.
import { aujourdhui, enTete, h, imprimer, slug, STYLE_IMPRESSION, telechargerCsv } from './export'

export type BlocFiche =
  | { titre: string; champs: [string, string][] }
  | { titre: string; entetes: string[]; lignes: string[][]; vide?: string }

export type Fiche = {
  type: string // « Fiche client », « Fiche enseignant »
  nom: string
  sousTitre?: string
  tuiles: { label: string; valeur: string; detail?: string }[]
  blocs: BlocFiche[]
}

const STYLE_FICHE = `
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; margin: 0; }
  dl div { padding: 5px 0; border-bottom: 1px solid #eee; break-inside: avoid; }
  dt { font-size: 9.5px; color: #666; } dd { margin: 1px 0 0; font-weight: 600; }
  .vide { color: #999; font-style: italic; }
`

export function exporterFichePdf(f: Fiche) {
  const blocs = f.blocs.map((b) => {
    if ('champs' in b) {
      return `<h2>${h(b.titre)}</h2><dl>${b.champs.map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v || '—')}</dd></div>`).join('')}</dl>`
    }
    if (!b.lignes.length) return `<h2>${h(b.titre)}</h2><p class="vide">${h(b.vide ?? 'Aucun élément.')}</p>`
    return `<h2>${h(b.titre)}</h2><table><thead><tr>${b.entetes.map((e) => `<th>${h(e)}</th>`).join('')}</tr></thead>
      <tbody>${b.lignes.map((l) => `<tr>${l.map((c) => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  }).join('')
  imprimer(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${h(`${f.type} — ${f.nom}`)}</title>
    <style>${STYLE_IMPRESSION}${STYLE_FICHE}</style></head><body>
    ${enTete(f.type)}
    <h1>${h(f.nom)}</h1>${f.sousTitre ? `<p class="sub">${h(f.sousTitre)}</p>` : ''}
    <div class="tiles">${f.tuiles.map((t) => `<div class="tile"><span>${h(t.label)}</span><b>${h(t.valeur)}</b>${t.detail ? `<small>${h(t.detail)}</small>` : ''}</div>`).join('')}</div>
    ${blocs}
    <footer>Document confidentiel — usage interne de l’équipe Skillway.</footer>
  </body></html>`)
}

export function exporterFicheCsv(f: Fiche) {
  const lignes: unknown[][] = [['Rubrique', 'Champ', 'Valeur']]
  for (const t of f.tuiles) lignes.push(['Chiffres clés', t.label, [t.valeur, t.detail].filter(Boolean).join(' · ')])
  for (const b of f.blocs) {
    if ('champs' in b) for (const [k, v] of b.champs) lignes.push([b.titre, k, v])
    else for (const l of b.lignes) lignes.push([b.titre, l[0], l.slice(1).join(' · ')])
  }
  telechargerCsv(lignes, `${slug(f.type)}-${slug(f.nom)}-${aujourdhui()}.csv`)
}
