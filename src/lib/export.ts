// Outils communs d'export : téléchargement de fichier, cellules CSV sûres, impression d'un document HTML.
import { celluleSure } from './securite'

export function telecharger(contenu: BlobPart, type: string, nom: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([contenu], { type }))
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Cellule CSV : guillemets échappés, retours à la ligne aplatis, formules neutralisées (=, +, -, @)
export const cellule = (v: unknown) => `"${celluleSure(v).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`
// BOM UTF-8 + « ; » : ouverture directe dans Excel en français
export const csv = (lignes: unknown[][]) => '﻿' + lignes.map((l) => l.map(cellule).join(';')).join('\r\n')
export const telechargerCsv = (lignes: unknown[][], nom: string) => telecharger(csv(lignes), 'text/csv;charset=utf-8', nom)

// Échappement HTML de tout texte inséré dans un document imprimé
export const h = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()
export const aujourdhui = () => new Date().toISOString().slice(0, 10)

// Imprime un document dans un cadre caché : l'utilisateur choisit « Enregistrer en PDF » ou une imprimante
export function imprimer(html: string) {
  const f = document.createElement('iframe')
  f.setAttribute('aria-hidden', 'true')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(f)
  const doc = f.contentDocument!
  doc.open(); doc.write(html); doc.close()
  const lancer = () => {
    const w = f.contentWindow!
    w.addEventListener('afterprint', () => setTimeout(() => f.remove(), 0), { once: true })
    w.focus(); w.print()
    setTimeout(() => f.isConnected && f.remove(), 60_000)
  }
  const pret = () => Promise.all(Array.from(doc.images, (i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r }))).then(() => setTimeout(lancer, 50))
  if (doc.readyState === 'complete') pret()
  else f.onload = pret
}

// Logo des documents imprimés (adresse absolue : le document est écrit dans un cadre vide)
const LOGO_IMPRESSION = new URL(import.meta.env.BASE_URL + 'brand/Skillway_horizontal_clair.svg', location.origin).href

// Styles de base partagés par les documents imprimés (A4, en-tête, tuiles, tableaux)
export const STYLE_IMPRESSION = `
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11px/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #171717; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid #171717; }
  header .brand img { display: block; height: 34px; width: auto; margin-left: -4px; }
  header .meta { text-align: right; color: #555; font-size: 10px; }
  h1 { margin: 16px 0 2px; font-size: 20px; } .sub { margin: 0 0 14px; color: #555; }
  h2 { margin: 20px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: #333; break-after: avoid; }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .tile { padding: 9px 10px; border: 1px solid #e3e3e3; border-radius: 8px; break-inside: avoid; }
  .tile span { display: block; font-size: 9.5px; color: #666; } .tile b { display: block; margin: 2px 0; font-size: 14px; } .tile small { color: #666; }
  table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; }
  th { padding: 6px 8px; border-bottom: 1px solid #171717; font-size: 9.5px; text-align: left; text-transform: uppercase; letter-spacing: .03em; color: #444; }
  td { padding: 6px 8px; border-bottom: 1px solid #e6e6e6; vertical-align: top; }
  tr { break-inside: avoid; } .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .mu { color: #999; }
  footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e3e3e3; font-size: 9.5px; color: #777; }
`
export const enTete = (titre: string) => `<header>
  <div class="brand"><img src="${h(LOGO_IMPRESSION)}" alt="Skillway" width="1280" height="342"></div>
  <div class="meta">${h(titre)}<br>Édité le ${h(new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}</div>
</header>`
