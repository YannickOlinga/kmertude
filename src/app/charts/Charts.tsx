// Graphiques du cockpit — SVG sans dépendance.
// Règles appliquées : marques fines (ligne 2 px, barres ≤ 24 px à bout arrondi 4 px), grille et axes discrets,
// infobulle au survol (réticule sur les courbes, barre survolée sinon), légende dès 2 séries,
// vue « Données » en tableau pour chaque graphique (lisibilité sans la couleur).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { compact, nombre } from './format'
import './charts.css'

export type Serie = { nom: string; valeurs: number[]; couleur: 1 | 2 | 3 }
const COLOR = (c: Serie['couleur']) => `var(--viz-s${c})`

// Graduations « rondes » : 0, 5, 10… / 0, 2 000, 4 000…
function ticks(max: number, n = 4) {
  if (max <= 0) return [0, 1]
  const brut = max / n
  const p = 10 ** Math.floor(Math.log10(brut))
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) ?? brut
  const out: number[] = []
  for (let v = 0; v <= max + pas * 0.001; v += pas) out.push(Math.round(v * 100) / 100)
  if (out[out.length - 1]! < max) out.push(out[out.length - 1]! + pas)
  return out
}

/* ---------- Taille du conteneur ---------- */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e!.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/* ---------- Carte de graphique : titre, légende, bascule Graphique / Données ---------- */

export function ChartCard({ titre, sousTitre, series, labels, unite, children, vide, footer, formatTable }: {
  titre: string
  sousTitre?: ReactNode
  series?: Serie[]
  labels?: string[]
  unite?: string
  children: ReactNode
  vide?: string | null
  footer?: ReactNode
  // Valeurs qualitatives (ex. 3 → Satisfaisant) : pas de ligne Total
  formatTable?: (n: number) => string
}) {
  const [table, setTable] = useState(false)
  const canTable = Boolean(series && labels)
  return (
    <section className="viz-card">
      <header className="viz-head">
        <div>
          <h3>{titre}</h3>
          {sousTitre && <p>{sousTitre}</p>}
        </div>
        {canTable && !vide && (
          <div className="viz-toggle" role="radiogroup" aria-label="Affichage">
            <button type="button" role="radio" aria-checked={!table} className={!table ? 'on' : ''} onClick={() => setTable(false)}>Graphique</button>
            <button type="button" role="radio" aria-checked={table} className={table ? 'on' : ''} onClick={() => setTable(true)}>Données</button>
          </div>
        )}
      </header>
      {series && series.length >= 2 && !vide && !table && (
        <ul className="viz-legend">
          {series.map((s) => <li key={s.nom}><i style={{ background: COLOR(s.couleur) }} aria-hidden="true" />{s.nom}</li>)}
        </ul>
      )}
      {vide ? <p className="viz-empty">{vide}</p> : table && series && labels ? (
        <div className="viz-table-wrap">
          <table className="viz-table">
            <thead><tr><th>Période</th>{series.map((s) => <th key={s.nom} className="num">{s.nom}{unite ? ` (${unite})` : ''}</th>)}</tr></thead>
            <tbody>
              {labels.map((l, i) => (
                <tr key={`${l}${i}`}><td>{l}</td>{series.map((s) => <td key={s.nom} className="num">{Number.isFinite(s.valeurs[i]) ? (formatTable ? formatTable(s.valeurs[i]!) : nombre(s.valeurs[i]!)) : '—'}</td>)}</tr>
              ))}
              {!formatTable && <tr className="tot"><td>Total</td>{series.map((s) => <td key={s.nom} className="num">{nombre(s.valeurs.filter(Number.isFinite).reduce((a, b) => a + b, 0))}</td>)}</tr>}
            </tbody>
          </table>
        </div>
      ) : children}
      {footer}
    </section>
  )
}

/* ---------- Infobulle ---------- */

function Tooltip({ x, y, w, titre, lignes }: { x: number; y: number; w: number; titre: string; lignes: { nom: string; valeur: string; couleur?: Serie['couleur'] }[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [tw, setTw] = useState(160)
  useEffect(() => { if (ref.current) setTw(ref.current.offsetWidth) }, [titre, lignes.length])
  const left = Math.min(Math.max(0, x + 12), Math.max(0, w - tw))
  const flip = x + 12 + tw > w
  return (
    <div ref={ref} className="viz-tip" style={{ left: flip ? Math.max(0, x - tw - 12) : left, top: Math.max(0, y - 10) }} role="status">
      <span className="viz-tip-t">{titre}</span>
      {lignes.map((l) => (
        <span key={l.nom} className="viz-tip-r">
          {l.couleur && <i style={{ background: COLOR(l.couleur) }} aria-hidden="true" />}
          <b>{l.valeur}</b><small>{l.nom}</small>
        </span>
      ))}
    </div>
  )
}

const M = { t: 12, r: 16, b: 28, l: 52 }

/* ---------- Courbes (évolution) ---------- */

export function LineChart({ series, labels, labelsCourts, hauteur = 220, format = nombre, aire = true, echelle }: {
  series: Serie[]
  labels: string[]
  labelsCourts?: string[]
  hauteur?: number
  format?: (n: number) => string
  aire?: boolean
  // Échelle fixe à graduations nommées (ex. 1 → Insuffisant … 4 → Excellent). NaN = pas de valeur (trou).
  echelle?: { max: number; graduations: [number, string][] }
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = labels.length
  const max = Math.max(1, ...series.flatMap((s) => s.valeurs.filter(Number.isFinite)))
  const tk = echelle ? [0, ...echelle.graduations.map(([v]) => v)] : ticks(max)
  const top = echelle ? echelle.max : tk[tk.length - 1]!
  const yLabel = (t: number) => (echelle ? echelle.graduations.find(([v]) => v === t)?.[1] ?? '' : compact(t))
  const ml = echelle ? 92 : M.l
  const iw = w - ml - M.r
  const ih = hauteur - M.t - M.b
  const x = (i: number) => ml + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => M.t + ih - (v / top) * ih
  const pas = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))))
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * w
    setHover(Math.min(n - 1, Math.max(0, Math.round(((px - ml) / Math.max(1, iw)) * (n - 1)))))
  }
  // Trous : une valeur manquante (NaN) interrompt la ligne
  const path = (s: Serie) => {
    let out = ''
    let lift = true
    s.valeurs.forEach((v, i) => {
      if (!Number.isFinite(v)) { lift = true; return }
      out += `${lift ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
      lift = false
    })
    return out
  }
  const fmt = (v: number) => (Number.isFinite(v) ? format(v) : '—')
  const principale = series[0]!
  return (
    <div className="viz-plot" ref={ref}>
      <svg width={w} height={hauteur} viewBox={`0 0 ${w} ${hauteur}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        role="img" aria-label={`${series.map((s) => s.nom).join(', ')} — ${n} périodes`} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1)); if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1)) }}
        onBlur={() => setHover(null)}>
        {tk.map((t) => (
          <g key={t}>
            <line x1={ml} x2={w - M.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={ml - 8} y={y(t)} className="viz-ytick" dy="0.32em">{yLabel(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % pas === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= pas * 0.6) ? (
          <text key={l} x={x(i)} y={hauteur - 8} className="viz-xtick" textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{(labelsCourts ?? labels)[i]}</text>
        ) : null)}
        {aire && series.length === 1 && principale.valeurs.every(Number.isFinite) && (
          <path d={`${path(principale)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={COLOR(principale.couleur)} opacity={0.1} />
        )}
        {/* La première série (principale) est dessinée en dernier : elle reste visible quand les courbes se confondent */}
        {[...series].reverse().map((s) => <path key={s.nom} d={path(s)} fill="none" stroke={COLOR(s.couleur)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {/* Points sur chaque valeur quand il y en a peu (échelles qualitatives) */}
        {echelle && n <= 40 && [...series].reverse().map((s) => s.valeurs.map((v, i) => Number.isFinite(v)
          ? <circle key={`p${s.nom}${i}`} cx={x(i)} cy={y(v)} r={4} fill={COLOR(s.couleur)} stroke="var(--viz-surface)" strokeWidth={2} /> : null))}
        {/* Point final de la série principale + sa valeur (étiquette directe, sobre) */}
        {n > 0 && hover == null && Number.isFinite(principale.valeurs[n - 1]) && (
          <circle cx={x(n - 1)} cy={y(principale.valeurs[n - 1]!)} r={4} fill={COLOR(principale.couleur)} stroke="var(--viz-surface)" strokeWidth={2} />
        )}
        {/* Points isolés (entourés de trous) : sinon invisibles */}
        {series.map((s) => s.valeurs.map((v, i) => Number.isFinite(v) && !Number.isFinite(s.valeurs[i - 1] ?? NaN) && !Number.isFinite(s.valeurs[i + 1] ?? NaN)
          ? <circle key={`${s.nom}${i}`} cx={x(i)} cy={y(v)} r={3} fill={COLOR(s.couleur)} /> : null))}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={M.t} y2={M.t + ih} className="viz-cross" />
            {series.map((s) => Number.isFinite(s.valeurs[hover]) && <circle key={s.nom} cx={x(hover)} cy={y(s.valeurs[hover]!)} r={4} fill={COLOR(s.couleur)} stroke="var(--viz-surface)" strokeWidth={2} />)}
          </g>
        )}
      </svg>
      {hover != null && (
        <Tooltip x={x(hover)} y={M.t} w={w} titre={labels[hover]!}
          lignes={series.map((s) => ({ nom: s.nom, valeur: fmt(s.valeurs[hover] ?? NaN), couleur: series.length > 1 ? s.couleur : undefined }))} />
      )}
    </div>
  )
}

/* ---------- Colonnes groupées (comparaison par période) ---------- */

export function ColumnChart({ series, labels, labelsCourts, hauteur = 220, format = nombre }: {
  series: Serie[]
  labels: string[]
  labelsCourts?: string[]
  hauteur?: number
  format?: (n: number) => string
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ i: number; s: number } | null>(null)
  const n = labels.length
  const max = Math.max(1, ...series.flatMap((s) => s.valeurs))
  const tk = ticks(max)
  const top = tk[tk.length - 1]!
  const iw = w - M.l - M.r
  const ih = hauteur - M.t - M.b
  const band = iw / Math.max(1, n)
  const gap = 2
  const bw = Math.max(2, Math.min(24, (band * 0.7 - gap * (series.length - 1)) / series.length))
  const groupe = bw * series.length + gap * (series.length - 1)
  const y = (v: number) => M.t + ih - (v / top) * ih
  const pas = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 60))))
  // Barre à bout arrondi (4 px), carrée à la base
  const bar = (x0: number, v: number) => {
    const h = Math.max(0, M.t + ih - y(v))
    if (h <= 0) return ''
    const r = Math.min(4, bw / 2, h)
    const yt = M.t + ih - h
    const yb = M.t + ih
    return `M${x0},${yb}V${yt + r}Q${x0},${yt} ${x0 + r},${yt}H${x0 + bw - r}Q${x0 + bw},${yt} ${x0 + bw},${yt + r}V${yb}Z`
  }
  return (
    <div className="viz-plot" ref={ref}>
      <svg width={w} height={hauteur} viewBox={`0 0 ${w} ${hauteur}`} onPointerLeave={() => setHover(null)} role="img"
        aria-label={`${series.map((s) => s.nom).join(', ')} — ${n} périodes`}>
        {tk.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={w - M.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
            <text x={M.l - 8} y={y(t)} className="viz-ytick" dy="0.32em">{compact(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => {
          const x0 = M.l + i * band + (band - groupe) / 2
          return (
            <g key={l}>
              {series.map((s, si) => (
                <path key={s.nom} d={bar(x0 + si * (bw + gap), s.valeurs[i] ?? 0)} fill={COLOR(s.couleur)}
                  className={hover && (hover.i !== i || hover.s !== si) ? 'viz-dim' : ''} />
              ))}
              {/* Zone de survol plus large que la marque : toute la bande */}
              {series.map((s, si) => (
                <rect key={`h${s.nom}`} x={M.l + i * band + (si * band) / series.length} y={M.t} width={band / series.length} height={ih}
                  fill="transparent" tabIndex={0} aria-label={`${labels[i]} · ${s.nom} : ${format(s.valeurs[i] ?? 0)}`}
                  onPointerEnter={() => setHover({ i, s: si })} onFocus={() => setHover({ i, s: si })} onBlur={() => setHover(null)} />
              ))}
              {(i % pas === 0) && <text x={M.l + i * band + band / 2} y={hauteur - 8} className="viz-xtick" textAnchor="middle">{(labelsCourts ?? labels)[i]}</text>}
            </g>
          )
        })}
      </svg>
      {hover && (
        <Tooltip x={M.l + hover.i * band + band / 2} y={y(series[hover.s]!.valeurs[hover.i] ?? 0) - 40} w={w} titre={labels[hover.i]!}
          lignes={series.map((s) => ({ nom: s.nom, valeur: format(s.valeurs[hover.i] ?? 0), couleur: series.length > 1 ? s.couleur : undefined })).filter((_, k) => series.length > 1 || k === hover.s)} />
      )}
    </div>
  )
}

/* ---------- Barres horizontales classées (une teinte) ---------- */

export function RankedBars({ items, format = nombre }: { items: { label: string; valeur: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.valeur))
  return (
    <ol className="viz-ranked">
      {items.map((it) => (
        <li key={it.label} title={`${it.label} : ${format(it.valeur)}`}>
          <span className="viz-ranked-l">{it.label}</span>
          <span className="viz-ranked-bar"><i style={{ width: `${Math.max(1.5, (it.valeur / max) * 100)}%` }} /></span>
          <b>{format(it.valeur)}</b>
        </li>
      ))}
    </ol>
  )
}

/* ---------- Barre segmentée haute (un tout en parts) ---------- */

export function SegmentedBar({ parts }: { parts: { label: string; valeur: number; couleur: Serie['couleur'] }[] }) {
  const total = parts.reduce((s, p) => s + p.valeur, 0)
  const [hover, setHover] = useState<number | null>(null)
  if (total === 0) return null
  const visibles = parts.filter((p) => p.valeur > 0)
  return (
    <div className="viz-seg-wrap">
      <div className="viz-seg" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round((p.valeur / total) * 100)} %`).join(', ')}>
        {visibles.map((p, i) => {
          const pct = (p.valeur / total) * 100
          return (
            <span key={p.label} style={{ width: `${pct}%`, background: COLOR(p.couleur) }} className={hover != null && hover !== i ? 'viz-dim' : ''}
              tabIndex={0} title={`${p.label} : ${nombre(p.valeur)} (${Math.round(pct)} %)`}
              onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
              {pct >= 14 && <em>{Math.round(pct)} %</em>}
            </span>
          )
        })}
      </div>
      <ul className="viz-legend">
        {parts.map((p) => <li key={p.label}><i style={{ background: COLOR(p.couleur) }} aria-hidden="true" />{p.label} <small>{nombre(p.valeur)}</small></li>)}
      </ul>
    </div>
  )
}

/* ---------- Mini-courbe (tuile) ---------- */

export function Sparkline({ valeurs }: { valeurs: number[] }) {
  const n = valeurs.length
  if (n < 2) return null
  const max = Math.max(1, ...valeurs)
  const W = 96
  const H = 28
  const pts = valeurs.map((v, i) => `${((i / (n - 1)) * (W - 4) + 2).toFixed(1)},${(H - 3 - (v / max) * (H - 6)).toFixed(1)}`)
  const last = pts[n - 1]!.split(',')
  return (
    <svg className="viz-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke="var(--viz-muted)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill="var(--viz-s1)" stroke="var(--viz-surface)" strokeWidth={1.5} />
    </svg>
  )
}

/* ---------- Tuile statistique ---------- */

export function StatTile({ label, valeur, delta, hausseBonne = true, spark, sousTexte }: {
  label: string
  valeur: string
  delta?: number | null
  hausseBonne?: boolean
  spark?: number[]
  sousTexte?: string
}) {
  const sens = delta == null || delta === 0 ? 'eq' : (delta > 0) === hausseBonne ? 'up' : 'down'
  return (
    <div className="viz-tile">
      <span className="viz-tile-l">{label}</span>
      <b className="viz-tile-v">{valeur}</b>
      <span className="viz-tile-f">
        {delta == null
          ? <small className="viz-delta eq">{sousTexte ?? 'Pas de comparaison'}</small>
          : <small className={`viz-delta ${sens}`}>{delta > 0 ? '▲' : delta < 0 ? '▼' : '='} {delta > 0 ? '+' : ''}{delta} % <span title="par rapport à la période précédente de même durée">vs préc.</span></small>}
        {spark && <Sparkline valeurs={spark} />}
      </span>
    </div>
  )
}
