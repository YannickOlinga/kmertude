import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AppShell from '../AppShell'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarDe, graineDe } from '../../lib/avatarEleve'
import { Bd, Loadable } from '../ui'
import { EleveForm, Empty, Section } from './ClientFiche'
import { LienEnseignant, LienFamille } from './Liens'
import { invaliderAnnuaire, lienClient, useAnnuaire } from './annuaire'
import { EN_COURS } from './clientsData'
import {
  DEMANDE_STATUT, MISSION_STATUS, MODALITE_LABEL, dateFr, fcfa, getBeneficiaire, listDemandesAdmin, listMissionsAdmin, type DemandeAdmin,
} from '../../lib/backend'
import { useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'

const age = (iso: string | null) => {
  if (!iso) return null
  const n = new Date(iso), t = new Date()
  return t.getFullYear() - n.getFullYear() - (t < new Date(t.getFullYear(), n.getMonth(), n.getDate()) ? 1 : 0)
}

// /admin/beneficiaires/:id — fiche élève : famille, enseignants, missions, demandes, progression
export default function EleveFiche() {
  const id = Number(useParams().beneficiaireId)
  const annuaire = useAnnuaire()
  const data = useApi(async () => {
    const b = await getBeneficiaire(id)
    const [missions, demandes] = await Promise.all([
      listMissionsAdmin({ famille_id: b.famille_id }).catch(() => []),
      listDemandesAdmin().catch(() => [] as DemandeAdmin[]),
    ])
    return { b, missions: missions.filter((m) => m.beneficiaire_id === id), demandes: demandes.filter((d) => d.beneficiaire_id === id) }
  }, [id])
  const [edit, setEdit] = useState(false)

  const d = data.data
  const b = d?.b
  const parent = b ? annuaire.data?.familles.get(b.famille_id) : undefined
  const actives = d?.missions.filter((m) => m.status === 'active') ?? []
  const heures = d?.missions.reduce((s, m) => s + m.nombre_heures_realisees, 0) ?? 0
  const enCours = d?.demandes.filter((x) => EN_COURS.includes(x.statut)) ?? []
  const profs = new Set(d?.missions.map((m) => m.enseignant_id))
  const a = b ? age(b.date_naissance) : null

  return (
    <AppShell wide>
      <Link to="/admin/beneficiaires" className="cf2-back"><Icon name="back" size={16} /> Tous les élèves</Link>
      <Loadable loading={data.loading && !d} error={data.error} onRetry={data.reload}>
        {d && b && (
          <>
            <header className="cf2-head">
              <EleveAvatar avatar={avatarDe(b)} prenom={b.prenom} graine={graineDe(b)} size={56} />
              <div className="cf2-head-id">
                <h1>{b.nom_complet}</h1>
                <p>
                  <span>{[b.classe_niveau, b.serie && `Série ${b.serie}`, b.etablissement_scolaire].filter(Boolean).join(' · ')}</span>
                  {a != null && <span>{a} ans</span>}
                  {b.created_at && <span>Inscrit le {dateFr(b.created_at)}</span>}
                </p>
                <p className="ef-who"><LienFamille id={b.famille_id} role />{b.user_id != null && <em className="cf2-tag">Apprenant adulte · titulaire du compte</em>}</p>
              </div>
              <div className="cf2-head-badges">
                <Bd s={b.is_active ? { label: 'Actif', tone: 'ok' } : { label: 'Désactivé' }} />
              </div>
              <span className="cf2-actions">
                <Link to={`/admin/beneficiaires/${b.id}/progression`} className="ks-btn sm"><Icon name="trend" size={14} /> Progression</Link>
                <button type="button" className="ks-btn sm" onClick={() => setEdit(true)}><Icon name="pen" size={14} /> Modifier</button>
                {parent && b.is_active && <Link to={`${lienClient(parent)}?onglet=demandes`} className="ks-btn sm p"><Icon name="plus" size={14} /> Nouvelle demande</Link>}
              </span>
            </header>

            <div className="cf2-kpis">
              <div><span>Cours en cours</span><b>{actives.length}</b><small>{d.missions.length} mission{d.missions.length > 1 ? 's' : ''} au total</small></div>
              <div><span>Enseignants</span><b>{profs.size}</b></div>
              <div><span>Heures de cours</span><b>{heures} h</b></div>
              <div><span>Demandes en cours</span><b>{enCours.length}</b><small>{d.demandes.length} au total</small></div>
            </div>

            {(b.besoins_specifiques || b.notes_administratives) && (
              <Section title="À savoir">
                <dl className="ef-facts">
                  {b.besoins_specifiques && <div className="full"><dt>Besoins spécifiques (visibles par l’enseignant)</dt><dd>{b.besoins_specifiques}</dd></div>}
                  {b.notes_administratives && <div className="full"><dt>Notes internes</dt><dd>{b.notes_administratives}</dd></div>}
                </dl>
              </Section>
            )}

            <Section title="Cours et enseignants">
              {d.missions.length === 0 ? <Empty icon="book" text="Aucune mission : elle est créée quand une affectation est confirmée." /> : (
                <ul className="cf2-rows">
                  {[...d.missions].sort((x, y) => Number(y.status === 'active') - Number(x.status === 'active') || y.date_debut.localeCompare(x.date_debut)).map((m) => {
                    const pct = m.nombre_heures_prevues ? Math.min(100, Math.round((m.nombre_heures_realisees / m.nombre_heures_prevues) * 100)) : null
                    return (
                      <li key={m.id}>
                        <span className="cf2-main">
                          <b>{m.matiere}{m.niveau ? ` · ${m.niveau}` : ''}</b>
                          <small className="ef-who"><LienEnseignant id={m.enseignant_id} role /></small>
                          <small>Depuis le {dateFr(m.date_debut)} · {m.nombre_heures_realisees} h{m.nombre_heures_prevues ? ` / ${m.nombre_heures_prevues} h` : ''} · Client {fcfa(m.tarif_horaire)}/h</small>
                          {pct != null && <i className="cm-bar cf2-bar"><i style={{ width: `${pct}%` }} /></i>}
                        </span>
                        <Bd s={MISSION_STATUS[m.status]} />
                        <span className="cf2-actions">
                          <Link to={`/messages?mission=${m.id}`} className="cf2-ibtn" title="Conversation" aria-label="Ouvrir la conversation"><Icon name="chat" size={15} /></Link>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Section>

            <Section title="Demandes de cours">
              {d.demandes.length === 0 ? <Empty icon="list" text="Aucune demande pour cet élève." /> : (
                <ul className="cf2-rows">
                  {[...d.demandes].sort((x, y) => y.date_soumission.localeCompare(x.date_soumission)).map((x) => (
                    <li key={x.id}>
                      <span className="cf2-main">
                        <b>{x.matiere} · {x.niveau} <span className="cf2-ref">D-{x.id}</span></b>
                        <small>{MODALITE_LABEL[x.modalite]} · {x.localisation_quartier}, {x.localisation_ville} · {x.heures_semaine_souhaitees} h/sem · {dateFr(x.date_soumission)}</small>
                        <small>{x.tarif_horaire_client ? `Tarif client ${fcfa(x.tarif_horaire_client)}/h` : 'Tarif à fixer'}</small>
                      </span>
                      <Bd s={DEMANDE_STATUT[x.statut]} />
                      <span className="cf2-actions">
                        <Link to={`/admin/demandes?id=${x.id}`} className={`ks-btn sm ${EN_COURS.includes(x.statut) ? 'p' : ''}`}>{EN_COURS.includes(x.statut) ? 'Traiter' : 'Voir'}</Link>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {edit && <EleveForm familleId={b.famille_id} edit={b} onCancel={() => setEdit(false)} onDone={() => { setEdit(false); invaliderAnnuaire(); void data.reload() }} />}
          </>
        )}
      </Loadable>
    </AppShell>
  )
}
