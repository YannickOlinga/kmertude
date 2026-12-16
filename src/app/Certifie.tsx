import './certifie.css'

// Badge « compte certifié » : bouclier vert coché (esprit badge de vérification LinkedIn).
// `label` ajoute le texte « Compte certifié » (titres, fiches) ; sans label, l'icône seule
// (listes, liens) avec info-bulle et texte pour les lecteurs d'écran.
export function BadgeCertifie({ size = 16, className = '', label = false }: { size?: number; className?: string; label?: boolean }) {
  const icone = (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M12 1.8 20.2 5v6.1c0 5.2-3.5 9.4-8.2 11.1-4.7-1.7-8.2-5.9-8.2-11.1V5z" fill="currentColor" />
      <path d="M8.2 12.2l2.6 2.6 5-5.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
  if (label) {
    return (
      <span className={`kc kc-lab ${className}`} title="Compte vérifié par l’équipe Kmertude">
        {icone}<span>Compte certifié</span>
      </span>
    )
  }
  return (
    <span className={`kc ${className}`} role="img" aria-label="Compte certifié" title="Compte certifié par Kmertude" style={{ width: size, height: size }}>
      {icone}
    </span>
  )
}
