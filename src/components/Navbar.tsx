import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './navbar.css'
import Button from './Button.tsx'
import Logo from './Logo'
import LangToggle from '../app/LangToggle'
import { BadgeCertifie } from '../app/Certifie'
import { HOME_BY_ROLE, displayName, logout, useSession } from '../lib/session'
import { EleveAvatar } from '../app/EleveAvatar'
import { avatarCompte, graineCompte, initialesDe } from '../lib/avatarEleve'

function LogoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

export default function Navbar() {
  const navigate = useNavigate()
  const session = useSession()
  const accountHref = session ? HOME_BY_ROLE[session.user.user_type] : '/login'
  const nom = session ? displayName(session.user) : ''
  // Déconnexion depuis le site public : on reste sur la page, la barre repasse en mode visiteur
  const seDeconnecter = async () => { setIsMobileMenuOpen(false); await logout() }
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isStagesDropdownOpen, setIsStagesDropdownOpen] = useState(false)
  const [dropdownTimeout, setDropdownTimeout] = useState<number | null>(null)
  const [stagesDropdownTimeout, setStagesDropdownTimeout] = useState<number | null>(null)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [isMobileMenuOpen])

  const handleMouseEnter = () => {
    if (isStagesDropdownOpen) {
      setIsStagesDropdownOpen(false)
    }
    if (dropdownTimeout) {
      clearTimeout(dropdownTimeout)
      setDropdownTimeout(null)
    }
    setIsDropdownOpen(true)
  }

  const handleMouseLeave = () => {
    const timeout = window.setTimeout(() => {
      setIsDropdownOpen(false)
    }, 800)
    setDropdownTimeout(timeout)
  }

    const handleStagesMouseEnter = () => {
    if (isDropdownOpen) {
      setIsDropdownOpen(false)
    }
    if (stagesDropdownTimeout) {
      clearTimeout(stagesDropdownTimeout)
      setStagesDropdownTimeout(null)
    }
    setIsStagesDropdownOpen(true)
  }

  const handleStagesMouseLeave = () => {
    const timeout = window.setTimeout(() => {
      setIsStagesDropdownOpen(false)
    }, 800)
    setStagesDropdownTimeout(timeout)
  }

  const closeMobileMenu = () => setIsMobileMenuOpen(false)

  // Ville, téléphone et compte : sur la ligne du logo une fois connecté, sur une ligne au-dessus pour les visiteurs
  const outils = (
    <div className="navbar-tools">
      <LangToggle className="lt-public" />
      <Link to="/mon-agence" className="navbar-item navbar-agency">
        <svg className="icon text-black" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        <span>Choisir ma ville</span>
      </Link>
      <div className="navbar-item navbar-phone">
        <svg className="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>+237 622 244 994</span>
      </div>
      {session ? (
        <>
          <Link to={accountHref} className="navbar-item navbar-account navbar-user" title="Mon espace">
            <EleveAvatar avatar={avatarCompte(session.user)} graine={graineCompte(session.user)} texte={initialesDe(nom)} size={26} />
            <span className="navbar-user-name">{nom}</span>{session.user.user_type === 'administrateur' && <BadgeCertifie equipe size={13} className="navbar-user-badge" />}
          </Link>
          <button type="button" className="navbar-item navbar-logout" title="Déconnexion" aria-label="Déconnexion" onClick={seDeconnecter}>
            <LogoutIcon />
          </button>
        </>
      ) : (
        <div className="navbar-item navbar-account">
          <svg className="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          <Link to="/login" style={{textDecoration: 'none', color: 'black'}}>Connexion</Link>
        </div>
      )}
    </div>
  )

  return (
    <header className={`navbar ${isScrolled ? 'scrolled' : ''}`}>
      <div className="navbar-container">
        {!session && <div className="navbar-top">{outils}</div>}
        <nav className="navbar-main">
          <div className="navbar-logo">
            <Logo tone="dark" />
          </div>

          <div className="navbar-menu">
            {/* Connecté (famille, enseignant, admin) : plus d'offres ni de recrutement, juste l'accès à son espace */}
            {!session && (
            <ul className="nav-links">
              <li 
                className="nav-item dropdown" 
                onMouseEnter={handleMouseEnter} 
                onMouseLeave={handleMouseLeave}
              >
                <a href="#" className="nav-link">COURS PARTICULIERS</a>
                {isDropdownOpen && (
                  <div className="dropdown-menu">
                    <div className="dropdown-image-section">
                      <img src="https://images.unsplash.com/photo-1509062522246-3755977927d7?w=400&h=200&fit=crop&crop=center" alt="Cours particuliers" />
                      <div className="dropdown-image-content">
                        <h3 className='text-black'>Excellence académique</h3>
                        <p className='text-black'>Nos professeurs qualifiés vous accompagnent vers la réussite scolaire</p>
                        <button className="btn-tarif" type="button" onClick={() => navigate('/demande')}>VOIR MON TARIF</button>
                      </div>
                    </div>
                    <div className="dropdown-section">
                      <h3 className='text-black'>Cours de soutien</h3>
                      <ul>
                        <li><Link to="/en-primaire">En primaire</Link></li>
                        <li><Link to="/au-college">Au collège</Link></li>
                        <li><Link to="/au-lycee">Au lycée</Link></li>
                        <li><Link to="/dans-superieur">Dans le supérieur</Link></li>
                        <li><Link to="/pour-adultes">Pour adultes</Link></li>
                      </ul>
                    </div>
                    <div className="dropdown-section">
                      <h3>Tarif</h3>
                      <ul>
                        <li><a href="#">Nos tarifs adaptés</a></li>
                        <li><a href="#">Réduction familiale</a></li>
                        <li><a href="#">Nos garanties de succès</a></li>
                      </ul>
                      <button className="btn-tarif" type="button" onClick={() => navigate('/demande')}>VOIR MON TARIF</button>
                    </div>
                  </div>
                )}
              </li>
              <li 
                className="nav-item dropdown" 
                onMouseEnter={handleStagesMouseEnter} 
                onMouseLeave={handleStagesMouseLeave}
              >
                <Link to="/stages" className="nav-link">STAGES EN PETITS GROUPES</Link>
                {isStagesDropdownOpen && (
                  <div className="dropdown-menu stages-dropdown">
                    <div className="dropdown-image-section">
                      <img src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400&h=200&fit=crop&crop=center" alt="Stages" />
                      <div className="dropdown-image-content">
                        <h3>Stages de perfectionnement</h3>
                        <p>Des stages intensifs pour booster vos connaissances et compétences</p>
                        <button className="btn-tarif" type="button" onClick={() => navigate('/stages')}>DÉCOUVRIR LES STAGES</button>
                      </div>
                    </div>
                    <div className="dropdown-section">
                      <h3>Stages scolaires camerounais</h3>
                      <ul>
                        <li><Link to="/stages/stage-primaire">Stage primaire</Link></li>
                        <li><Link to="/stages/stage-college">Stage collège</Link></li>
                        <li><Link to="/stages/stage-lycee">Stage lycée</Link></li>
                      </ul>
                    </div>
                    <div className="dropdown-section">
                      <h3>Stages vacances</h3>
                      <ul>
                        <li><Link to="/stages/stage-ete">Stage été</Link></li>
                        <li><Link to="/stages/stage-toussaint">Stage Toussaint</Link></li>
                        <li><Link to="/stages/stage-noel">Stage Noël</Link></li>
                        <li><Link to="/stages/stage-paques">Stage Pâques</Link></li>
                        <li><Link to="/stages/stage-grandes-vacances">Stage Grandes Vacances</Link></li>
                      </ul>
                    </div>
                    <div className="dropdown-section">
                      <h3>Préparation examens</h3>
                      <ul>
                        <li><Link to="/stages/preparation-bepc">BEPC</Link></li>
                        <li><Link to="/stages/preparation-probatoire">Probatoire</Link></li>
                        <li><Link to="/stages/preparation-baccalaureat">Baccalauréat</Link></li>
                        <li><Link to="/stages/preparation-concours">Concours d'entrée</Link></li>
                      </ul>
                    </div>
                  </div>
                )}
              </li>
              <li className="nav-item">
                <Link to="/blog" className="nav-link">BLOG</Link>
              </li>
            </ul>
            )}
            {session && outils}
            {session
              ? <button type="button" onClick={() => navigate(accountHref)}>Mon espace</button>
              : <Button />}
          </div>

          <button
            className={`mobile-menu-btn ${isMobileMenuOpen ? 'active' : ''}`}
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label={isMobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={isMobileMenuOpen}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </nav>
      </div>

      <div className={`overlay ${isMobileMenuOpen ? 'active' : ''}`} onClick={closeMobileMenu}></div>
      <aside className={`navbar-mobile-panel ${isMobileMenuOpen ? 'active' : ''}`}>
        <div className="mobile-panel-header">
          <strong>Menu</strong>
          <button type="button" className="mobile-close-btn" onClick={closeMobileMenu} aria-label="Fermer le menu">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div className="mobile-panel-extra">
          <LangToggle className="lt-public" />
          <a href="tel:+237622244994" className="mobile-phone">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            +237 622 244 994
          </a>
        </div>
        <nav className="mobile-panel-links">
          {!session && (
            <>
              <Link to="/en-primaire" onClick={closeMobileMenu}>Cours en primaire</Link>
              <Link to="/au-college" onClick={closeMobileMenu}>Cours au collège</Link>
              <Link to="/au-lycee" onClick={closeMobileMenu}>Cours au lycée</Link>
              <Link to="/dans-superieur" onClick={closeMobileMenu}>Cours dans le supérieur</Link>
              <Link to="/pour-adultes" onClick={closeMobileMenu}>Pour adultes</Link>
              <Link to="/blog" onClick={closeMobileMenu}>Blog</Link>
            </>
          )}
          <Link to={accountHref} onClick={closeMobileMenu} className={session ? 'mobile-user' : undefined}>
            {session && <EleveAvatar avatar={avatarCompte(session.user)} graine={graineCompte(session.user)} texte={initialesDe(nom)} size={28} />}
            {session ? nom : 'Connexion'}
          </Link>
          {session && (
            <button type="button" className="mobile-logout" onClick={seDeconnecter}>
              <LogoutIcon />
              Déconnexion
            </button>
          )}
          {!session && <Link to="/devenir-enseignant" onClick={closeMobileMenu}>Devenir enseignant</Link>}
        </nav>
        {!session && (
          <button
            className="btn-tarif mobile-tarif-btn"
            type="button"
            onClick={() => {
              closeMobileMenu()
              navigate('/demande')
            }}
          >
            VOIR MON TARIF
          </button>
        )}
      </aside>
    </header>
  )
}
