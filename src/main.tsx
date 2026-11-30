import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installerProtectionSaisie } from './lib/securite'

// Protection de toutes les saisies (caractères piégés, longueur maximale)
installerProtectionSaisie()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
