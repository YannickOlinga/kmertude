// Suivi de la progression d'un élève à partir des appréciations de l'enseignant :
// niveau d'assimilation et attitude saisis à chaque déclaration de séance (comptes rendus),
// complétés par les bilans périodiques. Données lues via les API documentées.
import {
  getBeneficiaire, listBilans, listComptesRendus, listCourses, listMissions, listMissionsAdmin,
  type Beneficiaire, type BilanPeriodique, type CompteRendu, type Course, type Mission,
} from './backend'
import type { UserType } from './session'

// Échelles (4 = meilleur). Les anciennes saisies en libellé (« Très attentif ») sont reconnues.
export const ASSIMILATION: [string, string, number][] = [['excellent', 'Excellent', 4], ['satisfaisant', 'Satisfaisant', 3], ['partiel', 'Partiel', 2], ['insuffisant', 'Insuffisant', 1]]
export const ATTITUDE: [string, string, number][] = [['tres_attentif', 'Très attentif', 4], ['correct', 'Correct', 3], ['fatigue', 'Fatigué', 2], ['dissipe', 'Dissipé', 1]]
const cle = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/[\s-]+/g, '_')
const score = (echelle: [string, string, number][], v: string | null | undefined) => echelle.find(([k]) => k === cle(v))?.[2] ?? null
export const libelle = (echelle: [string, string, number][], n: number | null) =>
  n == null ? '—' : echelle.reduce((best, e) => (Math.abs(e[2] - n) < Math.abs(best[2] - n) ? e : best))[1]

export type Evaluation = {
  date: string
  courseId: number | null
  missionId: number
  matiere: string
  duree: number | null
  statut: Course['status'] | null
  absence: boolean
  assimilation: number | null
  attitude: number | null
  assimilationTxt: string | null
  attitudeTxt: string | null
  notions: string | null
  blocages: string | null
  exercices: string | null
  message: string | null
}
export type Progression = {
  eleve: Beneficiaire | null
  evaluations: Evaluation[] // de la plus ancienne à la plus récente
  bilans: BilanPeriodique[]
  missions: Mission[]
  resume: {
    nbSeances: number
    nbEvaluees: number
    heures: number
    assimilationMoy: number | null
    attitudeMoy: number | null
    tendance: 'hausse' | 'stable' | 'baisse' | null
    parMatiere: { matiere: string; nb: number; moyenne: number }[]
  }
}

const moyenne = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null)
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
}
// Tendance : 3 dernières évaluations vs les 3 précédentes (≥ ½ point d'écart)
function tendance(xs: (number | null)[]) {
  const v = xs.filter((x): x is number => x != null)
  if (v.length < 4) return null
  const recent = moyenne(v.slice(-3))!
  const avant = moyenne(v.slice(-6, -3))!
  return recent - avant >= 0.5 ? 'hausse' : avant - recent >= 0.5 ? 'baisse' : 'stable'
}

export async function loadProgression(beneficiaireId: number, role: UserType): Promise<Progression> {
  const toutes = role === 'administrateur' ? await listMissionsAdmin() : await listMissions()
  const missions = toutes.filter((m) => m.beneficiaire_id === beneficiaireId)
  const [eleve, parMission, bilans] = await Promise.all([
    getBeneficiaire(beneficiaireId).catch(() => null),
    Promise.all(missions.map(async (m) => {
      const [courses, crs] = await Promise.all([
        listCourses({ mission_id: m.id }).catch(() => [] as Course[]),
        listComptesRendus({ mission_id: m.id }).catch(() => [] as CompteRendu[]),
      ])
      return { m, courses, crs }
    })),
    listBilans({ beneficiaire_id: beneficiaireId }).catch(() => [] as BilanPeriodique[]),
  ])

  const evaluations: Evaluation[] = []
  for (const { m, courses, crs } of parMission) {
    const byCourse = new Map(courses.map((c) => [c.id, c]))
    const vus = new Set<number>()
    for (const r of crs) {
      const c = r.course_id ? byCourse.get(r.course_id) : undefined
      if (c) vus.add(c.id)
      evaluations.push({
        date: c?.date_heure_debut ?? r.date_soumission ?? r.created_at,
        courseId: c?.id ?? null,
        missionId: m.id,
        matiere: m.matiere,
        duree: c ? c.heures_declarees ?? c.duree_minutes : null,
        statut: c?.status ?? null,
        absence: c?.status === 'absence_eleve',
        assimilation: score(ASSIMILATION, r.niveau_assimilation),
        attitude: score(ATTITUDE, r.attitude_concentration),
        assimilationTxt: r.niveau_assimilation,
        attitudeTxt: r.attitude_concentration,
        notions: r.notions_abordees,
        blocages: r.points_blocage,
        exercices: r.exercices_recommandes,
        message: r.remarques_parents,
      })
    }
    // Séances réalisées sans compte rendu lisible (ex. absences) : elles comptent dans l'historique
    for (const c of courses) {
      if (vus.has(c.id) || !['declaree', 'contestee', 'validee', 'absence_eleve'].includes(c.status)) continue
      evaluations.push({
        date: c.date_heure_debut, courseId: c.id, missionId: m.id, matiere: m.matiere, duree: c.heures_declarees ?? c.duree_minutes,
        statut: c.status, absence: c.status === 'absence_eleve', assimilation: null, attitude: null, assimilationTxt: null, attitudeTxt: null,
        notions: null, blocages: null, exercices: null, message: null,
      })
    }
  }
  evaluations.sort((a, b) => a.date.localeCompare(b.date))

  const notees = evaluations.filter((e) => !e.absence)
  const matieres = [...new Set(notees.map((e) => e.matiere))]
  return {
    eleve,
    evaluations,
    bilans: bilans.sort((a, b) => b.periode_fin.localeCompare(a.periode_fin)),
    missions,
    resume: {
      nbSeances: evaluations.length,
      nbEvaluees: notees.filter((e) => e.assimilation != null).length,
      heures: Math.round((evaluations.reduce((s, e) => s + (e.absence ? 0 : e.duree ?? 0), 0) / 60) * 10) / 10,
      assimilationMoy: moyenne(notees.map((e) => e.assimilation)),
      attitudeMoy: moyenne(notees.map((e) => e.attitude)),
      tendance: tendance(notees.map((e) => e.assimilation)),
      parMatiere: matieres.map((mt) => {
        const xs = notees.filter((e) => e.matiere === mt)
        return { matiere: mt, nb: xs.length, moyenne: moyenne(xs.map((e) => e.assimilation)) ?? 0 }
      }).sort((a, b) => b.moyenne - a.moyenne),
    },
  }
}
