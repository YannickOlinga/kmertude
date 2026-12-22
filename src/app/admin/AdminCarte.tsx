import { lazy, Suspense, useMemo, useState } from 'react'
import { listDemandesAdmin, listZones, type Zone } from '../../lib/backend'
import { useApi } from '../../lib/useApi'
import type { PointCarte } from '../enseignant/EnsCarte'
import { lienClient, lienEnseignant, useAnnuaire } from './annuaire'
import '../enseignant/ens-carte.css'

const EnsCarte = lazy(() => import('../enseignant/EnsCarte'))

type Filtre = 'tous' | 'enseignant' | 'famille'
const STATUT: Record<string, string> = { valide: 'Validé', en_attente: 'En attente de validation', refuse: 'Refusé', suspendu: 'Suspendu' }

// Carte du réseau : enseignants (zones d'intervention) et familles (lieu de leur dernière demande)
export default function AdminCarte() {
  const annuaire = useAnnuaire()
  const [filtre, setFiltre] = useState<Filtre>('tous')

  const donnees = useApi(async () => {
    const a = annuaire.data
    if (!a) return null
    const enseignants = [...a.enseignants.values()]
    const [zones, demandes] = await Promise.all([
      Promise.all(enseignants.map((e) => listZones(e.id).then((zs) => [e.id, zs] as const).catch(() => [e.id, [] as Zone[]] as const))),
      listDemandesAdmin().catch(() => []),
    ])
    const points: PointCarte[] = []
    let profsSansZone = 0
    for (const [id, zs] of zones) {
      const e = a.enseignants.get(id)!
      const actives = zs.filter((z) => z.actif !== false)
      if (!actives.length) { profsSansZone++; continue }
      for (const z of actives) {
        points.push({
          cle: `e${id}-z${z.id}`, type: 'enseignant', titre: e.user.full_name || e.user.username,
          detail: [e.specialites, z.rayon_km ? `rayon ${z.rayon_km} km` : null, STATUT[e.statut_validation] ?? null].filter(Boolean).join(' · '),
          lien: lienEnseignant(id),
          lieu: { ville: z.ville, arrondissement: z.commune_arrondissement, quartier: z.quartier },
        })
      }
    }
    // Familles : lieu de la demande la plus récente
    const derniere = new Map<number, (typeof demandes)[number]>()
    for (const d of demandes) {
      const p = derniere.get(d.famille_id)
      if (!p || d.date_soumission > p.date_soumission) derniere.set(d.famille_id, d)
    }
    for (const [fid, d] of derniere) {
      const u = a.familles.get(fid)
      if (!d.localisation_ville) continue
      points.push({
        cle: `f${fid}`, type: 'famille', titre: u?.full_name || `Famille #${fid}`,
        detail: `${d.matiere} · ${d.niveau}`,
        lien: u ? lienClient(u) : '/admin/clients',
        lieu: { ville: d.localisation_ville, arrondissement: d.commune_arrondissement, quartier: d.localisation_quartier },
      })
    }
    return { points, profsSansZone, famillesSansDemande: Math.max(0, a.familles.size - derniere.size) }
  }, [annuaire.data])

  const tous = donnees.data?.points
  const points = useMemo(() => (tous ?? []).filter((p) => filtre === 'tous' || p.type === filtre), [tous, filtre])
  const nb = (t: Filtre) => (tous ?? []).filter((p) => t === 'tous' || p.type === t).length
  const nbProfs = new Set((tous ?? []).filter((p) => p.type === 'enseignant').map((p) => p.lien)).size

  return (
    <section className="ad-carte" aria-labelledby="ad-carte-t">
      <div className="ch-head">
        <h2 id="ad-carte-t">Carte du réseau</h2>
        <div className="ad-carte-filtres" role="group" aria-label="Afficher">
          {([['tous', 'Tous'], ['enseignant', 'Enseignants'], ['famille', 'Familles']] as const).map(([v, l]) => (
            <button key={v} type="button" className={filtre === v ? 'on' : ''} aria-pressed={filtre === v} onClick={() => setFiltre(v)}>
              {v !== 'tous' && <i className={`ec-pin ${v === 'enseignant' ? 'prof' : 'fam'}`} aria-hidden="true" />}
              {l} <span>{v === 'enseignant' ? nbProfs : nb(v)}</span>
            </button>
          ))}
        </div>
      </div>
      {annuaire.loading || donnees.loading ? (
        <div className="ec-map ad-carte-attente" role="status">Chargement de la carte…</div>
      ) : (
        <Suspense fallback={<div className="ec-map" />}>
          <EnsCarte points={points} label="Carte des enseignants et des familles" />
        </Suspense>
      )}
      {donnees.data && (donnees.data.profsSansZone > 0 || donnees.data.famillesSansDemande > 0) && (
        <p className="ks-mu ks-sm ad-carte-note">
          Non placés : {[
            donnees.data.profsSansZone ? `${donnees.data.profsSansZone} enseignant${donnees.data.profsSansZone > 1 ? 's' : ''} sans zone d’intervention` : '',
            donnees.data.famillesSansDemande ? `${donnees.data.famillesSansDemande} famille${donnees.data.famillesSansDemande > 1 ? 's' : ''} sans demande (pas encore d’adresse)` : '',
          ].filter(Boolean).join(' · ')}.
        </p>
      )}
    </section>
  )
}
