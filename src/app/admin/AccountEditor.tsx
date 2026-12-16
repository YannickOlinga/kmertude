import { useState } from 'react'
import { Field, Msg } from '../ui'
import { updateUser } from '../../lib/backend'
import type { User } from '../../lib/session'
import { isCanonicalPhone, normalizePhone } from '../../lib/teacherApplications'
import { errorMessage } from '../../lib/useApi'

// Gestion du compte utilisateur par l'admin : coordonnées + activation / désactivation
export default function AccountEditor({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const [f, setF] = useState({ first_name: user.first_name ?? '', last_name: user.last_name ?? '', email: user.email, phone: user.phone ?? '' })
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  const run = async (data: Parameters<typeof updateUser>[1], ok: string) => {
    setBusy(true)
    setMsg({})
    try { const u = await updateUser(user.id, data); setMsg({ ok }); onSaved(u) } catch (x) { setMsg({ error: errorMessage(x) }) } finally { setBusy(false) }
  }
  const save = () => {
    if (f.phone.trim() && !isCanonicalPhone(f.phone)) { setMsg({ error: 'Téléphone : 9 chiffres commençant par 6 (+237 6XX XX XX XX).' }); return }
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) { setMsg({ error: 'Email invalide.' }); return }
    void run({
      first_name: f.first_name.trim() || null, last_name: f.last_name.trim() || null, email: f.email.trim(),
      phone: f.phone.trim() ? normalizePhone(f.phone) : null,
    }, 'Coordonnées enregistrées.')
  }
  const toggle = () => {
    const off = user.is_active
    if (off && !window.confirm(`Désactiver le compte de ${user.full_name} ? La personne ne pourra plus se connecter.`)) return
    void run({ is_active: !off }, off ? 'Compte désactivé.' : 'Compte réactivé.')
  }

  return (
    <div className="ad-account">
      <div className="ks-g2">
        <Field label="Prénom"><input value={f.first_name} onChange={(e) => set('first_name', e.target.value)} /></Field>
        <Field label="Nom"><input value={f.last_name} onChange={(e) => set('last_name', e.target.value)} /></Field>
        <Field required label="Email"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Téléphone"><input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+237 6XX XX XX XX" /></Field>
      </div>
      <p className="ks-sm ks-mu" style={{ margin: '0 0 10px' }}>
        Identifiant : <b>{user.username}</b> · inscrit le {new Date(user.created_at).toLocaleDateString('fr-FR')}
      </p>
      <Msg {...msg} />
      <div className="ks-row">
        <button type="button" className={`ks-btn ${user.is_active ? 'er' : 'ok'}`} disabled={busy} onClick={toggle}>
          {user.is_active ? 'Désactiver le compte' : 'Réactiver le compte'}
        </button>
        <button type="button" className="ks-btn p" disabled={busy} onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}
