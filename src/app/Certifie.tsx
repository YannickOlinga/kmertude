import './certifie.css'

// Badge « compte certifié » : rosette verte festonnée et coche blanche (esprit badge vérifié de WhatsApp).
// Icône seule partout ; le message s'affiche en info-bulle au survol ou au focus clavier.
// `label` garde la version pastille (titres, fiches), sans texte visible.
// Rosette à 12 festons (24 sommets alternés), adoucie par un trait arrondi de la même couleur
const ROSETTE = 'M12 1L14.41 3.02L17.5 2.47L18.58 5.42L21.53 6.5L20.98 9.59L23 12L20.98 14.41L21.53 17.5L18.58 18.58L17.5 21.53L14.41 20.98L12 23L9.59 20.98L6.5 21.53L5.42 18.58L2.47 17.5L3.02 14.41L1 12L3.02 9.59L2.47 6.5L5.42 5.42L6.5 2.47L9.59 3.02Z'

// `equipe` : badge bleu des comptes officiels de l'équipe Kmertude (administrateurs)
export function BadgeCertifie({ size = 16, className = '', label = false, equipe = false }: { size?: number; className?: string; label?: boolean; equipe?: boolean }) {
  const texte = equipe ? 'Compte officiel de l’équipe Kmertude' : label ? 'Compte vérifié par l’équipe Kmertude' : 'Compte certifié par Kmertude'
  return (
    <span className={`kc ${label ? 'kc-lab' : ''} ${equipe ? 'kc-equipe' : ''} ${className}`} role="img" aria-label={texte} data-tip={texte} tabIndex={label ? 0 : undefined}
      style={label ? undefined : { width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
        <path d={ROSETTE} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
