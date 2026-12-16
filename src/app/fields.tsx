// Champs alimentés par GET /referentiels (adresse camerounaise, classes, matières)
import { Field, SelectOther } from './ui'
import { useReferentiels, type Adresse } from './referentiels'

// Ville → Arrondissement → Quartier (+ point de repère). Pas de code postal.
// `requis` : liste des niveaux obligatoires dans ce formulaire (ex. ville et quartier)
export function AdresseFields({ value, onChange, repere = true, requis = [] }: { value: Adresse; onChange: (a: Adresse) => void; repere?: boolean; requis?: ('ville' | 'arrondissement' | 'quartier')[] }) {
  const refs = useReferentiels()
  const geo = refs?.geographie.communes_et_quartiers ?? {}
  const villes = refs?.geographie.villes_principales ?? Object.keys(geo)
  const arrondissements = Object.keys(geo[value.ville] ?? {})
  const quartiers = geo[value.ville]?.[value.arrondissement] ?? []
  return (
    <>
      <SelectOther label="Ville" required={requis.includes('ville')} options={villes} value={value.ville}
        onChange={(ville) => onChange({ ...value, ville, arrondissement: '', quartier: '' })} />
      <SelectOther key={`a-${value.ville}`} label="Arrondissement" required={requis.includes('arrondissement')} options={arrondissements} value={value.arrondissement}
        onChange={(arrondissement) => onChange({ ...value, arrondissement, quartier: '' })} />
      <SelectOther key={`q-${value.ville}-${value.arrondissement}`} label="Quartier" required={requis.includes('quartier')} options={quartiers} value={value.quartier}
        onChange={(quartier) => onChange({ ...value, quartier })} />
      {repere && (
        <Field label="Point de repère précis">
          <input value={value.repere ?? ''} placeholder="Ex. face à la pharmacie du carrefour" onChange={(e) => onChange({ ...value, repere: e.target.value })} />
        </Field>
      )}
    </>
  )
}
