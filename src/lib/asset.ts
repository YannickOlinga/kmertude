// Préfixe un chemin d'asset du dossier public/ avec la base Vite
// (ex: '/kmertude/' sur GitHub Pages, '/' en local) afin que les
// ressources se résolvent correctement quel que soit le sous-chemin.
export const asset = (path: string): string =>
  `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`

// Photos optimisées : chaque '/x.jpg' d'origine (jusqu'à 8000 px, 20 Mo) existe en WebP
// dans public/img/x-800.webp et x-1600.webp (≈ 30–200 Ko). Les originaux sont dans media-src/.
// Le navigateur choisit la taille via srcset/sizes.
const webp = (path: string, w: 800 | 1600) => asset(`/img/${path.replace(/^\/+/, '').replace(/\.(jpe?g|png)$/i, '')}-${w}.webp`)

export const img = (path: string, sizes = '(max-width: 640px) 100vw, 50vw') => ({
  src: webp(path, 1600),
  srcSet: `${webp(path, 800)} 800w, ${webp(path, 1600)} 1600w`,
  sizes,
})
