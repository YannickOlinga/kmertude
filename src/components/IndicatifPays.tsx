import { PAYS, paysParCode, exempleTelephone, type Tel } from '../lib/telephone'
import './indicatif-pays.css'

// Liste des indicatifs : affiche « 🇨🇲 +237 », la liste ouverte montre le nom des pays.
// Le <select> natif (transparent, posé par-dessus) garde le clavier, le lecteur d'écran et la liste mobile.
// `fixe` : indicatif camerounais imposé (Mobile Money), sans liste.
export default function IndicatifPays({ value, onChange, id, fixe = false }: { value: string; onChange?: (code: string) => void; id?: string; fixe?: boolean }) {
  const p = paysParCode(fixe ? 'CM' : value)
  if (fixe) {
    return (
      <span className="ip ip-fixe" title="Numéro camerounais uniquement">
        <span className="ip-vue"><span className="ip-drapeau" aria-hidden="true">{p.drapeau}</span>+{p.indicatif}</span>
      </span>
    )
  }
  return (
    <span className="ip">
      <span className="ip-vue" aria-hidden="true">
        <span className="ip-drapeau">{p.drapeau}</span>+{p.indicatif}
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      </span>
      <select id={id} value={p.code} onChange={(e) => onChange?.(e.target.value)} aria-label="Indicatif du pays">
        {PAYS.map((x) => <option key={x.code} value={x.code}>{x.drapeau} {x.nom} (+{x.indicatif})</option>)}
      </select>
    </span>
  )
}

// Champ complet (indicatif + numéro) pour les formulaires des espaces (.ks-f)
export function ChampTelephone({ value, onChange, fixe = false, id }: { value: Tel; onChange: (t: Tel) => void; fixe?: boolean; id?: string }) {
  const pays = fixe ? 'CM' : value.pays
  return (
    <span className="ks-input tel-ks">
      <IndicatifPays value={pays} fixe={fixe} onChange={(c) => onChange({ ...value, pays: c })} />
      <input id={id} type="tel" inputMode="tel" autoComplete="tel-national" value={value.local}
        onChange={(e) => onChange({ ...value, local: e.target.value })} placeholder={exempleTelephone(pays)} />
    </span>
  )
}
