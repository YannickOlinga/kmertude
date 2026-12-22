import { useParams } from 'react-router-dom'
import LevelPage from '../../components/LevelPage'
import PageIntrouvable from '../PageIntrouvable'
import { RUBRIQUES, stageParSlug } from '../../lib/stages'

// Une page par stage (/stages/:slug), sur le gabarit des pages niveau
export default function StagePage() {
  const { slug } = useParams()
  const stage = stageParSlug(slug)
  if (!stage) return <PageIntrouvable />
  return <LevelPage key={stage.slug} level={stage} rubrique={{ label: 'Stages', to: '/stages' }} eyebrow={RUBRIQUES[stage.rubrique]} offre="group" />
}
