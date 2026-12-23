// Villes couvertes par Skillway, regroupées par région, pour les pages « Mon agence ».
// Pas d'adresse physique ni d'horaires propres à une ville : l'équipe de conseillers est
// joignable sur une seule ligne, et les enseignants interviennent à domicile ou en ligne.
export type Agence = { slug: string; nom: string; region: string; quartiers?: string[] }

export const TELEPHONE = '+237 622 244 994'
export const TEL_HREF = 'tel:+237622244994'
export const HORAIRES = 'Du lundi au samedi, de 8 h à 19 h'

export const REGIONS: { nom: string; villes: Agence[] }[] = [
  { nom: 'Centre', villes: [{ slug: 'yaounde', nom: 'Yaoundé', region: 'Centre' }] },
  { nom: 'Littoral', villes: [{ slug: 'douala', nom: 'Douala', region: 'Littoral' }, { slug: 'edea', nom: 'Edéa', region: 'Littoral' }] },
  { nom: 'Ouest', villes: [{ slug: 'bafoussam', nom: 'Bafoussam', region: 'Ouest' }, { slug: 'dschang', nom: 'Dschang', region: 'Ouest' }] },
  { nom: 'Nord-Ouest', villes: [{ slug: 'bamenda', nom: 'Bamenda', region: 'Nord-Ouest' }] },
  { nom: 'Sud-Ouest', villes: [{ slug: 'buea', nom: 'Buea', region: 'Sud-Ouest' }, { slug: 'limbe', nom: 'Limbé', region: 'Sud-Ouest' }, { slug: 'kumba', nom: 'Kumba', region: 'Sud-Ouest' }] },
  { nom: 'Sud', villes: [{ slug: 'kribi', nom: 'Kribi', region: 'Sud' }, { slug: 'ebolowa', nom: 'Ebolowa', region: 'Sud' }] },
  { nom: 'Est', villes: [{ slug: 'bertoua', nom: 'Bertoua', region: 'Est' }] },
  { nom: 'Adamaoua', villes: [{ slug: 'ngaoundere', nom: 'Ngaoundéré', region: 'Adamaoua' }] },
  { nom: 'Nord', villes: [{ slug: 'garoua', nom: 'Garoua', region: 'Nord' }] },
  { nom: 'Extrême-Nord', villes: [{ slug: 'maroua', nom: 'Maroua', region: 'Extrême-Nord' }] },
]

export const AGENCES: Agence[] = REGIONS.flatMap((r) => r.villes)
export const GRANDES_VILLES = ['yaounde', 'douala', 'bafoussam']
export const lienAgence = (slug: string) => `/agence/${slug}`
export const lienDemande = (nom: string) => `/demande?city=${encodeURIComponent(nom)}`

const simple = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]/g, '')

// Ville tapée par le visiteur → agence, sans tenir compte des accents ni de la casse
export function trouverAgence(saisie: string): Agence | undefined {
  const q = simple(saisie)
  if (!q) return undefined
  return AGENCES.find((a) => simple(a.nom) === q) ?? AGENCES.find((a) => simple(a.nom).startsWith(q))
}

// Conseillers joignables maintenant ? (heure du Cameroun, lundi–samedi, 8 h–19 h)
export function ouvertMaintenant(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Douala', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date)
  const jour = parts.find((p) => p.type === 'weekday')?.value
  const heure = Number(parts.find((p) => p.type === 'hour')?.value)
  return jour !== 'Sun' && heure >= 8 && heure < 19
}

// Photos des villes : Wikimedia Commons, licences libres (attribution affichée sous la photo)
export const PHOTOS: Record<string, { alt: string; auteur: string; licence: string; source: string }> = {
  douala: { alt: 'Vue aérienne du boulevard de la Liberté à Douala', auteur: 'Batenorie', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Aerial_View_-_Boulevard_de_la_liberte%27_Douala_Cameroon.jpg' },
  yaounde: { alt: 'Cathédrale Notre-Dame-des-Victoires de Yaoundé', auteur: 'Z. NGNOGUE', licence: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Cath%C3%A9drale_notre_dame_de_victoire_de_Yaound%C3%A9_01.JPG' },
  bafoussam: { alt: 'Hôtel de ville de Bafoussam', auteur: 'Bamiboi', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:City_hall_of_Communaut%C3%A9_Urbaine_de_Bafoussam.jpg' },
  bamenda: { alt: 'Bamenda vue depuis la route de la montagne', auteur: 'Amcaja', licence: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Bamenda_from_mountain_road.jpg' },
  buea: { alt: 'Le mont Cameroun vu depuis Buea', auteur: 'Dabie Meboua Cécilia LaRose', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Silicon_Mountain_as_seen_in_Buea,_Cameroon_on_26-06-2019.jpg' },
  dschang: { alt: 'Le pont du Plaisir à Dschang', auteur: 'Pondjou', licence: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Pont_du_Plaisir.jpg' },
  ebolowa: { alt: "Cathédrale d'Abang à Ebolowa", auteur: 'Collection Groupe scolaire Rosa Verenini', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Cath%C3%A9drale_d%27Abang.jpg' },
  edea: { alt: "Cathédrale d'Edéa vue du ciel", auteur: 'Simbanematick', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Cathedrale_d%27Edea-vue_du_ciel_by_Simbanematick.jpg' },
  garoua: { alt: 'Une avenue de Garoua', auteur: 'Ibone08', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Image_de_Garoua.jpg' },
  kribi: { alt: 'Le port de pêche de Kribi', auteur: 'PRA', licence: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Kribi_-_port_de_p%C3%AAche.JPG' },
  kumba: { alt: 'Le parc central de Kumba', auteur: 'Betterfoto', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Kumba_main_park.jpg' },
  limbe: { alt: "Panorama sur l'océan à Limbé", auteur: 'Nadnad30', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Mer_panorama_limb%C3%A9.jpg' },
  maroua: { alt: 'Maroua vue depuis le mont Mayo Ibé', auteur: 'DDR237', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:VUE_DE_MAROUA_DU_MONT_MAYO_IB%C3%89_(EXTR%C3%8AME-NORD_CAMEROUN).jpg' },
  ngaoundere: { alt: 'Une rue de Ngaoundéré', auteur: 'Ruediger Nassauer', licence: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Street_scene_in_Ngaound%C3%A9r%C3%A9.jpg' },
  bertoua: { alt: 'Hôtel de ville de Bertoua', auteur: 'Serieminou', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Hotel_de_ville_de_Bertoua.jpg' },
}
