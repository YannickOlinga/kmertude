import './certifie.css'

const ROSETTE = '12.00,1.00 14.51,2.63 17.50,2.47 18.86,5.14 21.53,6.50 21.37,9.49 23.00,12.00 21.37,14.51 21.53,17.50 18.86,18.86 17.50,21.53 14.51,21.37 12.00,23.00 9.49,21.37 6.50,21.53 5.14,18.86 2.47,17.50 2.63,14.51 1.00,12.00 2.63,9.49 2.47,6.50 5.14,5.14 6.50,2.47 9.49,2.63'

// Pastille bleue « profil certifié » (rosette + coche), à placer juste après un nom.
// Lue « Profil certifié » par les lecteurs d'écran, info-bulle au survol.
export function BadgeCertifie({ size = 16, className = '', titre = 'Profil certifié par Kmertude' }: { size?: number; className?: string; titre?: string }) {
  return (
    <span className={`kc ${className}`} role="img" aria-label="Profil certifié" title={titre} style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
        <polygon points={ROSETTE} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
