// Matières d'un enseignant : les premières, puis « +N… » ; la liste complète au survol
export default function MatieresTags({ specialites, max = 3 }: { specialites: string | null; max?: number }) {
  // Les niveaux enseignés sont ajoutés aux spécialités à l'inscription (« … — Niveaux : Collège, Lycée »)
  const toutes = (specialites ?? '').split(/\s*—\s*Niveaux/)[0]!.split(/[,;]/).map((x) => x.trim()).filter(Boolean)
  const reste = toutes.length - max
  return (
    <div className="ch-tags" title={toutes.join(', ')}>
      {toutes.slice(0, max).map((x) => <span key={x}>{x}</span>)}
      {reste > 0 && <span className="ad-tag-plus" aria-label={`et ${toutes.slice(max).join(', ')}`}>+{reste}…</span>}
    </div>
  )
}
