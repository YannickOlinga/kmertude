import { asset } from '../lib/asset'
import './illu.css'

// Illustrations unDraw (public/undraw), recolorées au vert de la marque.
// Décoratives : le texte voisin porte le sens, d'où alt vide et aria-hidden.
export type IlluName = 'vide' | 'erreur' | 'introuvable' | 'messages' | 'envoye' | 'calendrier' | 'factures'
  | 'recherche' | 'securite' | 'double-auth' | 'termine' | 'lecture' | 'enseignement'

export function Illu({ name, size = 'md', className = '' }: { name: IlluName; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return <img className={`ks-illu ${size} ${className}`} src={asset(`/undraw/${name}.svg`)} alt="" aria-hidden="true" loading="lazy" decoding="async" />
}
