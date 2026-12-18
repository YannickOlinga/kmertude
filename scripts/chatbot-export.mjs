// Export du contenu public du site pour le chatbot.
// Le site est une application JavaScript : on ouvre chaque page publique du build (dist/)
// dans Chrome sans interface, on lit le texte affiché, et on écrit dist/chatbot/site.json.
// Le backend relit ce fichier périodiquement pour rester à jour.
//
// Usage : npm run build && npm run chatbot:export
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright-core'

const PORT = 4317
const BASE = '/kmertude/'
const ORIGINE = `http://127.0.0.1:${PORT}`
const DEPART = ['/', '/demande', '/devenir-enseignant', '/en-primaire', '/au-college', '/au-lycee', '/dans-superieur', '/pour-adultes',
  '/mentions-legales', '/conditions-generales', '/donnees-personnelles', '/cookies']
// Espaces connectés et pages sans contenu utile : jamais lus
const EXCLUS = /^\/(client|enseignant|admin|login|register|auth|profil|messages|user-|chatbot)/
const MAX_PAGES = 60

const attendre = (ms) => new Promise((r) => setTimeout(r, ms))

// Serveur statique minimal : dist/ servi sous /kmertude/, retour sur index.html (routes de l'app)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.mp4': 'video/mp4' }
async function serveur() {
  const index = await readFile('dist/index.html')
  const srv = createServer(async (req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, ORIGINE).pathname)
    if (!chemin.startsWith(BASE)) { res.writeHead(404).end(); return }
    const relatif = normalize(chemin.slice(BASE.length)).replace(/^(\.\.[/\\])+/, '')
    try {
      const contenu = await readFile(join('dist', relatif))
      res.writeHead(200, { 'content-type': TYPES[extname(relatif)] ?? 'application/octet-stream' }).end(contenu)
    } catch {
      res.writeHead(200, { 'content-type': 'text/html' }).end(index)
    }
  })
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r))
  return { kill: () => srv.close() }
}

// Exécuté dans la page : sections (intertitre + texte visible) et liens internes
function lirePage() {
  const racine = document.querySelector('main') ?? document.body
  const retirer = 'header, footer, nav, script, style, noscript, svg, form, [aria-hidden="true"], .cookie-banner, .cb, .chatbot, .kb, dialog'
  const visible = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (e.matches?.(retirer)) return false
      const s = getComputedStyle(e)
      if (s.display === 'none' || s.visibility === 'hidden') return false
    }
    return true
  }
  const sections = []
  let courante = { titre: null, morceaux: [] }
  const pousser = () => {
    const texte = courante.morceaux.join(' ').replace(/\s+/g, ' ').trim()
    if (texte.length > 30) sections.push({ titre: courante.titre, texte })
  }
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT)
  let dernierBloc = null
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim()
    if (!t || !n.parentElement || !visible(n.parentElement)) continue
    const titre = n.parentElement.closest('h1, h2, h3')
    if (titre) {
      if (courante.titreEl !== titre) {
        pousser()
        courante = { titre: titre.textContent.replace(/\s+/g, ' ').trim(), titreEl: titre, morceaux: [] }
      }
      continue
    }
    const bloc = n.parentElement.closest('p, li, td, dd, dt, blockquote, h4, h5, h6, label, button, a, div')
    if (bloc !== dernierBloc && courante.morceaux.length && !/[.!?:;]$/.test(courante.morceaux.at(-1))) {
      courante.morceaux[courante.morceaux.length - 1] += '.'
    }
    dernierBloc = bloc
    courante.morceaux.push(t)
  }
  pousser()
  const titre = document.querySelector('main h1, h1')?.textContent.replace(/\s+/g, ' ').trim() || document.title
  const liens = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))
  return { titre, sections, liens }
}

const vitrine = await serveur()
const navigateur = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const contexte = await navigateur.newContext({ locale: 'fr-FR', viewport: { width: 1280, height: 900 } })
  // Bandeau cookies refusé d'office, langue française
  await contexte.addInitScript(() => {
    try { localStorage.setItem('km:consent', 'refuse'); localStorage.setItem('km:lang', 'fr') } catch { /* stockage indisponible */ }
  })
  const page = await contexte.newPage()
  const file = [...DEPART], vues = new Set(DEPART), pages = []
  while (file.length && pages.length < MAX_PAGES) {
    const chemin = file.shift()
    try {
      await page.goto(`${ORIGINE}${BASE}${chemin.replace(/^\//, '')}`, { waitUntil: 'networkidle', timeout: 30000 })
      // Défilement jusqu'en bas : sections chargées ou animées à l'apparition
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)) }
        window.scrollTo(0, 0)
      })
      await attendre(500)
      const { titre, sections, liens } = await page.evaluate(lirePage)
      // Page 404 du site : ignorée
      if (sections.length && titre !== 'Page introuvable') pages.push({ url: chemin, titre, sections })
      for (const href of liens) {
        if (!href || /^(mailto|tel|https?:|#)/.test(href)) continue
        let p = href.startsWith(BASE) ? '/' + href.slice(BASE.length) : href
        p = p.split(/[?#]/)[0].replace(/\/$/, '') || '/'
        if (p.startsWith('/') && !EXCLUS.test(p) && !vues.has(p)) { vues.add(p); file.push(p) }
      }
    } catch (e) {
      console.warn(`  ! ${chemin} : ${e.message.split('\n')[0]}`)
    }
  }
  const sortie = { version: 1, genere_le: new Date().toISOString(), base: BASE, pages }
  // dist/ : publié avec le site. public/ : copie versionnée, utilisée en développement
  // (npm run dev) et comme contenu de départ si l'export échoue en CI.
  const json = JSON.stringify(sortie)
  for (const dossier of ['dist/chatbot', 'public/chatbot']) {
    await mkdir(dossier, { recursive: true })
    await writeFile(join(dossier, 'site.json'), json)
  }
  const nb = pages.reduce((s, p) => s + p.sections.length, 0)
  console.log(`Chatbot : ${pages.length} pages, ${nb} sections → dist/ et public/chatbot/site.json`)
} finally {
  await navigateur.close()
  vitrine.kill()
}
