import { useEffect, useRef, useState } from 'react'
import { Icon } from './icons'
import './export-menu.css'

// Bouton « Partager » : partage natif (mobile), copie du lien, e-mail ou WhatsApp.
// Seul le lien de la page est partagé : il reste réservé aux personnes connectées avec les droits.
export default function PartageMenu({ titre, texte, className = '' }: { titre: string; texte?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  const [copie, setCopie] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const url = window.location.href
  const message = `${texte ?? titre} : ${url}`
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])

  const copier = async () => {
    try { await navigator.clipboard.writeText(url) } catch {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopie(true); window.setTimeout(() => setCopie(false), 2000)
  }
  const natif = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const choix = [
    ...(natif ? [{ label: 'Partager…', aide: 'Applications de l’appareil', icone: 'share' as const, action: () => { void navigator.share({ title: titre, text: texte ?? titre, url }).catch(() => {}) } }] : []),
    { label: 'Copier le lien', aide: 'À coller dans un message', icone: 'link' as const, action: () => { void copier() } },
    { label: 'Par e-mail', aide: 'Ouvre votre messagerie', icone: 'mail' as const, action: () => { window.location.href = `mailto:?subject=${encodeURIComponent(titre)}&body=${encodeURIComponent(message)}` } },
    { label: 'Par WhatsApp', aide: 'Envoyer le lien', icone: 'chat' as const, action: () => { window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer') } },
  ]

  return (
    <div className="xm" ref={ref}>
      <button type="button" className={`ks-btn xm-btn ${className}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Icon name={copie ? 'check' : 'share'} size={16} /> {copie ? 'Lien copié' : 'Partager'}
      </button>
      {open && (
        <div className="xm-pop" role="menu">
          {choix.map((c) => (
            <button key={c.label} type="button" role="menuitem" onClick={() => { setOpen(false); c.action() }}>
              <Icon name={c.icone} size={16} /><span><b>{c.label}</b><small>{c.aide}</small></span>
            </button>
          ))}
          <p className="xm-note">Le lien ne s’ouvre que pour un compte administrateur.</p>
        </div>
      )}
    </div>
  )
}
