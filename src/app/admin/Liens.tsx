import { Link } from 'react-router-dom'
import { EleveAvatar } from '../EleveAvatar'
import { BadgeCertifie } from '../Certifie'
import { avatarCompte, avatarDe, graineCompte, graineDe, initialesDe } from '../../lib/avatarEleve'
import { lienClient, lienEleve, lienEnseignant, useAnnuaire } from './annuaire'
import './liens.css'

// Liens croisés du back-office : un nom cliquable (avec pastille) vers la fiche famille, élève ou enseignant.
// `role` ajoute une petite étiquette (« Famille », « Élève », « Enseignant ») quand le contexte ne suffit pas.

type Props = { id: number | null | undefined; role?: boolean; avatar?: boolean; repli?: string }

export function LienFamille({ id, role, avatar = true, repli }: Props) {
  const a = useAnnuaire().data
  const u = id != null ? a?.familles.get(id) : undefined
  if (!u) return <span className="al-off">{repli ?? (id != null ? `Famille #${id}` : '—')}</span>
  const nom = u.full_name || u.username
  return (
    <Link to={lienClient(u)} className="al" title={`Fiche client de ${nom}`}>
      {avatar && <EleveAvatar avatar={avatarCompte(u)} graine={graineCompte(u)} texte={initialesDe(nom)} size={20} />}
      <span>{role && <em>Famille</em>}{nom}</span>
    </Link>
  )
}

export function LienEleve({ id, role, avatar = true, repli }: Props) {
  const a = useAnnuaire().data
  const b = id != null ? a?.eleves.get(id) : undefined
  if (!b) return <span className="al-off">{repli ?? (id != null ? `Élève #${id}` : '—')}</span>
  return (
    <Link to={lienEleve(b.id)} className="al" title={`Fiche de ${b.nom_complet}`}>
      {avatar && <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={20} />}
      <span>{role && <em>Élève</em>}{b.nom_complet}</span>
    </Link>
  )
}

export function LienEnseignant({ id, role, avatar = true, repli }: Props) {
  const a = useAnnuaire().data
  const e = id != null ? a?.enseignants.get(id) : undefined
  if (!e) return <span className="al-off">{repli ?? (id != null ? `Enseignant #${id}` : '—')}</span>
  return (
    <Link to={lienEnseignant(e.id)} className="al" title={`Fiche de ${e.user.full_name}`}>
      {avatar && <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={initialesDe(e.user.full_name)} size={20} />}
      <span>{role && <em>Enseignant</em>}{e.user.full_name}{e.statut_validation === 'valide' && <BadgeCertifie size={13} />}</span>
    </Link>
  )
}
