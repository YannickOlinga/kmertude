# Médias sources (non déployés)

Ce dossier contient les originaux haute définition. Il n'est **pas** servi par Vite : seul `public/` l'est.

Le site utilise des versions optimisées :

| Source | Version servie | Gain |
|---|---|---|
| `x.jpg` (jusqu'à 8000 px, 20 Mo) | `public/img/x-1600.webp` et `x-800.webp` (30–200 Ko) | ~99 % |
| `12724010-uhd_4096_2160_60fps.mp4` (4K 60 i/s, 16,8 Mo) | `public/video/hero-1920.mp4` (1,6 Mo) et `hero-1280.mp4` (0,7 Mo), sans son, 30 i/s | ~90 % |

Dans le code, une image s'affiche avec `img('/x.jpg')` (voir `src/lib/asset.ts`). Cette fonction renvoie `src`, `srcSet` et `sizes`.

## Ajouter ou remplacer une photo

```bash
cwebp -q 72 -resize 1600 0 media-src/x.jpg -o public/img/x-1600.webp
cwebp -q 68 -resize 800 0  media-src/x.jpg -o public/img/x-800.webp
```

`cwebp` s'installe avec `brew install webp`.

## Ré-encoder la vidéo du hero

Avec ffmpeg (`brew install ffmpeg`) :

```bash
ffmpeg -i media-src/12724010-uhd_4096_2160_60fps.mp4 -an -vf "scale=1920:-2:flags=lanczos,fps=30" \
  -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart public/video/hero-1920.mp4
ffmpeg -i media-src/12724010-uhd_4096_2160_60fps.mp4 -an -vf "scale=1280:-2:flags=lanczos,fps=30" \
  -c:v libx264 -preset slow -crf 29 -pix_fmt yuv420p -movflags +faststart public/video/hero-1280.mp4
ffmpeg -i media-src/12724010-uhd_4096_2160_60fps.mp4 -frames:v 1 -vf scale=1920:-2 poster.png \
  && cwebp -q 72 poster.png -o public/img/hero-poster-1920.webp \
  && cwebp -q 60 -resize 960 0 poster.png -o public/img/hero-poster-960.webp
```
