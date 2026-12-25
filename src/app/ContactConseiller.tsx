import { Icon } from './icons'
import { TEL_HREF, TELEPHONE } from '../lib/agences'

// Joindre l'équipe par téléphone (la messagerie a été retirée des espaces)
export default function ContactConseiller({ className = 'ks-btn p' }: { className?: string }) {
  return <a href={TEL_HREF} className={className} title={TELEPHONE}><Icon name="phone" size={15} /> Appeler mon conseiller</a>
}
