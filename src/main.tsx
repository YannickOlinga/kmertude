import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './components/titre-ecrit.css'
import App from './App.tsx'
import { installerProtectionSaisie } from './lib/securite'
import { initLang } from './lib/i18n'

// Protection de toutes les saisies (caractères piégés, longueur maximale)
installerProtectionSaisie()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

initLang()
