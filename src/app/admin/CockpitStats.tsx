import { useState } from 'react'
import { ChartCard, ColumnChart, LineChart, RankedBars, SegmentedBar, StatTile, type Serie } from '../charts/Charts'
import { compact, nombre } from '../charts/format'
import {
  bucketLabel, getVisites, granulariteAuto, jours, loadBrut, metriques, periodePrecedente, presetPeriode, somme, variation,
  type Granularite, type Periode,
} from '../../lib/stats'
import { useApi } from '../../lib/useApi'
import { exporterStatsCsv, exporterStatsPdf, type StatsExport } from '../../lib/exportStats'
import ExportMenu from '../ExportMenu'
import '../charts/charts.css'

const PRESETS: [string, number][] = [['7 jours', 7], ['30 jours', 30], ['90 jours', 90], ['12 mois', 365]]
const GRANS: [Granularite, string][] = [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois']]
const fcfaC = (n: number) => `${compact(n)} FCFA`
const fcfaN = (n: number) => `${nombre(n)} FCFA`
const APPAREIL: Record<string, string> = { mobile: 'Mobile', tablette: 'Tablette', ordinateur: 'Ordinateur' }

// Section « Statistiques » du cockpit : un filtre de période qui pilote tuiles et graphiques
export default function CockpitStats({ titre = true }: { titre?: boolean }) {
  const [preset, setPreset] = useState<number | 'perso'>(30)
  const [perso, setPerso] = useState<Periode>(() => presetPeriode(30))
  const periode = preset === 'perso' ? perso : presetPeriode(preset)
  const [granChoisie, setGranChoisie] = useState<Granularite | null>(null)
  const gran = granChoisie ?? granulariteAuto(periode)
  const prec = periodePrecedente(periode)

  const data = useApi(async () => {
    const [brut, visites, visitesPrec] = await Promise.all([
      loadBrut(),
      getVisites(periode, gran).catch(() => null),
      getVisites(prec, gran).catch(() => null),
    ])
    return { m: metriques(brut, periode, gran), mp: metriques(brut, prec, gran), visites, visitesPrec }
  }, [periode.debut, periode.fin, gran])

  const d = data.data
  const labels = d ? d.m.keys.map((k) => bucketLabel(k, gran)) : []
  const courts = d ? d.m.keys.map((k) => bucketLabel(k, gran, true)) : []
  const v = d?.visites ?? null
  const vp = d?.visitesPrec ?? null
  const sansAudience = d != null && v == null
  const nbJours = jours(periode)

  const tiles = d ? [
    { label: 'Visites du site', valeur: v ? nombre(v.total_visites) : '—', delta: v && vp ? variation(v.total_visites, vp.total_visites) : null, spark: v?.series.map((s) => s.visites), sous: sansAudience ? 'Mesure d’audience à déployer' : undefined },
    { label: 'Visiteurs uniques', valeur: v ? nombre(v.visiteurs_uniques) : '—', delta: v && vp ? variation(v.visiteurs_uniques, vp.visiteurs_uniques) : null, spark: v?.series.map((s) => s.visiteurs), sous: sansAudience ? 'Mesure d’audience à déployer' : undefined },
    { label: 'Nouveaux parents', valeur: nombre(somme(d.m.parents)), delta: variation(somme(d.m.parents), somme(d.mp.parents)), spark: d.m.parents },
    { label: 'Nouveaux enseignants', valeur: nombre(somme(d.m.enseignants)), delta: variation(somme(d.m.enseignants), somme(d.mp.enseignants)), spark: d.m.enseignants },
    { label: 'Demandes reçues', valeur: nombre(somme(d.m.demandes)), delta: variation(somme(d.m.demandes), somme(d.mp.demandes)), spark: d.m.demandes },
    { label: 'Missions démarrées', valeur: nombre(somme(d.m.missions)), delta: variation(somme(d.m.missions), somme(d.mp.missions)), spark: d.m.missions },
    { label: 'Facturé', valeur: fcfaC(somme(d.m.facture)), delta: variation(somme(d.m.facture), somme(d.mp.facture)), spark: d.m.facture },
    { label: 'Encaissé', valeur: fcfaC(somme(d.m.encaisse)), delta: variation(somme(d.m.encaisse), somme(d.mp.encaisse)), spark: d.m.encaisse },
  ] : []

  const sVisites: Serie[] = v ? [
    { nom: 'Visites', valeurs: v.series.map((s) => s.visites), couleur: 1 },
    { nom: 'Visiteurs uniques', valeurs: v.series.map((s) => s.visiteurs), couleur: 2 },
  ] : []
  const sInscrits: Serie[] = d ? [{ nom: 'Parents', valeurs: d.m.parents, couleur: 1 }, { nom: 'Enseignants', valeurs: d.m.enseignants, couleur: 2 }] : []
  const sActivite: Serie[] = d ? [{ nom: 'Demandes', valeurs: d.m.demandes, couleur: 1 }, { nom: 'Missions démarrées', valeurs: d.m.missions, couleur: 2 }] : []
  const sFinance: Serie[] = d ? [{ nom: 'Facturé', valeurs: d.m.facture, couleur: 1 }, { nom: 'Encaissé', valeurs: d.m.encaisse, couleur: 2 }] : []
  // Labels des visites alignés sur les périodes renvoyées par le serveur
  const vLabels = v ? v.series.map((s) => bucketLabel(s.periode, gran)) : []
  const vCourts = v ? v.series.map((s) => bucketLabel(s.periode, gran, true)) : []
  const conversion = v && v.visiteurs_uniques > 0 && d ? Math.round((somme(d.m.demandes) / v.visiteurs_uniques) * 1000) / 10 : null
  const rien = (xs: number[]) => xs.every((x) => x === 0)
  // Données exportées : exactement ce qui est affiché (même période, même regroupement)
  const x: StatsExport | null = d && !data.loading ? { periode, precedente: prec, gran, m: d.m, mp: d.mp, visites: d.visites, visitesPrec: d.visitesPrec } : null

  return (
    <section className="cs">
      <div className="cs-head">
        {titre && <h2 className="ad-h">Statistiques</h2>}
        <p className="ks-sm ks-mu">Du {new Date(periode.debut).toLocaleDateString('fr-FR')} au {new Date(periode.fin).toLocaleDateString('fr-FR')} · comparé aux {nbJours} jours précédents</p>
      </div>

      {/* Filtres : une seule ligne, au-dessus de tout ce qu'ils pilotent */}
      <div className="cs-filters">
        <div className="ad-seg" role="radiogroup" aria-label="Période">
          {PRESETS.map(([l, n]) => (
            <button key={n} type="button" role="radio" aria-checked={preset === n} className={preset === n ? 'on' : ''} onClick={() => { setPreset(n); setGranChoisie(null) }}>{l}</button>
          ))}
          <button type="button" role="radio" aria-checked={preset === 'perso'} className={preset === 'perso' ? 'on' : ''} onClick={() => { setPerso(periode); setPreset('perso') }}>Personnalisée</button>
        </div>
        {preset === 'perso' && (
          <span className="cs-dates">
            <input type="date" className="ks-input" value={perso.debut} max={perso.fin} onChange={(e) => e.target.value && setPerso({ ...perso, debut: e.target.value })} aria-label="Début" />
            <span>→</span>
            <input type="date" className="ks-input" value={perso.fin} min={perso.debut} onChange={(e) => e.target.value && setPerso({ ...perso, fin: e.target.value })} aria-label="Fin" />
          </span>
        )}
        <label className="cs-gran">
          <span className="ks-sm ks-mu">Par</span>
          <select className="ks-input" value={gran} onChange={(e) => setGranChoisie(e.target.value as Granularite)} aria-label="Regrouper par">
            {GRANS.filter(([g]) => !(g === 'jour' && nbJours > 400)).map(([g, l]) => <option key={g} value={g}>{l}</option>)}
          </select>
        </label>
        <span className="cs-export">
          <ExportMenu desactive={!x} raison="Statistiques en cours de chargement" choix={x ? [
            { label: 'Rapport PDF', aide: 'Indicateurs, détail et audience, à imprimer', icone: 'receipt', action: () => exporterStatsPdf(x) },
            { label: 'Tableur (CSV)', aide: `Une ligne par ${gran}, pour Excel`, icone: 'folder', action: () => exporterStatsCsv(x) },
          ] : []} />
        </span>
      </div>

      {data.error && <p className="ks-err">{data.error} <button type="button" className="ks-btn sm" onClick={data.reload}>Réessayer</button></p>}
      {!d && data.loading && <p className="ks-state">Chargement des statistiques…</p>}

      {d && (
        <div className={`cs-body ${data.loading ? 'is-refreshing' : ''}`}>
          <div className="cs-tiles">
            {tiles.map((t) => <StatTile key={t.label} label={t.label} valeur={t.valeur} delta={t.delta} spark={t.spark} sousTexte={t.sous} />)}
          </div>

          <div className="cs-grid">
            <ChartCard titre="Visites du site" sousTitre={v ? `${nombre(v.total_visites)} visites · ${nombre(v.sessions)} sessions${conversion != null ? ` · ${String(conversion).replace('.', ',')} demande(s) pour 100 visiteurs` : ''}` : undefined}
              series={sVisites} labels={vLabels}
              vide={sansAudience ? 'La mesure d’audience n’est pas encore active sur le serveur (PR « analytics-visites »). Les visites s’afficheront ici dès son déploiement.' : v && v.total_visites === 0 ? 'Aucune visite enregistrée sur cette période.' : null}>
              {v && <LineChart series={sVisites} labels={vLabels} labelsCourts={vCourts} />}
            </ChartCard>

            <ChartCard titre="Nouveaux inscrits" sousTitre={`${nombre(somme(d.m.parents))} parent(s) · ${nombre(somme(d.m.enseignants))} enseignant(s)`}
              series={sInscrits} labels={labels} vide={rien(d.m.parents) && rien(d.m.enseignants) ? 'Aucune inscription sur cette période.' : null}>
              <ColumnChart series={sInscrits} labels={labels} labelsCourts={courts} />
            </ChartCard>

            <ChartCard titre="Demandes et missions" sousTitre="Demandes déposées et missions démarrées"
              series={sActivite} labels={labels} vide={rien(d.m.demandes) && rien(d.m.missions) ? 'Aucune demande ni mission sur cette période.' : null}>
              <LineChart series={sActivite} labels={labels} labelsCourts={courts} />
            </ChartCard>

            <ChartCard titre="Facturé et encaissé" sousTitre={`${fcfaN(somme(d.m.facture))} facturés · ${fcfaN(somme(d.m.encaisse))} encaissés`}
              series={sFinance} labels={labels} unite="FCFA" vide={rien(d.m.facture) && rien(d.m.encaisse) ? 'Aucune facture émise ni paiement reçu sur cette période.' : null}>
              <ColumnChart series={sFinance} labels={labels} labelsCourts={courts} format={fcfaN} />
            </ChartCard>

            {v && v.total_visites > 0 && (
              <>
                <ChartCard titre="Pages les plus vues" sousTitre="Top 10 sur la période">
                  <RankedBars items={v.pages.map((p) => ({ label: p.chemin, valeur: p.visites }))} />
                </ChartCard>
                <ChartCard titre="Appareils et provenance" sousTitre="Répartition des visites"
                  footer={v.referents.length > 0 && (
                    <div className="cs-refs">
                      <span className="ks-sm ks-mu">Sites d’origine</span>
                      <RankedBars items={v.referents.map((r) => ({ label: r.domaine, valeur: r.visites }))} />
                    </div>
                  )}>
                  <SegmentedBar parts={(['mobile', 'tablette', 'ordinateur'] as const).map((k, i) => ({ label: APPAREIL[k]!, valeur: v.appareils[k], couleur: (i + 1) as 1 | 2 | 3 }))} />
                </ChartCard>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
