import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './MatieresSection.css'

// « Toutes les matières » : une carte par matière, filtrables par catégorie.
// Chaque carte ouvre le formulaire de demande avec la matière déjà cochée (/demande?subjects=…).
// Les noms de matières reprennent SUBJECTS (lib/teacherRequests) pour être reconnus par le formulaire.

type Categorie = 'toutes' | 'sciences' | 'langues' | 'lettres' | 'accompagnement'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ico = (enfants: ReactNode, taille = 28) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true" {...S}>{enfants}</svg>
)

const ICONES = {
  maths: ico(<><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M7 8.5h4M9 6.5v4M13.5 8.5h3.5M7.2 14.5l3.6 3.6M10.8 14.5l-3.6 3.6M13.5 15h3.5M13.5 17.6h3.5" /></>),
  physique: ico(<><circle cx="12" cy="12" r="1.6" /><ellipse cx="12" cy="12" rx="9" ry="3.6" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" /></>),
  svt: ico(<path d="M5 19c0-8.5 5.5-14 14-14 0 8.5-5.5 14-14 14zM5 19l8.5-8.5M10 14h3.5M13.5 10.5V14" />),
  informatique: ico(<path d="M5 5.5h14a1 1 0 0 1 1 1V15H4V6.5a1 1 0 0 1 1-1zM2.5 18.5h19M10 9l-2 2 2 2M14 9l2 2-2 2" />),
  anglais: ico(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" /></>),
  francais: ico(<path d="M3 5.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1v13c-3-1.2-6-1-9 1-3-2-6-2.2-9-1zM12 6.5v13M6 9.5h3M6 12.5h3M15 9.5h3M15 12.5h3" />),
  philosophie: ico(<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3zM12 7v3M10.5 8.5h3" />),
  histoire: ico(<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20" />),
  devoirs: ico(<path d="M8.5 4h7v3h-7zM8.5 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-2.5M8.5 12.5l2 2 4-4M8.5 17.5h7" />),
}

type Matiere = { nom: string; niveaux: string; cat: Exclude<Categorie, 'toutes'>; icone: keyof typeof ICONES }

const MATIERES: Matiere[] = [
  { nom: 'Mathématiques', niveaux: 'Du primaire au supérieur', cat: 'sciences', icone: 'maths' },
  { nom: 'Anglais', niveaux: 'Tous niveaux, GCE compris', cat: 'langues', icone: 'anglais' },
  { nom: 'Français', niveaux: 'Primaire, collège et lycée', cat: 'langues', icone: 'francais' },
  { nom: 'Physique-Chimie', niveaux: 'Collège, lycée et supérieur', cat: 'sciences', icone: 'physique' },
  { nom: 'SVT', niveaux: 'Collège et lycée', cat: 'sciences', icone: 'svt' },
  { nom: 'Informatique', niveaux: 'Élèves, étudiants et adultes', cat: 'sciences', icone: 'informatique' },
  { nom: 'Philosophie', niveaux: 'Terminale et supérieur', cat: 'lettres', icone: 'philosophie' },
  { nom: 'Histoire-Géo', niveaux: 'Primaire, collège et lycée', cat: 'lettres', icone: 'histoire' },
  { nom: 'Aide aux devoirs', niveaux: 'Suivi régulier à la maison', cat: 'accompagnement', icone: 'devoirs' },
]

const CATEGORIES: { id: Categorie; libelle: string }[] = [
  { id: 'toutes', libelle: 'Toutes' },
  { id: 'sciences', libelle: 'Sciences' },
  { id: 'langues', libelle: 'Langues' },
  { id: 'lettres', libelle: 'Lettres' },
  { id: 'accompagnement', libelle: 'Accompagnement' },
]

export default function MatieresSection() {
  const [cat, setCat] = useState<Categorie>('toutes')
  const liste = cat === 'toutes' ? MATIERES : MATIERES.filter((m) => m.cat === cat)

  return (
    <section className="mt" aria-labelledby="mt-title">
      <div className="mt-head">
        <h2 id="mt-title">Un enseignant pour chaque matière</h2>
        <p>Choisissez une matière, un conseiller vous rappelle.</p>
      </div>

      <div className="mt-cats" role="group" aria-label="Filtrer par catégorie">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" className={c.id === cat ? 'on' : ''} aria-pressed={c.id === cat} onClick={() => setCat(c.id)}>
            {c.libelle}
          </button>
        ))}
      </div>

      <ul className="mt-grille">
        {liste.map((m) => (
          <li key={m.nom}>
            <Link className="mt-carte" to={`/demande?subjects=${encodeURIComponent(m.nom)}`}>
              <span className="mt-ico">{ICONES[m.icone]}</span>
              <span className="mt-txt">
                <b>{m.nom}</b>
                <small>{m.niveaux}</small>
              </span>
              <svg className="mt-chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...S} strokeWidth={2}><path d="M9 6l6 6-6 6" /></svg>
            </Link>
          </li>
        ))}
      </ul>

      <Link className="mt-autre" to="/demande">
        Une autre matière ? Faites votre demande →
      </Link>
    </section>
  )
}
