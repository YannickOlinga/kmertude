import './motif.css'

// Motif Skillway (charte graphique p. 15) : il reprend les formes du logo —
// le U, la tête ronde, l'arc et la diagonale du y.
// Règles : posé sur une seule zone, coupé net par le bord, jamais derrière un texte ou le logo.
// Le tirage est déterministe (graine) : le motif ne change pas d'un rendu à l'autre.

type Forme = 'u' | 'n' | 'c' | 'd' | 'arc' | 'creux' | 'rond' | 'diag' | 'tete' | 'vide'
type Teinte = 'vif' | 'soleil' | 'doux' | 'rose'

const FORMES: Forme[] = ['u', 'n', 'c', 'd', 'arc', 'creux', 'rond', 'diag', 'tete', 'u', 'n', 'c', 'rond', 'vide']
// Proportions : le vert domine, le jaune et le rose restent des touches
const TEINTES: Teinte[] = ['vif', 'vif', 'soleil', 'doux', 'doux', 'vif', 'soleil', 'doux', 'rose', 'vif', 'doux']

// Générateur pseudo-aléatoire simple (LCG) pour un motif stable
function tirage(graine: number) {
  let s = graine >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

// Une forme dans une case de 100 × 100 ; trait de 22, bouts ronds (« un seul trait », p. 4)
function dessin(f: Forme, x: number, y: number) {
  const t = `translate(${x} ${y})`
  const trait = { fill: 'none', strokeWidth: 22, strokeLinecap: 'round' as const }
  const u = 'M26 14 V52 A24 24 0 0 0 74 52 V14'
  switch (f) {
    case 'u': return <path transform={t} d={u} {...trait} />
    case 'n': return <path transform={`${t} rotate(180 50 50)`} d={u} {...trait} />
    case 'c': return <path transform={`${t} rotate(90 50 50)`} d={u} {...trait} />
    case 'd': return <path transform={t} d="M40 16 A34 34 0 0 1 40 84" {...trait} strokeLinecap="butt" />
    case 'arc': return <path transform={t} d="M16 76 A34 34 0 0 1 84 76" {...trait} strokeLinecap="butt" />
    case 'creux': return <path transform={t} d="M16 30 A34 34 0 0 0 84 30" {...trait} strokeLinecap="butt" />
    case 'rond': return <circle transform={t} cx="50" cy="50" r="30" />
    case 'diag': return <polygon transform={t} points="62,10 90,10 38,90 10,90" />
    case 'tete': return (
      <g transform={t}>
        <circle cx="50" cy="20" r="15" />
        <path d="M28 46 V62 A22 22 0 0 0 72 62 V46" {...trait} strokeWidth={18} />
      </g>
    )
    default: return null
  }
}

export default function Motif({ cols = 14, rows = 3, graine = 7, variante = 'sombre', className = '' }: {
  cols?: number
  rows?: number
  graine?: number
  /** sombre : sur vert forêt ; clair : sur blanc cassé (variante claire, p. 17) */
  variante?: 'sombre' | 'clair'
  className?: string
}) {
  const r = tirage(graine)
  const pas = 120
  const cases = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const f = FORMES[Math.floor(r() * FORMES.length)]
      const c = TEINTES[Math.floor(r() * TEINTES.length)]
      if (f === 'vide') continue
      cases.push(<g key={`${i}-${j}`} className={`mo-${c}`}>{dessin(f, i * pas + 10, j * pas + 10)}</g>)
    }
  }
  return (
    <svg
      className={`mo mo-${variante} ${className}`.trim()}
      viewBox={`0 0 ${cols * pas} ${rows * pas}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {cases}
    </svg>
  )
}
