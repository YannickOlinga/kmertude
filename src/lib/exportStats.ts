// Export des statistiques du back-office : rapport imprimable (PDF) ou tableur (CSV), pour la période affichée.
import { enTete, h, imprimer, STYLE_IMPRESSION, telechargerCsv } from './export'
import { bucketLabel, somme, variation, type Granularite, type Metriques, type Periode, type StatsVisites } from './stats'

export type StatsExport = {
  periode: Periode
  precedente: Periode
  gran: Granularite
  m: Metriques
  mp: Metriques
  visites: StatsVisites | null
  visitesPrec: StatsVisites | null
}

const GRAN = { jour: 'jour', semaine: 'semaine', mois: 'mois' } as const
const date = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR')
const nb = (n: number) => n.toLocaleString('fr-FR')
const evol = (a: number, b: number) => { const v = variation(a, b); return v == null ? '—' : `${v > 0 ? '+' : ''}${v} %` }
const nomFichier = (s: StatsExport, ext: string) => `statistiques-${s.periode.debut}-au-${s.periode.fin}.${ext}`

// Indicateurs : libellé, valeur sur la période, valeur sur la période précédente, unité
function indicateurs(s: StatsExport): [string, number | null, number | null, string][] {
  const { m, mp, visites: v, visitesPrec: vp } = s
  return [
    ['Visites du site', v?.total_visites ?? null, vp?.total_visites ?? null, ''],
    ['Visiteurs uniques', v?.visiteurs_uniques ?? null, vp?.visiteurs_uniques ?? null, ''],
    ['Sessions', v?.sessions ?? null, vp?.sessions ?? null, ''],
    ['Nouveaux parents', somme(m.parents), somme(mp.parents), ''],
    ['Nouveaux enseignants', somme(m.enseignants), somme(mp.enseignants), ''],
    ['Demandes reçues', somme(m.demandes), somme(mp.demandes), ''],
    ['Missions démarrées', somme(m.missions), somme(mp.missions), ''],
    ['Facturé', somme(m.facture), somme(mp.facture), 'FCFA'],
    ['Encaissé', somme(m.encaisse), somme(mp.encaisse), 'FCFA'],
  ]
}

// Une ligne par jour / semaine / mois, visites alignées sur les mêmes périodes
function detail(s: StatsExport) {
  const vis = new Map((s.visites?.series ?? []).map((x) => [x.periode.slice(0, 10), x]))
  return s.m.keys.map((k, i) => ({
    periode: bucketLabel(k, s.gran),
    visites: vis.get(k)?.visites ?? null,
    visiteurs: vis.get(k)?.visiteurs ?? null,
    parents: s.m.parents[i] ?? 0,
    enseignants: s.m.enseignants[i] ?? 0,
    demandes: s.m.demandes[i] ?? 0,
    missions: s.m.missions[i] ?? 0,
    facture: s.m.facture[i] ?? 0,
    encaisse: s.m.encaisse[i] ?? 0,
  }))
}

/* ---------- Tableur ---------- */
export function exporterStatsCsv(s: StatsExport) {
  const v = s.visites
  const L: unknown[][] = [
    ['Statistiques Kmertude'],
    ['Période', `du ${date(s.periode.debut)} au ${date(s.periode.fin)}`],
    ['Comparée à', `du ${date(s.precedente.debut)} au ${date(s.precedente.fin)}`],
    ['Édité le', new Date().toLocaleDateString('fr-FR')],
    [],
    ['Indicateur', 'Période', 'Période précédente', 'Évolution', 'Unité'],
    ...indicateurs(s).map(([l, a, b, u]) => [l, a ?? 'Non mesuré', b ?? 'Non mesuré', a != null && b != null ? evol(a, b) : '—', u]),
    [],
    [`Détail par ${GRAN[s.gran]}`],
    ['Période', 'Visites', 'Visiteurs uniques', 'Nouveaux parents', 'Nouveaux enseignants', 'Demandes', 'Missions démarrées', 'Facturé (FCFA)', 'Encaissé (FCFA)'],
    ...detail(s).map((r) => [r.periode, r.visites ?? '', r.visiteurs ?? '', r.parents, r.enseignants, r.demandes, r.missions, r.facture, r.encaisse]),
  ]
  if (v && v.total_visites > 0) {
    L.push([], ['Pages les plus vues'], ['Page', 'Visites'], ...v.pages.map((p) => [p.chemin, p.visites]))
    L.push([], ['Appareils'], ['Appareil', 'Visites'], ['Mobile', v.appareils.mobile], ['Tablette', v.appareils.tablette], ['Ordinateur', v.appareils.ordinateur])
    if (v.referents.length) L.push([], ['Sites d’origine'], ['Site', 'Visites'], ...v.referents.map((r) => [r.domaine, r.visites]))
  }
  telechargerCsv(L, nomFichier(s, 'csv'))
}

/* ---------- Rapport imprimable ---------- */
export function statsHtml(s: StatsExport) {
  const v = s.visites
  const fmt = (n: number | null, u: string) => (n == null ? '<span class="mu">Non mesuré</span>' : `${h(nb(n))}${u ? ` ${u}` : ''}`)
  const sens = (a: number | null, b: number | null) => {
    if (a == null || b == null) return '<span class="mu">—</span>'
    const x = variation(a, b)
    return x == null ? '<span class="mu">—</span>' : `<span class="${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${x > 0 ? '▲ +' : x < 0 ? '▼ ' : ''}${x} %</span>`
  }
  const rows = detail(s)
  const tot = (k: 'parents' | 'enseignants' | 'demandes' | 'missions' | 'facture' | 'encaisse') => nb(rows.reduce((t, r) => t + r[k], 0))
  const kpis = indicateurs(s)
  const tuiles = kpis.filter(([l]) => ['Visites du site', 'Nouveaux parents', 'Demandes reçues', 'Encaissé'].includes(l)).map(([l, a, b, u]) =>
    `<div class="tile"><span>${h(l)}</span><b>${fmt(a, u)}</b><small>${a != null && b != null ? `${h(evol(a, b))} vs période préc.` : 'Mesure d’audience non active'}</small></div>`).join('')

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${h(nomFichier(s, 'pdf').replace(/\.pdf$/, ''))}</title><style>
    ${STYLE_IMPRESSION}
    @page { size: A4 landscape; margin: 14mm 12mm; }
    .up { color: #15803d; } .down { color: #b42318; }
    .cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 22px; }
    .cols h2 { margin-top: 0; }
    tfoot td { border-top: 1px solid #171717; border-bottom: 0; font-weight: 700; }
  </style></head><body>
    ${enTete('Rapport statistique')}
    <h1>Statistiques</h1>
    <p class="sub">Du ${h(date(s.periode.debut))} au ${h(date(s.periode.fin))} · comparé à la période du ${h(date(s.precedente.debut))} au ${h(date(s.precedente.fin))}</p>
    <div class="tiles">${tuiles}</div>

    <h2>Indicateurs</h2>
    <table><thead><tr><th>Indicateur</th><th class="num">Période</th><th class="num">Période précédente</th><th class="num">Évolution</th></tr></thead><tbody>
      ${kpis.map(([l, a, b, u]) => `<tr><td>${h(l)}</td><td class="num">${fmt(a, u)}</td><td class="num">${fmt(b, u)}</td><td class="num">${sens(a, b)}</td></tr>`).join('')}
    </tbody></table>

    <h2>Détail par ${GRAN[s.gran]}</h2>
    <table><thead><tr><th>Période</th>${v ? '<th class="num">Visites</th><th class="num">Visiteurs</th>' : ''}<th class="num">Parents</th><th class="num">Enseignants</th><th class="num">Demandes</th><th class="num">Missions</th><th class="num">Facturé (FCFA)</th><th class="num">Encaissé (FCFA)</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${h(r.periode)}</td>${v ? `<td class="num">${r.visites == null ? '' : h(nb(r.visites))}</td><td class="num">${r.visiteurs == null ? '' : h(nb(r.visiteurs))}</td>` : ''}<td class="num">${nb(r.parents)}</td><td class="num">${nb(r.enseignants)}</td><td class="num">${nb(r.demandes)}</td><td class="num">${nb(r.missions)}</td><td class="num">${h(nb(r.facture))}</td><td class="num">${h(nb(r.encaisse))}</td></tr>`).join('')}
    </tbody><tfoot><tr><td>Total</td>${v ? `<td class="num">${h(nb(v.total_visites))}</td><td class="num">${h(nb(v.visiteurs_uniques))}</td>` : ''}<td class="num">${tot('parents')}</td><td class="num">${tot('enseignants')}</td><td class="num">${tot('demandes')}</td><td class="num">${tot('missions')}</td><td class="num">${tot('facture')}</td><td class="num">${tot('encaisse')}</td></tr></tfoot></table>

    ${v && v.total_visites > 0 ? `<div class="cols">
      <section><h2>Pages les plus vues</h2><table><tbody>${v.pages.map((p) => `<tr><td>${h(p.chemin)}</td><td class="num">${h(nb(p.visites))}</td></tr>`).join('')}</tbody></table></section>
      <section><h2>Appareils</h2><table><tbody>
        ${([['Mobile', v.appareils.mobile], ['Tablette', v.appareils.tablette], ['Ordinateur', v.appareils.ordinateur]] as [string, number][])
          .map(([l, n]) => `<tr><td>${l}</td><td class="num">${h(nb(n))}</td><td class="num mu">${v.total_visites ? Math.round((n / v.total_visites) * 100) : 0} %</td></tr>`).join('')}
      </tbody></table></section>
      <section><h2>Sites d’origine</h2>${v.referents.length ? `<table><tbody>${v.referents.map((r) => `<tr><td>${h(r.domaine)}</td><td class="num">${h(nb(r.visites))}</td></tr>`).join('')}</tbody></table>` : '<p class="mu">Accès direct uniquement.</p>'}</section>
    </div>` : ''}

    <footer>${v ? 'Mesure d’audience anonyme : ni adresse IP ni cookie.' : 'Visites non disponibles : la mesure d’audience n’est pas encore active sur le serveur.'} Montants en FCFA. Document interne, édité le ${h(new Date().toLocaleDateString('fr-FR'))}.</footer>
  </body></html>`
}

export const exporterStatsPdf = (s: StatsExport) => imprimer(statsHtml(s))
