// Fiche de séance : données communes à l'affichage, au partage (texte) et au PDF.
import { SEANCE_STATUT, dateFr, fcfa, type CompteRendu, type Course, type Mission } from './backend'

export type SheetRole = 'enseignant' | 'famille'
export type SheetData = {
  ref: string
  titre: string
  sousTitre: string
  statut: string
  infos: [string, string][]
  blocs: { titre: string; texte: string; ton?: 'ok' | 'er' }[]
  // Affichage à l'écran (structuré, sans doublons)
  eleve: string | null
  enseignant: string | null
  faits: { label: string; valeur: string; note?: string }[]
  details: [string, string][]
  pedago: { titre: string; texte: string }[]
  contestation: { motif: string | null; decision: string | null; part: string | null; partielle: boolean } | null
  etapes: { label: string; date: string | null; fait: boolean; ton?: 'ok' | 'er' | 'wn' }[]
  // Compte rendu de l'enseignant (texte + rubriques détaillées), affiché et téléchargeable seul
  compteRendu: { titre: string; texte: string; ton?: 'ok' | 'wn' }[]
  dateCompteRendu: string | null
}

// Rubriques du compte rendu détaillé (/reports), dans l'ordre de lecture
const RUBRIQUES: [keyof CompteRendu, string, ('ok' | 'wn')?][] = [
  ['notions_abordees', 'Notions abordées'],
  ['niveau_assimilation', 'Niveau d’assimilation'],
  ['attitude_concentration', 'Attitude et concentration'],
  ['progres_eleve', 'Progrès de l’élève', 'ok'],
  ['points_forts', 'Points forts', 'ok'],
  ['points_blocage', 'Points de blocage', 'wn'],
  ['points_amelioration', 'À améliorer', 'wn'],
  ['exercices_recommandes', 'Exercices recommandés'],
  ['recommandations', 'Recommandations'],
  ['remarques_parents', 'Message aux parents', 'ok'],
]
const meme = (a?: string | null, b?: string | null) => Boolean(a && b && a.trim() === b.trim())

const MODE: Record<string, string> = { presentiel: 'Présentiel (à domicile)', en_ligne: 'En ligne', hybride: 'Hybride' }
const minutes = (c: Course) => c.heures_declarees ?? c.duree_minutes
export const dureeTxt = (m: number) => {
  const h = Math.floor(m / 60)
  const r = m % 60
  return h ? `${h} h${r ? ` ${String(r).padStart(2, '0')}` : ''}` : `${r} min`
}
const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const jourLong = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const seanceRef = (c: Course) => `S-${String(c.id).padStart(5, '0')}`

export function statutLabel(c: Course, role: SheetRole) {
  if (c.status === 'planifiee' && c.is_past) return role === 'enseignant' ? 'À déclarer' : 'En attente du compte rendu'
  if (c.status === 'declaree') return role === 'famille' ? 'À confirmer' : 'En attente de la famille'
  return SEANCE_STATUT[c.status].label
}

export function buildSheet(c: Course, m: Mission | undefined, role: SheetRole, enseignant?: string | null, rapport?: CompteRendu | null): SheetData {
  const prevue = c.duree_minutes
  const reelle = minutes(c)
  const pct = c.pourcentage_facturation != null && c.pourcentage_facturation < 100 ? c.pourcentage_facturation : null
  const montant = role === 'enseignant' ? c.remuneration_enseignant : c.montant_cours
  const eleve = m?.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}`.trim() : null

  const infos: [string, string][] = [
    ['Date', jourLong(c.date_heure_debut).replace(/^./, (x) => x.toUpperCase())],
    ['Horaire', `${heure(c.date_heure_debut)} – ${heure(c.date_heure_fin)}`],
    ['Durée prévue', dureeTxt(prevue)],
  ]
  if (c.heures_declarees != null && c.heures_declarees !== prevue) infos.push(['Durée déclarée', dureeTxt(reelle)])
  if (m) infos.push(['Matière', [m.matiere, m.niveau ?? m.beneficiaire?.classe_niveau].filter(Boolean).join(' · ')])
  if (eleve) infos.push(['Élève', eleve])
  if (enseignant) infos.push(['Enseignant', enseignant])
  if (c.mode_cours) infos.push(['Modalité', MODE[c.mode_cours] ?? c.mode_cours])
  infos.push(['Statut', statutLabel(c, role)])
  // pourcentage_facturation : part facturée à la famille et rémunérée à l'enseignant
  const part = pct == null ? null : role === 'enseignant'
    ? (pct <= 0 ? 'Non rémunérée' : `Rémunérée à ${pct} %`)
    : (pct <= 0 ? 'Non facturée' : `Facturée à ${pct} %`)
  const montantVisible = montant != null && ['validee', 'declaree', 'contestee'].includes(c.status)
  if (montantVisible) {
    infos.push([role === 'enseignant' ? 'Rémunération' : 'Montant', `${fcfa(montant)}${part ? ` (${part.toLowerCase()})` : ''}`])
  }
  if (c.est_tardive) infos.push(['Déclaration', 'Tardive (plus de 48 h après le cours)'])

  // Compte rendu : texte de la séance + rubriques du rapport détaillé, sans doublons
  const compteRendu: SheetData['compteRendu'] = []
  const resume = c.compte_rendu || rapport?.contenu || null
  if (resume) compteRendu.push({ titre: 'Compte rendu de l’enseignant', texte: resume })
  if (rapport?.contenu && c.compte_rendu && !meme(rapport.contenu, c.compte_rendu)) compteRendu.push({ titre: 'Détail', texte: rapport.contenu })
  for (const [k, titre, ton] of RUBRIQUES) {
    const v = rapport?.[k] ?? (k === 'progres_eleve' ? c.progres_eleve : null)
    if (typeof v === 'string' && v.trim() && !compteRendu.some((b) => meme(b.texte, v))) compteRendu.push({ titre, texte: v, ton })
  }
  if (c.devoirs_donnes && !compteRendu.some((b) => meme(b.texte, c.devoirs_donnes))) compteRendu.push({ titre: 'Devoirs', texte: c.devoirs_donnes })

  const blocs: SheetData['blocs'] = []
  if (c.objectifs_seance) blocs.push({ titre: 'Objectifs de la séance', texte: c.objectifs_seance })
  for (const b of compteRendu) blocs.push({ titre: b.titre, texte: b.texte })
  if (c.motif_contestation) blocs.push({ titre: role === 'famille' ? 'Votre contestation' : 'Contestation de la famille', texte: c.motif_contestation, ton: 'er' })
  if (c.resolution_admin) blocs.push({ titre: `Décision de l’équipe Skillway${part ? ` · ${part}` : ''}`, texte: c.resolution_admin, ton: 'ok' })

  const fin = ['validee', 'annulee', 'absence_eleve', 'absence_enseignant'].includes(c.status)
  const etapes: SheetData['etapes'] = [
    { label: 'Séance planifiée', date: c.date_heure_debut, fait: true },
    { label: c.est_tardive ? 'Compte rendu envoyé (en retard)' : 'Compte rendu envoyé', date: c.date_declaration ?? null, fait: Boolean(c.date_declaration) || c.status !== 'planifiee', ton: c.est_tardive ? 'wn' : undefined },
  ]
  if (c.date_contestation || c.motif_contestation) etapes.push({ label: 'Contestée par la famille', date: c.date_contestation, fait: true, ton: 'er' })
  if (c.resolution_admin) etapes.push({ label: 'Arbitrée par l’équipe', date: null, fait: true })
  etapes.push({
    label: c.status === 'validee' ? (c.validation_automatique ? 'Validée automatiquement (72 h)' : 'Validée') : fin ? SEANCE_STATUT[c.status].label : 'Validation',
    date: c.date_validation ?? null,
    fait: fin,
    ton: c.status === 'validee' ? 'ok' : undefined,
  })

  // Vue écran : faits clés en tuiles, détails sans répéter le statut ni la date
  const debut = new Date(c.date_heure_debut)
  const faits: SheetData['faits'] = [
    { label: 'Date', valeur: debut.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/^./, (x) => x.toUpperCase()).replace('.', ''), note: String(debut.getFullYear()) },
    { label: 'Horaire', valeur: `${heure(c.date_heure_debut)} – ${heure(c.date_heure_fin)}` },
    { label: 'Durée', valeur: dureeTxt(reelle), note: c.heures_declarees != null && c.heures_declarees !== prevue ? `déclarée · ${dureeTxt(prevue)} prévues` : undefined },
  ]
  if (montantVisible) faits.push({ label: role === 'enseignant' ? 'Rémunération' : 'Montant', valeur: fcfa(montant), note: pct != null ? `${pct} % après arbitrage` : undefined })
  // Élève et enseignant sont dans l'en-tête ; la matière aussi quand elle sert de titre
  const titre = c.sujet || m?.matiere || 'Séance'
  const niveau = m?.niveau ?? m?.beneficiaire?.classe_niveau
  const details: [string, string][] = []
  if (m && titre !== m.matiere) details.push(['Matière', m.matiere])
  if (niveau) details.push(['Niveau', niveau])
  if (c.mode_cours) details.push(['Modalité', MODE[c.mode_cours] ?? c.mode_cours])
  if (c.est_tardive) details.push(['Déclaration', 'Tardive (plus de 48 h après le cours)'])
  // Hors compte rendu (affiché à part) : objectifs fixés avant la séance
  const pedago = c.objectifs_seance ? [{ titre: 'Objectifs de la séance', texte: c.objectifs_seance }] : []
  const contestation = c.motif_contestation || c.resolution_admin
    ? { motif: c.motif_contestation ?? null, decision: c.resolution_admin ?? null, part, partielle: pct != null }
    : null

  return {
    eleve, enseignant: enseignant ?? null, faits, details, pedago, contestation,
    ref: seanceRef(c),
    titre,
    sousTitre: [dateFr(c.date_heure_debut), heure(c.date_heure_debut), dureeTxt(reelle), m?.matiere, m?.beneficiaire?.prenom].filter(Boolean).join(' · '),
    statut: statutLabel(c, role),
    infos,
    blocs,
    etapes,
    compteRendu,
    dateCompteRendu: rapport?.date_soumission ?? c.date_declaration ?? null,
  }
}

// Résumé texte pour WhatsApp / e-mail / presse-papiers
export function sheetText(d: SheetData) {
  const lines = [`Fiche de séance ${d.ref} — Skillway`, d.titre, '', ...d.infos.map(([k, v]) => `• ${k} : ${v}`)]
  for (const b of d.blocs) lines.push('', `${b.titre} :`, b.texte)
  return lines.join('\n')
}

// Compte rendu seul, en texte (copie / partage / fichier .txt)
export function compteRenduText(d: SheetData) {
  const lines = [`Compte rendu de séance ${d.ref} — Skillway`, d.titre, d.sousTitre]
  if (d.eleve) lines.push(`Élève : ${d.eleve}`)
  if (d.enseignant) lines.push(`Enseignant : ${d.enseignant}`)
  if (d.dateCompteRendu) lines.push(`Rédigé le ${dateFr(d.dateCompteRendu, true)}`)
  for (const b of d.compteRendu) lines.push('', `${b.titre} :`, b.texte)
  return lines.join('\n')
}

// Déclenche le téléchargement d'un fichier généré dans le navigateur
export function telecharger(blob: Blob, nom: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nom
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/* ---------- PDF (jsPDF chargé à la demande) ---------- */

// Les polices standard du PDF ne couvrent que le Latin-1 : on remplace le reste
const NBSP = new RegExp('[\\u00a0\\u202f]', 'g')
const NON_LATIN1 = new RegExp('[^\\u0020-\\u00ff\\n]', 'g')
const pdfSafe = (s: string) => s
  .replace(NBSP, ' ')
  .replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '-')
  .replace(NON_LATIN1, '')

async function logoPng(): Promise<string | null> {
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'brand/Skillway_horizontal_clair.png')
    if (!r.ok) return null
    const b = await r.blob()
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = () => ok(null); fr.readAsDataURL(b) })
  } catch { return null }
}

// mode 'fiche' : toute la séance (infos, compte rendu, contestation, suivi)
// mode 'compte-rendu' : uniquement le compte rendu, avec l'en-tête d'identification
export async function sheetPdf(d: SheetData, mode: 'fiche' | 'compte-rendu' = 'fiche'): Promise<Blob> {
  const seul = mode === 'compte-rendu'
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const M = 18
  const CW = W - M * 2
  let y = 20
  const ink: [number, number, number] = [23, 23, 23]
  const mu: [number, number, number] = [110, 110, 120]
  const line: [number, number, number] = [225, 225, 230]
  const page = () => { doc.addPage(); y = 20 }
  const need = (h: number) => { if (y + h > 280) page() }

  // En-tête
  // Logo Skillway (PNG du kit, ratio 1280×342) ; texte de secours si l'image ne charge pas
  const logo = await logoPng()
  if (logo) doc.addImage(logo, 'PNG', M - 1.2, y - 7.5, 41.2, 11)
  else doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...ink).text('Skillway', M, y)
  doc.setFont('helvetica', 'normal').setTextColor(...mu)
  doc.setFontSize(9).text(pdfSafe(`${seul ? 'Compte rendu de séance' : 'Fiche de séance'}  ${d.ref}`), W - M, y, { align: 'right' })
  y += 10
  doc.setDrawColor(...line).setLineWidth(.3).line(M, y, W - M, y)
  y += 12

  doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(...ink)
  const t = doc.splitTextToSize(pdfSafe(d.titre), CW)
  doc.text(t, M, y)
  y += t.length * 8
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...mu).text(pdfSafe(d.sousTitre), M, y)
  y += 6
  // Pastille de statut
  doc.setFontSize(9)
  const sw = doc.getTextWidth(pdfSafe(d.statut)) + 8
  doc.setDrawColor(...line).setFillColor(245, 245, 247).roundedRect(M, y, sw, 6.5, 3, 3, 'FD')
  doc.setTextColor(...ink).text(pdfSafe(d.statut), M + 4, y + 4.5)
  y += 14

  // Informations (tableau clé / valeur) ; compte rendu seul : identification uniquement
  doc.setDrawColor(...line).setLineWidth(.2)
  const infos: [string, string][] = seul
    ? [
      ...d.infos.filter(([k]) => ['Date', 'Horaire', 'Matière', 'Élève', 'Enseignant'].includes(k)),
      ...(d.dateCompteRendu ? [['Rédigé le', dateFr(d.dateCompteRendu, true)] as [string, string]] : []),
    ]
    : d.infos
  for (const [k, v] of infos) {
    const val = doc.splitTextToSize(pdfSafe(v), CW - 52)
    const h = Math.max(1, val.length) * 5 + 4
    need(h)
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(...mu).text(pdfSafe(k), M, y + 5)
    doc.setTextColor(...ink).text(val, M + 52, y + 5)
    y += h
    doc.line(M, y, W - M, y)
  }
  y += 8

  // Blocs de texte
  const blocs = seul ? d.compteRendu.map((b) => ({ titre: b.titre, texte: b.texte, ton: b.ton === 'ok' ? 'ok' as const : undefined })) : d.blocs
  if (seul && blocs.length === 0) blocs.push({ titre: 'Compte rendu', texte: 'Le compte rendu n’a pas encore été rédigé.', ton: undefined })
  for (const b of blocs) {
    const body = doc.splitTextToSize(pdfSafe(b.texte), CW - 8)
    const h = body.length * 5 + 14
    need(Math.min(h, 60))
    if (b.ton === 'er') doc.setFillColor(255, 235, 235)
    else if (b.ton === 'ok') doc.setFillColor(235, 250, 239)
    else doc.setFillColor(248, 248, 250)
    doc.setDrawColor(...line).roundedRect(M, y, CW, h, 2.5, 2.5, 'FD')
    doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(...ink).text(pdfSafe(b.titre), M + 4, y + 7)
    doc.setFont('helvetica', 'normal').setFontSize(10).text(body, M + 4, y + 13)
    y += h + 5
  }

  // Suivi (fiche complète uniquement)
  if (!seul) {
  need(12 + d.etapes.length * 7)
  y += 2
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...ink).text('Suivi', M, y)
  y += 6
  for (const e of d.etapes) {
    if (e.fait) doc.setFillColor(...ink)
    else doc.setFillColor(255, 255, 255)
    doc.setDrawColor(...ink).circle(M + 1.6, y - 1.2, 1.4, e.fait ? 'F' : 'S')
    doc.setFont('helvetica', e.fait ? 'normal' : 'italic').setFontSize(9.5).setTextColor(...(e.fait ? ink : mu)).text(pdfSafe(e.label), M + 6, y)
    if (e.date) doc.setTextColor(...mu).text(pdfSafe(dateFr(e.date, true)), W - M, y, { align: 'right' })
    y += 7
  }
  }

  // Pied de page sur chaque page
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...mu)
    doc.text(pdfSafe(`Généré le ${dateFr(new Date().toISOString(), true)} depuis l'espace Skillway`), M, 290)
    doc.text(`${i} / ${n}`, W - M, 290, { align: 'right' })
  }
  return doc.output('blob')
}
