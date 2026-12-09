import { useEffect, useRef, useState } from 'react'
import { Icon, type IconName } from './icons'
import './export-menu.css'

export type ExportChoix = { label: string; aide: string; icone: IconName; action: () => void }

// Bouton « Exporter » avec menu des formats (PDF, tableur…)
export default function ExportMenu({ choix, desactive, raison, className = '' }: {
  choix: ExportChoix[]; desactive?: boolean; raison?: string; className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="xm" ref={ref}>
      <button type="button" className={`ks-btn xm-btn ${className}`} aria-haspopup="menu" aria-expanded={open} disabled={desactive}
        title={desactive ? raison : undefined} onClick={() => setOpen((v) => !v)}>
        <Icon name="download" size={16} /> Exporter
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" className="xm-chev"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="xm-pop" role="menu">
          {choix.map((c) => (
            <button key={c.label} type="button" role="menuitem" onClick={() => { setOpen(false); c.action() }}>
              <Icon name={c.icone} size={16} /><span><b>{c.label}</b><small>{c.aide}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
