import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom'
import { trackPage } from './lib/analytics'
import CookieBanner from './components/CookieBanner.tsx'
import Home from './pages/home.tsx'
import RequireAuth from './components/RequireAuth.tsx'
import EspaceSiConnecte from './components/EspaceSiConnecte.tsx'
import { versDemandeClient } from './lib/espace'
import { HOME_BY_ROLE, useSession } from './lib/session'
import './App.css'

// Chargement à la demande : chaque page devient un chunk séparé pour
// alléger le bundle initial (seule la page d'accueil est en eager).
const PageIntrouvable = lazy(() => import('./pages/PageIntrouvable.tsx'))
const DemandePage = lazy(() => import('./pages/DemandePage.tsx'))
const DevenirEnseignantPage = lazy(() => import('./pages/DevenirEnseignantPage.tsx'))
const UserCourses = lazy(() => import('./pages/UserCourses.tsx'))
const UserVideos = lazy(() => import('./pages/UserVideos.tsx'))
const EnPrimaire = lazy(() => import('./pages/EnPrimaire.tsx'))
const AuCollege = lazy(() => import('./pages/AuCollege.tsx'))
const AuLycee = lazy(() => import('./pages/AuLycee.tsx'))
const DansSuperieur = lazy(() => import('./pages/DansSuperieur.tsx'))
const PourAdultes = lazy(() => import('./pages/PourAdultes.tsx'))
const StagesIndex = lazy(() => import('./pages/stages/StagesIndex.tsx'))
const StagePage = lazy(() => import('./pages/stages/StagePage.tsx'))
const MonAgence = lazy(() => import('./pages/agence/MonAgence.tsx'))
const AgencePage = lazy(() => import('./pages/agence/AgencePage.tsx'))
const LegalPage = lazy(() => import('./pages/legal/LegalPage.tsx'))
const AuthPage = lazy(() => import('./app/AuthPage.tsx'))
const ProfilPage = lazy(() => import('./app/ProfilPage.tsx'))
const ClientHome = lazy(() => import('./app/client/ClientHome.tsx'))
const ClientDemande = lazy(() => import('./app/client/ClientDemande.tsx'))
const ClientMissions = lazy(() => import('./app/client/ClientMissions.tsx'))
const ClientFactures = lazy(() => import('./app/client/ClientFactures.tsx'))
const EnsHome = lazy(() => import('./app/enseignant/EnsHome.tsx'))
const EnsDossier = lazy(() => import('./app/enseignant/EnsDossier.tsx'))
const EnsPropositions = lazy(() => import('./app/enseignant/EnsPropositions.tsx'))
const EnsSeance = lazy(() => import('./app/enseignant/EnsSeance.tsx'))
const EnsGains = lazy(() => import('./app/enseignant/EnsGains.tsx'))
const AdminCockpit = lazy(() => import('./app/admin/AdminCockpit.tsx'))
const AdminDemandes = lazy(() => import('./app/admin/AdminDemandes.tsx'))
const AdminFinance = lazy(() => import('./app/admin/AdminFinance.tsx'))
const AdminEnseignants = lazy(() => import('./app/admin/AdminEnseignants.tsx'))
const AdminLitiges = lazy(() => import('./app/admin/AdminLitiges.tsx'))
const AdminClients = lazy(() => import('./app/admin/AdminClients.tsx'))
const ClientFiche = lazy(() => import('./app/admin/ClientFiche.tsx'))
const AdminBeneficiaires = lazy(() => import('./app/admin/AdminBeneficiaires.tsx'))
const AdminStatistiques = lazy(() => import('./app/admin/AdminStatistiques.tsx'))
const AdminBlog = lazy(() => import('./app/admin/AdminBlog.tsx'))
const BlogPage = lazy(() => import('./pages/blog/BlogPage.tsx'))
const AdminRapports = lazy(() => import('./app/admin/AdminRapports.tsx'))
const AdminChatbot = lazy(() => import('./app/admin/AdminChatbot.tsx'))
const Chatbot = lazy(() => import('./components/Chatbot.tsx'))
const EnseignantFiche = lazy(() => import('./app/admin/EnseignantFiche.tsx'))
const EleveFiche = lazy(() => import('./app/admin/EleveFiche.tsx'))
const SeancesHistory = lazy(() => import('./app/SeancesHistory.tsx'))
const SuiviEleve = lazy(() => import('./app/SuiviEleve.tsx'))

// Mesure d'audience : une page vue par changement de route (chemin seul, sans paramètres)
function PageTracker() {
  const { pathname } = useLocation()
  useEffect(() => { trackPage(pathname) }, [pathname])
  return null
}

// Nouvelle page ouverte par un lien ou un bouton : on repart du haut.
// Sauf retour/avance du navigateur (il restaure la position) et liens vers une ancre (#villes…),
// gérés par la section visée.
function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    if (type === 'POP' || hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash, type])
  return null
}

// Ancienne URL de connexion : renvoie vers /login en conservant les paramètres
function LegacyAuthRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/login${search}`} replace />
}

function AccueilEspace() {
  const session = useSession()
  return <Navigate to={session ? HOME_BY_ROLE[session.user.user_type] : '/login'} replace />
}

const famille = (el: ReactNode) => <RequireAuth role="famille">{el}</RequireAuth>
const enseignant = (el: ReactNode) => <RequireAuth role="enseignant">{el}</RequireAuth>
const admin = (el: ReactNode) => <RequireAuth role="administrateur">{el}</RequireAuth>
const go = (to: string) => <Navigate to={to} replace />

// Anciennes URL des espaces connectés → nouvelles routes par rôle
const LEGACY: [string, string][] = [
  ['/user-parent', '/client'], ['/user-parent/demandes', '/client/demande'], ['/user-parent/offers', '/client/demande'],
  ['/user-parent/missions', '/client/missions'], ['/user-parent/teachers', '/client/missions'], ['/user-parent/seances', '/client/missions'],
  ['/user-parent/applications', '/client/missions'], ['/user-parent/payments', '/client/factures'],
  ['/user-home', '/enseignant'], ['/user-students', '/enseignant/seance'], ['/user-accounts', '/enseignant/gains'],
  ['/user-documents', '/enseignant/dossier'], ['/user-profile', '/profil'],
]

// Routes nommées dans le cahier des charges (§3), regroupées dans les écrans du wireframe
const SPEC_ALIASES: [string, string][] = [
  ['/client/dashboard', '/client'], ['/client/beneficiaires', '/client'], ['/client/demandes', '/client/demande'],
  ['/client/missions/:id', '/client/missions'],
  ['/enseignant/dashboard', '/enseignant'], ['/enseignant/missions', '/enseignant/seance'], ['/enseignant/missions/:id', '/enseignant/seance'],
  ['/enseignant/remunerations', '/enseignant/gains'],
  ['/admin/dashboard', '/admin'],
]

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <PageTracker />
      <ScrollToTop />
      <CookieBanner />
      {/* Assistant du site (bulle en bas à droite), chargé à part pour ne pas alourdir la page */}
      <Suspense fallback={null}><Chatbot /></Suspense>
      <Suspense fallback={<div aria-hidden="true" style={{ minHeight: '100vh' }} />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/demande" element={<EspaceSiConnecte cible={{ famille: versDemandeClient, enseignant: '/enseignant', administrateur: '/admin/demandes' }}><DemandePage /></EspaceSiConnecte>} />
          <Route path="/devenir-enseignant" element={<EspaceSiConnecte cible={{ enseignant: '/enseignant/dossier' }}><DevenirEnseignantPage /></EspaceSiConnecte>} />
          <Route path="/auth" element={<LegacyAuthRedirect />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/profil" element={<RequireAuth><ProfilPage /></RequireAuth>} />
          {/* Messagerie retirée : les anciens liens (notifications, e-mails) mènent à l’accueil de l’espace */}
          <Route path="/messages" element={<RequireAuth><AccueilEspace /></RequireAuth>} />

          <Route path="/client" element={famille(<ClientHome />)} />
          <Route path="/client/demande" element={famille(<ClientDemande />)} />
          <Route path="/client/missions" element={famille(<ClientMissions />)} />
          <Route path="/client/factures" element={famille(<ClientFactures />)} />

          <Route path="/enseignant" element={enseignant(<EnsHome />)} />
          <Route path="/enseignant/dossier" element={enseignant(<EnsDossier />)} />
          <Route path="/enseignant/propositions" element={enseignant(<EnsPropositions />)} />
          <Route path="/enseignant/seance" element={enseignant(<EnsSeance />)} />
          <Route path="/enseignant/gains" element={enseignant(<EnsGains />)} />
          <Route path="/enseignant/historique" element={enseignant(<SeancesHistory />)} />
          <Route path="/client/historique" element={famille(<SeancesHistory />)} />
          <Route path="/client/progression" element={famille(<SuiviEleve />)} />
          <Route path="/enseignant/progression/:beneficiaireId" element={enseignant(<SuiviEleve />)} />
          <Route path="/admin/beneficiaires/:beneficiaireId/progression" element={admin(<SuiviEleve />)} />

          <Route path="/admin" element={admin(<AdminCockpit />)} />
          <Route path="/admin/demandes" element={admin(<AdminDemandes />)} />
          <Route path="/admin/finance" element={admin(<AdminFinance />)} />
          <Route path="/admin/enseignants" element={admin(<AdminEnseignants />)} />
          <Route path="/admin/enseignants/:enseignantId" element={admin(<EnseignantFiche />)} />
          <Route path="/admin/litiges" element={admin(<AdminLitiges />)} />
          <Route path="/admin/clients" element={admin(<AdminClients />)} />
          <Route path="/admin/clients/:userId" element={admin(<ClientFiche />)} />
          <Route path="/admin/beneficiaires" element={admin(<AdminBeneficiaires />)} />
          <Route path="/admin/beneficiaires/:beneficiaireId" element={admin(<EleveFiche />)} />
          <Route path="/admin/statistiques" element={admin(<AdminStatistiques />)} />
          <Route path="/admin/blog" element={admin(<AdminBlog />)} />
          <Route path="/admin/rapports" element={admin(<AdminRapports />)} />
          <Route path="/admin/chatbot" element={admin(<AdminChatbot />)} />
          {/* URL du cahier des charges → écrans existants */}
          {SPEC_ALIASES.map(([from, to]) => <Route key={from} path={from} element={go(to)} />)}

          {LEGACY.map(([from, to]) => <Route key={from} path={from} element={go(to)} />)}
          <Route path="/user-courses" element={enseignant(<UserCourses />)} />
          <Route path="/user-videos" element={enseignant(<UserVideos />)} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPage />} />
          <Route path="/en-primaire" element={<EnPrimaire />} />
          <Route path="/au-college" element={<AuCollege />} />
          <Route path="/au-lycee" element={<AuLycee />} />
          <Route path="/dans-superieur" element={<DansSuperieur />} />
          <Route path="/pour-adultes" element={<PourAdultes />} />
          <Route path="/stages" element={<StagesIndex />} />
          <Route path="/stages/:slug" element={<StagePage />} />
          <Route path="/mon-agence" element={<MonAgence />} />
          <Route path="/agence/:ville" element={<AgencePage />} />
          {['mentions-legales', 'conditions-generales', 'donnees-personnelles', 'cookies'].map((slug) => (
            <Route key={slug} path={`/${slug}`} element={<LegalPage slug={slug} />} />
          ))}
          <Route path="*" element={<PageIntrouvable />} />
        </Routes>
      </Suspense>
    </Router>
  )
}

export default App
