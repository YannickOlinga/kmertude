import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AppShell from '../AppShell'
import { Icon } from '../icons'
import { EleveAvatar } from '../EleveAvatar'
import { avatarCompte, graineCompte, initialesDe } from '../../lib/avatarEleve'
import { Bd, Loadable } from '../ui'
import DossierReview, { ENS_STATUT } from './DossierReview'
import { BadgeCertifie } from '../Certifie'
import { MatchDemandes } from './AdminEnseignants'
import { Empty, Section } from './ClientFiche'
import { LienEleve, LienFamille } from './Liens'
import { invaliderAnnuaire, useAnnuaire, zonesTxt } from './annuaire'
import ExportMenu from '../ExportMenu'
import PartageMenu from '../PartageMenu'
import { EtoilesNote } from '../Etoiles'
import { exporterFicheCsv, exporterFichePdf, type Fiche } from '../../lib/exportFiche'
import {
  MISSION_STATUS, PROPOSITION_STATUT, dateFr, fcfa, getEnseignant, listDemandesAdmin, listMissionsAdmin,
  listAvis, listPropositionsAdmin, listZones, type Avis, type DemandeAdmin, type PropositionAdmin,
} from '../../lib/backend'
import { lienTel } from '../../lib/securite'
import { useApi } from '../../lib/useApi'
import '../space.css'
import './admin.css'
import './client-fiche.css'

// /admin/enseignants/:id — fiche enseignant : profil, missions (élèves, familles), propositions
export default function EnseignantFiche() {
  const id = Number(useParams().enseignantId)
  const data = useApi(async () => {
    const [ens, zones, missions, props, demandes, avis] = await Promise.all([
      getEnseignant(id),
      listZones(id).catch(() => []),
      listMissionsAdmin({ enseignant_id: id }).catch(() => []),
      listPropositionsAdmin({ enseignant_id: id }).then((l) => l ?? []).catch(() => [] as PropositionAdmin[]),
      listDemandesAdmin().catch(() => [] as DemandeAdmin[]),
      listAvis({ enseignant_id: id }).catch(() => [] as Avis[]),
    ])
    return { ens, zones, missions: missions.filter((m) => m.enseignant_id === id), props, demandes: new Map(demandes.map((d) => [d.id, d])), avis }
  }, [id])
  const [review, setReview] = useState(false)
  const [match, setMatch] = useState(false)

  const d = data.data
  const e = d?.ens
  const actives = d?.missions.filter((m) => m.status === 'active') ?? []
  const heures = d?.missions.reduce((s, m) => s + m.nombre_heures_realisees, 0) ?? 0
  const eleves = new Set(d?.missions.map((m) => m.beneficiaire_id).filter((x) => x != null))
  const propsEnCours = d?.props.filter((p) => ['en_attente', 'option_posee'].includes(p.statut)).length ?? 0
  const reload = () => { invaliderAnnuaire(); void data.reload() }
  const annuaire = useAnnuaire()
  const nomFamille = (fid: number) => annuaire.data?.familles.get(fid)?.full_name || `Famille #${fid}`

  // Fiche exportable (PDF / CSV) : mêmes informations que la page
  const fiche = (): Fiche | null => {
    if (!d || !e) return null
    return {
      type: 'Fiche enseignant', nom: e.user.full_name,
      sousTitre: [e.user.email, e.user.phone, `Inscrit le ${dateFr(e.user.created_at)}`, ENS_STATUT[e.statut_validation]?.label].filter(Boolean).join(' · '),
      tuiles: [
        { label: 'Missions actives', valeur: String(actives.length), detail: `${d.missions.length} au total` },
        { label: 'Élèves suivis', valeur: String(eleves.size) },
        { label: 'Heures données', valeur: `${heures} h` },
        { label: 'Note', valeur: e.nombre_avis > 0 ? `${e.note_sur_5.toFixed(1)} / 5` : '—', detail: e.nombre_avis > 0 ? `${e.nombre_avis} avis` : 'Pas encore d’avis' },
      ],
      blocs: [
        { titre: 'Profil', champs: [
          ['Matières', e.specialites || '—'], ['Tarif souhaité', e.tarif_horaire ? `${fcfa(e.tarif_horaire)}/h` : '—'],
          ['Niveau d’études', e.niveau_etudes || '—'], ['Expérience', `${e.experience_annees} an${e.experience_annees > 1 ? 's' : ''}`],
          ['Zones d’intervention', zonesTxt(d.zones) || 'Non renseignées'], ...(e.disponibilites ? [['Disponibilités', e.disponibilites] as [string, string]] : []),
        ] },
        { titre: 'Missions', entetes: ['Matière', 'Élève', 'Début', 'Heures', 'Statut'], vide: 'Aucune mission.',
          lignes: d.missions.map((m) => [`${m.matiere}${m.niveau ? ` · ${m.niveau}` : ''}`, m.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}` : '—', dateFr(m.date_debut), `${m.nombre_heures_realisees} h`, MISSION_STATUS[m.status]?.label ?? m.status]) },
        { titre: 'Propositions', entetes: ['Demande', 'Tarif proposé', 'Statut'], vide: 'Aucune proposition.',
          lignes: d.props.map((p) => { const dem = d.demandes.get(p.demande_cours_id); return [dem ? `D-${p.demande_cours_id} · ${dem.matiere} · ${dem.niveau}` : `D-${p.demande_cours_id}`, `${fcfa(p.tarif_horaire_propose)}/h`, PROPOSITION_STATUT[p.statut]?.label ?? p.statut] }) },
        { titre: 'Avis des familles', entetes: ['Date', 'Famille', 'Note', 'Commentaire'], vide: 'Aucun avis.',
          lignes: d.avis.map((a) => [dateFr(a.created_at), nomFamille(a.famille_id), `${a.note_sur_5.toFixed(0)} / 5`, a.commentaire ?? '']) },
      ],
    }
  }

  return (
    <AppShell wide>
      <Link to="/admin/enseignants" className="cf2-back"><Icon name="back" size={16} /> Tous les enseignants</Link>
      <Loadable loading={data.loading && !d} error={data.error} onRetry={data.reload}>
        {d && e && (
          <>
            <header className="cf2-head">
              <EleveAvatar avatar={avatarCompte(e.user)} graine={graineCompte(e.user)} texte={initialesDe(e.user.full_name)} size={56} />
              <div className="cf2-head-id">
                <h1>{e.user.full_name}{e.statut_validation === 'valide' && <BadgeCertifie label size={22} />}</h1>
                <p>
                  <span>{e.user.email}</span>
                  {e.user.phone && <a href={lienTel(e.user.phone)}><Icon name="phone" size={13} /> {e.user.phone}</a>}
                  <span>Inscrit le {dateFr(e.user.created_at)}</span>
                </p>
              </div>
              <div className="cf2-head-badges">
                {e.statut_validation !== 'valide' && <Bd s={ENS_STATUT[e.statut_validation]} />}
                {e.user.is_active === false && <Bd s={{ label: 'Compte désactivé', tone: 'er' }} />}
              </div>
              <span className="cf2-actions">
                <button type="button" className="ks-btn sm" onClick={() => setReview(true)}><Icon name="file" size={14} /> Dossier</button>
                {e.statut_validation === 'valide' && <button type="button" className="ks-btn sm p" onClick={() => setMatch(true)}><Icon name="sparkle" size={14} /> Matcher</button>}
                <ExportMenu className="sm" choix={[
                  { label: 'Fiche PDF', aide: 'Mise en page, à imprimer ou envoyer', icone: 'receipt', action: () => { const f = fiche(); if (f) exporterFichePdf(f) } },
                  { label: 'Tableur (CSV)', aide: 'Toutes les informations, pour Excel', icone: 'folder', action: () => { const f = fiche(); if (f) exporterFicheCsv(f) } },
                ]} />
                <PartageMenu className="sm" titre={`Fiche enseignant — ${e.user.full_name}`} />
              </span>
            </header>

            <div className="cf2-kpis">
              <div><span>Missions actives</span><b>{actives.length}</b><small>{d.missions.length} au total</small></div>
              <div><span>Élèves suivis</span><b>{eleves.size}</b></div>
              <div><span>Heures données</span><b>{heures} h</b></div>
              <div><span>Note</span><b>{e.nombre_avis > 0 ? `★ ${e.note_sur_5.toFixed(1)}` : '—'}</b><small>{e.nombre_avis > 0 ? `${e.nombre_avis} avis` : 'Pas encore d’avis'}</small></div>
            </div>

            <Section title="Profil">
              <dl className="ef-facts">
                <div><dt>Matières</dt><dd>{e.specialites || '—'}</dd></div>
                <div><dt>Tarif souhaité</dt><dd>{e.tarif_horaire ? `${fcfa(e.tarif_horaire)}/h` : '—'}</dd></div>
                <div><dt>Niveau d’études</dt><dd>{e.niveau_etudes || '—'}</dd></div>
                <div><dt>Expérience</dt><dd>{e.experience_annees} an{e.experience_annees > 1 ? 's' : ''}</dd></div>
                <div className="full"><dt>Zones d’intervention</dt><dd>{zonesTxt(d.zones) || 'Non renseignées'}</dd></div>
                {e.disponibilites && <div className="full"><dt>Disponibilités</dt><dd>{e.disponibilites}</dd></div>}
                {e.bio && <div className="full"><dt>Présentation</dt><dd>{e.bio}</dd></div>}
                {e.motif_statut_validation && <div className="full"><dt>Motif du statut</dt><dd>{e.motif_statut_validation}</dd></div>}
              </dl>
            </Section>

            <Section title={`Avis des familles${d.avis.length ? ` · ${d.avis.length}` : ''}`}>
              {d.avis.length === 0 ? <Empty icon="sparkle" text="Aucun avis pour l’instant : les familles peuvent noter l’enseignant depuis leurs missions." /> : (
                <ul className="cf2-rows ef-avis">
                  {[...d.avis].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((a) => (
                    <li key={a.id}>
                      <span className="cf2-main">
                        <b><EtoilesNote note={a.note_sur_5} size={15} /></b>
                        {a.commentaire ? <q className="ef-avis-txt">{a.commentaire}</q> : <small className="ks-mu">Sans commentaire</small>}
                        <small className="ef-who"><LienFamille id={a.famille_id} role /> · {dateFr(a.created_at)}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Missions">
              {d.missions.length === 0 ? <Empty icon="book" text="Aucune mission pour l’instant." /> : (
                <ul className="cf2-rows">
                  {[...d.missions].sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || b.date_debut.localeCompare(a.date_debut)).map((m) => (
                    <li key={m.id}>
                      <span className="cf2-main">
                        <b>{m.matiere}{m.niveau ? ` · ${m.niveau}` : ''}</b>
                        <small className="ef-who">
                          <LienEleve id={m.beneficiaire_id} role repli={m.beneficiaire ? `${m.beneficiaire.prenom} ${m.beneficiaire.nom}` : undefined} />
                          <LienFamille id={m.famille_id} role />
                        </small>
                        <small>Depuis le {dateFr(m.date_debut)} · {m.nombre_heures_realisees} h{m.nombre_heures_prevues ? ` / ${m.nombre_heures_prevues} h` : ''} · Enseignant {m.tarif_horaire_enseignant ? `${fcfa(m.tarif_horaire_enseignant)}/h` : '—'} · Client {fcfa(m.tarif_horaire)}/h</small>
                      </span>
                      <Bd s={MISSION_STATUS[m.status]} />
                      <span className="cf2-actions">
                        <Link to={`/messages?mission=${m.id}`} className="cf2-ibtn" title="Conversation" aria-label="Ouvrir la conversation"><Icon name="chat" size={15} /></Link>
                        {m.beneficiaire_id && <Link to={`/admin/beneficiaires/${m.beneficiaire_id}/progression`} className="cf2-ibtn" title="Progression de l’élève" aria-label="Progression de l’élève"><Icon name="trend" size={15} /></Link>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title={`Propositions${propsEnCours ? ` · ${propsEnCours} en cours` : ''}`}>
              {d.props.length === 0 ? <Empty icon="inbox" text="Aucune proposition envoyée à cet enseignant." /> : (
                <ul className="cf2-rows">
                  {[...d.props].sort((a, b) => b.id - a.id).map((p) => {
                    const dem = d.demandes.get(p.demande_cours_id)
                    return (
                      <li key={p.id}>
                        <span className="cf2-main">
                          <b>{dem ? `${dem.matiere} · ${dem.niveau}` : 'Demande'} <span className="cf2-ref">D-{p.demande_cours_id}</span></b>
                          {dem && (
                            <small className="ef-who">
                              <LienEleve id={dem.beneficiaire_id} role />
                              <LienFamille id={dem.famille_id} role />
                            </small>
                          )}
                          <small>Proposé {fcfa(p.tarif_horaire_propose)}/h{dem?.tarif_horaire_client ? ` · client ${fcfa(dem.tarif_horaire_client)}/h` : ''}{p.motif_refus ? ` · motif : ${p.motif_refus}` : ''}</small>
                        </span>
                        <Bd s={PROPOSITION_STATUT[p.statut]} />
                        <span className="cf2-actions"><Link to={`/admin/demandes?id=${p.demande_cours_id}`} className="ks-btn sm">Voir la demande</Link></span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Section>

            {review && <DossierReview ens={e} onClose={() => setReview(false)} onDone={(close) => { if (close !== false) setReview(false); reload() }} />}
            {match && <MatchDemandes ens={e} zones={d.zones} charge={actives.length} onClose={() => setMatch(false)} onSent={reload} />}
          </>
        )}
      </Loadable>
    </AppShell>
  )
}
