import AppShell from '../AppShell'
import PageHero from '../PageHero'
import CockpitStats from './CockpitStats'
import '../space.css'
import './admin.css'

// /admin/statistiques — audience du site, inscriptions, activité et finances sur une période
export default function AdminStatistiques() {
  return (
    <AppShell wide>
      <PageHero eyebrow="Back-office" title="Statistiques"
        text="Visites du site, nouveaux inscrits, demandes, missions et finances sur la période de votre choix, comparées à la période précédente." />
      <CockpitStats titre={false} />
    </AppShell>
  )
}
