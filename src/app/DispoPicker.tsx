import { useId, useState } from 'react'
import { Icon } from './icons'
import './dispo-picker.css'

// Disponibilités saisies par créneaux (jour + heure de début + heure de fin, au quart d'heure).
// L'API stocke un texte : la valeur est sérialisée en « mer. 16h–18h, sam. 8h30–12h ».
// « Autre » : une précision libre ajoutée après les créneaux (ex. « selon l'emploi du temps »).
// Un ancien texte libre qui ne suit pas ce format est repris dans « Autre ».

const JOURS = [
  ['lun.', 'Lundi'], ['mar.', 'Mardi'], ['mer.', 'Mercredi'], ['jeu.', 'Jeudi'],
  ['ven.', 'Vendredi'], ['sam.', 'Samedi'], ['dim.', 'Dimanche'],
] as const
type Jour = (typeof JOURS)[number][0]
type Creneau = { jour: Jour; debut: number; fin: number } // minutes depuis minuit

const PREMIERE = 6 * 60
const DERNIERE = 22 * 60
const PAS = 15
const HEURES: number[] = []
for (let m = PREMIERE; m <= DERNIERE; m += PAS) HEURES.push(m)

const fmt = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
const serialiser = (cs: Creneau[], autre: string) =>
  [...cs.map((c) => `${c.jour} ${fmt(c.debut)}–${fmt(c.fin)}`), autre.trim()].filter(Boolean).join(', ')

const RE = /^(lun|mar|mer|jeu|ven|sam|dim)\.\s+(\d{1,2})h(\d{2})?\s*[–-]\s*(\d{1,2})h(\d{2})?$/i
// Créneaux en tête, puis le reste du texte (précision « Autre »)
function lire(v: string): { creneaux: Creneau[]; autre: string } {
  const parts = v.trim() ? v.split(',') : []
  const creneaux: Creneau[] = []
  let i = 0
  for (; i < parts.length; i++) {
    const m = RE.exec(parts[i].trim())
    if (!m) break
    const debut = +m[2] * 60 + +(m[3] ?? 0)
    const fin = +m[4] * 60 + +(m[5] ?? 0)
    if (fin <= debut) break
    creneaux.push({ jour: `${m[1].toLowerCase()}.` as Jour, debut, fin })
  }
  return { creneaux, autre: parts.slice(i).join(',').trim() }
}

export default function DispoPicker({ label = 'Disponibilités', value, onChange, optional }: {
  label?: string; value: string; onChange: (v: string) => void; optional?: boolean
}) {
  const titreId = useId()
  const { creneaux, autre } = lire(value)
  const [autreOuvert, setAutreOuvert] = useState(false)
  // Le texte « Autre » est gardé tel quel pendant la frappe (espaces compris)
  const [brouillon, setBrouillon] = useState<string | null>(null)
  const texteAutre = brouillon ?? autre
  const maj = (cs: Creneau[], a = texteAutre) => onChange(serialiser(cs, a))
  const montrerAutre = autreOuvert || autre !== ''

  const ajouter = () => {
    const pris = new Set(creneaux.map((c) => c.jour))
    const jour = (['mer.', 'sam.', 'lun.', 'mar.', 'jeu.', 'ven.', 'dim.'] as Jour[]).find((j) => !pris.has(j)) ?? 'mer.'
    const modele = creneaux[creneaux.length - 1]
    maj([...creneaux, { jour, debut: modele?.debut ?? 16 * 60, fin: modele?.fin ?? 18 * 60 }])
  }
  const changer = (i: number, patch: Partial<Creneau>) => {
    maj(creneaux.map((c, j) => {
      if (j !== i) return c
      const n = { ...c, ...patch }
      // Début déplacé après la fin : la fin suit (même durée, plafonnée à la dernière heure)
      if (n.fin <= n.debut) n.fin = Math.min(DERNIERE, n.debut + Math.max(60, c.fin - c.debut))
      if (n.fin <= n.debut) n.debut = n.fin - PAS
      return n
    }))
  }
  const retirer = (i: number) => maj(creneaux.filter((_, j) => j !== i))

  return (
    <div className="ks-f dp" role="group" aria-labelledby={titreId}>
      <span id={titreId}>{label}{optional && <em className="dp-opt"> (facultatif)</em>}</span>
      {creneaux.length > 0 && (
        <ul className="dp-list">
          {creneaux.map((c, i) => (
            <li key={i}>
              <select aria-label={`Jour du créneau ${i + 1}`} value={c.jour} onChange={(e) => changer(i, { jour: e.target.value as Jour })}>
                {JOURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <select aria-label={`Début du créneau ${i + 1}`} value={c.debut} onChange={(e) => changer(i, { debut: +e.target.value })}>
                {HEURES.slice(0, -1).map((m) => <option key={m} value={m}>{fmt(m)}</option>)}
              </select>
              <span className="dp-sep" aria-hidden="true">à</span>
              <select aria-label={`Fin du créneau ${i + 1}`} value={c.fin} onChange={(e) => changer(i, { fin: +e.target.value })}>
                {HEURES.filter((m) => m > c.debut).map((m) => <option key={m} value={m}>{fmt(m)}</option>)}
              </select>
              <button type="button" className="dp-del" onClick={() => retirer(i)} aria-label={`Retirer le créneau ${i + 1}`} title="Retirer">
                <Icon name="x" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {montrerAutre && (
        <div className="dp-autre">
          <input aria-label="Autre disponibilité (précisez)" value={texteAutre} autoFocus={autreOuvert && !autre}
            placeholder="Autre : ex. selon l’emploi du temps, pendant les vacances…" maxLength={300}
            onChange={(e) => { setBrouillon(e.target.value); maj(creneaux, e.target.value) }}
            onBlur={() => setBrouillon(null)} />
          <button type="button" className="dp-del" aria-label="Retirer la précision" title="Retirer"
            onClick={() => { setBrouillon(null); setAutreOuvert(false); maj(creneaux, '') }}>
            <Icon name="x" size={15} />
          </button>
        </div>
      )}
      <div className="dp-acts">
        <button type="button" className="ks-btn sm dp-add" onClick={ajouter}>
          <span aria-hidden="true">+</span> {creneaux.length ? 'Ajouter un créneau' : 'Ajouter une disponibilité'}
        </button>
        {!montrerAutre && (
          <button type="button" className="ks-btn sm dp-add" onClick={() => setAutreOuvert(true)}>
            <Icon name="pen" size={14} /> Autre
          </button>
        )}
      </div>
    </div>
  )
}
