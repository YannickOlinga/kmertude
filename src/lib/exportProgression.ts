// Export de la progression d'un élève : tableur (CSV) ou bilan imprimable (PDF via la fenêtre d'impression).
import { ASSIMILATION, ATTITUDE, libelle, type Evaluation, type Progression } from './progression'
import { aujourdhui, enTete, h, imprimer, slug, STYLE_IMPRESSION, telechargerCsv } from './export'

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const virgule = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
const TENDANCE = { hausse: 'En progrès', stable: 'Stable', baisse: 'En baisse' } as const

const nomFichier = (p: Progression, ext: string) => `progression-${slug(p.eleve?.prenom ?? 'eleve') || 'eleve'}-${aujourdhui()}.${ext}`

/* ---------- Tableur : une ligne par séance ---------- */
export function exporterCsv(p: Progression) {
  const head = ['Date', 'Matière', 'Durée (min)', 'Présence', 'Assimilation', 'Assimilation (/4)', 'Attitude', 'Attitude (/4)',
    'Notions abordées', 'Points de blocage', 'Exercices recommandés', 'Message aux parents']
  const lignes = p.evaluations.map((e) => [
    jour(e.date), e.matiere, e.duree ?? '', e.absence ? 'Absent' : 'Présent',
    e.absence ? '' : e.assimilation != null ? libelle(ASSIMILATION, e.assimilation) : e.assimilationTxt ?? '', virgule(e.absence ? null : e.assimilation),
    e.absence ? '' : e.attitude != null ? libelle(ATTITUDE, e.attitude) : e.attitudeTxt ?? '', virgule(e.absence ? null : e.attitude),
    e.notions, e.blocages, e.exercices, e.message,
  ])
  telechargerCsv([head, ...lignes], nomFichier(p, 'csv'))
}

/* ---------- Bilan imprimable ---------- */

// Courbe simple (1 à 4) des appréciations notées, en SVG
function courbe(evals: Evaluation[]) {
  const pts = evals.filter((e) => !e.absence && (e.assimilation != null || e.attitude != null))
  if (pts.length < 2) return ''
  const W = 680, H = 170, G = 92, D = 12, T = 10, B = 26
  const x = (i: number) => G + (i * (W - G - D)) / (pts.length - 1)
  const y = (v: number) => T + ((4 - v) * (H - T - B)) / 3
  const ligne = (k: 'assimilation' | 'attitude') => {
    let d = ''
    pts.forEach((e, i) => { const v = e[k]; if (v != null) d += `${d && pts[i - 1]?.[k] != null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}` })
    return d
  }
  const grilles = ASSIMILATION.map(([, l, v]) => `<line x1="${G}" x2="${W - D}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e6e6"/><text x="${G - 8}" y="${y(v) + 4}" text-anchor="end">${h(l)}</text>`).join('')
  const pas = Math.ceil(pts.length / 8)
  const dates = pts.map((e, i) => (i % pas === 0 || i === pts.length - 1
    ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${h(new Date(e.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))}</text>` : '')).join('')
  const points = (k: 'assimilation' | 'attitude', c: string) => pts.map((e, i) => (e[k] != null ? `<circle cx="${x(i)}" cy="${y(e[k]!)}" r="3.5" fill="${c}" stroke="#fff" stroke-width="1.5"/>` : '')).join('')
  return `<figure class="chart">
    <figcaption><span><i style="background:#5b3fd1"></i>Assimilation</span><span><i style="background:#c2610c"></i>Attitude</span></figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution des appréciations">${grilles}${dates}
      <path d="${ligne('assimilation')}" fill="none" stroke="#5b3fd1" stroke-width="2"/>
      <path d="${ligne('attitude')}" fill="none" stroke="#c2610c" stroke-width="2" stroke-dasharray="5 4"/>
      ${points('assimilation', '#5b3fd1')}${points('attitude', '#c2610c')}
    </svg></figure>`
}

export function bilanHtml(p: Progression) {
  const r = p.resume, e = p.eleve
  const periode = p.evaluations.length ? `${jour(p.evaluations[0].date)} au ${jour(p.evaluations[p.evaluations.length - 1].date)}` : ''
  const tuile = (l: string, v: string, s: string) => `<div class="tile"><span>${h(l)}</span><b>${h(v)}</b><small>${h(s)}</small></div>`
  const bilans = p.bilans.map((b) => `
    <article class="bilan">
      <h3>Bilan n°${h(b.numero_bilan)} <small>${h(jour(b.periode_debut))} → ${h(jour(b.periode_fin))} · ${h(b.nombre_seances_realisees)} séance(s), ${h(b.heures_totales_realisees)} h</small></h3>
      ${b.synthese_progression ? `<p>${h(b.synthese_progression)}</p>` : ''}
      ${[['Compétences acquises', b.competences_acquises], ['Points de vigilance', b.points_vigilance], ['Conseils aux parents', b.conseils_parents], ['Objectifs suivants', b.objectifs_prochain_cycle]]
        .filter(([, v]) => v).map(([l, v]) => `<p><b>${h(l)} :</b> ${h(v)}</p>`).join('')}
    </article>`).join('')
  const seances = [...p.evaluations].reverse().map((s) => `
    <tr${s.absence ? ' class="abs"' : ''}>
      <td class="nw">${h(jour(s.date))}</td>
      <td>${h(s.matiere)}</td>
      <td>${s.absence ? 'Absent' : h(s.assimilation != null ? libelle(ASSIMILATION, s.assimilation) : s.assimilationTxt ?? '—')}</td>
      <td>${s.absence ? '' : h(s.attitude != null ? libelle(ATTITUDE, s.attitude) : s.attitudeTxt ?? '—')}</td>
      <td>${[['Notions', s.notions], ['Blocages', s.blocages], ['Exercices', s.exercices], ['Message', s.message]]
        .filter(([, v]) => v).map(([l, v]) => `<div><b>${h(l)} :</b> ${h(v)}</div>`).join('') || '<span class="mu">—</span>'}</td>
    </tr>`).join('')

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${h(nomFichier(p, 'pdf').replace(/\.pdf$/, ''))}</title><style>
    ${STYLE_IMPRESSION}
    .chart { margin: 12px 0 0; padding: 10px; border: 1px solid #e3e3e3; border-radius: 8px; }
    .chart figcaption { display: flex; gap: 14px; margin-bottom: 4px; font-size: 10px; color: #333; }
    .chart figcaption i { display: inline-block; width: 14px; height: 3px; margin-right: 5px; vertical-align: middle; border-radius: 2px; }
    .chart svg { display: block; width: 100%; height: auto; } .chart text { font-size: 9.5px; fill: #666; }
    td { padding: 7px 8px; }
    tr.abs td { color: #777; } td div + div { margin-top: 2px; }
    .nw { white-space: nowrap; }
    .mat th:last-child, .mat td:last-child { text-align: right; }
    .bilan { margin: 0 0 8px; padding: 10px 12px; border: 1px solid #e3e3e3; border-radius: 8px; break-inside: avoid; }
    .bilan h3 { margin: 0 0 4px; font-size: 12px; } .bilan h3 small { font-weight: 400; color: #666; } .bilan p { margin: 3px 0 0; }
  </style></head><body>
    ${enTete('Bilan de progression')}
    <h1>${h(e?.nom_complet ?? e?.prenom ?? 'Élève')}</h1>
    <p class="sub">${h([e?.classe_niveau, e?.etablissement_scolaire].filter(Boolean).join(' · '))}${periode ? ` — séances du ${h(periode)}` : ''}</p>

    <div class="tiles">
      ${tuile('Assimilation moyenne', libelle(ASSIMILATION, r.assimilationMoy), r.assimilationMoy != null ? `${virgule(r.assimilationMoy)} / 4` : 'Non renseignée')}
      ${tuile('Attitude moyenne', libelle(ATTITUDE, r.attitudeMoy), r.attitudeMoy != null ? `${virgule(r.attitudeMoy)} / 4` : 'Non renseignée')}
      ${tuile('Tendance', r.tendance ? TENDANCE[r.tendance] : '—', r.tendance ? '3 dernières séances vs 3 précédentes' : 'Après 4 séances évaluées')}
      ${tuile('Séances suivies', String(r.nbSeances), `${virgule(r.heures)} h de cours · ${r.nbEvaluees} évaluée${r.nbEvaluees > 1 ? 's' : ''}`)}
    </div>
    ${courbe(p.evaluations)}

    ${r.parMatiere.length ? `<h2>Par matière</h2><table class="mat"><thead><tr><th>Matière</th><th>Séances</th><th>Assimilation moyenne</th></tr></thead><tbody>
      ${r.parMatiere.map((m) => `<tr><td>${h(m.matiere)}</td><td>${m.nb}</td><td>${h(libelle(ASSIMILATION, m.moyenne))} (${virgule(m.moyenne)} / 4)</td></tr>`).join('')}
    </tbody></table>` : ''}

    ${bilans ? `<h2>Bilans périodiques</h2>${bilans}` : ''}

    <h2>Appréciations séance par séance</h2>
    <table><thead><tr><th>Date</th><th>Matière</th><th>Assimilation</th><th>Attitude</th><th>Compte rendu</th></tr></thead><tbody>${seances}</tbody></table>

    <footer>Appréciations saisies par l’enseignant après chaque séance, de Insuffisant (1) à Excellent (4). Document personnel : à ne pas diffuser.</footer>
  </body></html>`
}

// Bilan imprimable : l'utilisateur choisit « Enregistrer en PDF » ou une imprimante
export const exporterPdf = (p: Progression) => imprimer(bilanHtml(p))
