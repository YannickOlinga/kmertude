import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { Illu } from '../components/Illu'
import './PageIntrouvable.css'

// Page 404 : toute adresse inconnue du site
export default function PageIntrouvable() {
  return (
    <>
      <Navbar />
      <main className="pi">
        <Illu name="introuvable" size="lg" />
        <h1>Page introuvable</h1>
        <p>Le lien est peut-être ancien ou mal saisi. Revenez à l’accueil ou faites une demande de cours.</p>
        <div className="pi-acts">
          <Link to="/" className="pi-btn p">Retour à l’accueil</Link>
          <Link to="/demande" className="pi-btn">Demander un cours</Link>
        </div>
      </main>
      <Footer />
    </>
  )
}
