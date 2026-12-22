import type { LevelClass, LevelData } from './levels'

// Pages « Stages en petits groupes » : même gabarit que les pages niveau (LevelPage).
// Pas de dates ni de tarifs figés : ils dépendent du calendrier de l'établissement et sont fixés par un conseiller.

export type Rubrique = 'scolaires' | 'vacances' | 'examens'
export type StageData = LevelData & { slug: string; rubrique: Rubrique; resume: string }

export const RUBRIQUES: Record<Rubrique, string> = {
  scolaires: 'Stages scolaires camerounais',
  vacances: 'Stages vacances',
  examens: 'Préparation examens',
}

const CTA = '/p.jpg'

// Onglets réutilisés : un stage vacances s'adresse à tous les cycles
const PAR_CYCLE = (objet: string): LevelClass[] => [
  { id: 'primaire', label: 'Primaire', title: `${objet} au primaire`, intro: 'Des séances courtes et rythmées pour consolider lecture, écriture et calcul sans perdre le goût d’apprendre.', goals: ['Revoir les notions mal comprises', 'Gagner en confiance', 'Garder un rythme de travail'], subjects: ['Français', 'Mathématiques', 'Anglais'], support: ['Petits groupes du même niveau', 'Exercices ludiques', 'Bilan remis aux parents'] },
  { id: 'college', label: 'Collège', title: `${objet} au collège`, intro: 'Le collège demande méthode et régularité : le stage reprend les points clés du programme et les méthodes de travail.', goals: ['Combler les lacunes', 'Acquérir une méthode', 'Anticiper le trimestre suivant'], subjects: ['Mathématiques', 'Français', 'Anglais', 'Sciences'], support: ['Fiches de synthèse', 'Exercices corrigés', 'Évaluation en fin de stage'] },
  { id: 'lycee', label: 'Lycée', title: `${objet} au lycée`, intro: 'Au lycée, chaque chapitre compte : le stage cible les matières de la série et prépare les évaluations.', goals: ['Maîtriser les chapitres clés', 'S’entraîner sur des sujets types', 'Organiser ses révisions'], subjects: ['Mathématiques', 'Physique-Chimie', 'SVT', 'Philosophie'], support: ['Groupes par série', 'Sujets corrigés', 'Conseils de méthode'] },
]

const FAQ_COMMUNE = [
  { q: 'Combien d’élèves par groupe ?', a: 'Les groupes restent petits et réunissent des élèves de même niveau, pour que chacun puisse poser ses questions. Un conseiller vous précise la composition du groupe.' },
  { q: 'Où ont lieu les stages ?', a: 'Près de chez vous ou en ligne, selon les groupes ouverts dans votre ville. Indiquez votre quartier dans le formulaire.' },
  { q: 'Comment connaître les dates et le tarif ?', a: 'Remplissez le formulaire : un conseiller vous rappelle avec les dates des prochains groupes et le tarif, sans engagement.' },
]

export const STAGES: StageData[] = [
  // ---------- Stages scolaires ----------
  {
    slug: 'stage-primaire', rubrique: 'scolaires', resume: 'De la SIL au CM2 : les fondamentaux et le CEP.',
    label: 'Stage primaire', inLabel: 'au primaire', profile: 'parent',
    hero: { image: '/f.jpg', title: 'Stage primaire en petit groupe', lead: 'Lecture, écriture, calcul : en petit groupe, votre enfant reprend les bases à son rythme et prépare sereinement le CEP et l’entrée en 6e.', tag: 'De la SIL au CM2' },
    challenges: [
      { title: 'Revoir les fondamentaux', text: 'Lecture, dictée et calcul mental, repris pas à pas.', image: '/c.jpg', offers: ['Petits groupes', 'Même niveau'] },
      { title: 'Apprendre avec les autres', text: 'Le groupe motive : on s’entraide, on s’encourage et on progresse ensemble.', image: '/g.jpg', offers: ['Ateliers', 'Jeux éducatifs'] },
      { title: 'Préparer le CEP', text: 'Sujets types et examens blancs pour aborder le CEP avec confiance.', image: '/d.jpg', offers: ['Annales', 'Examen blanc'] },
    ],
    classesTitle: 'En quelle classe est votre enfant ?',
    classes: [
      { id: 'sil-cp', label: 'SIL – CP', title: 'Bien lire et écrire', intro: 'Les premières années décident du rapport à l’école : on consolide les sons, les lettres et les nombres.', goals: ['Déchiffrer avec aisance', 'Écrire sans modèle', 'Compter jusqu’à 100'], subjects: ['Lecture', 'Écriture', 'Calcul'], support: ['Séances courtes', 'Activités ludiques', 'Mot aux parents'] },
      { id: 'ce', label: 'CE1 – CE2', title: 'Gagner en autonomie', intro: 'Grammaire, conjugaison et tables : le stage installe des automatismes solides.', goals: ['Conjuguer les temps simples', 'Connaître ses tables', 'Comprendre un texte'], subjects: ['Français', 'Mathématiques', 'Anglais'], support: ['Exercices progressifs', 'Fiches mémo', 'Bilan de fin de stage'] },
      { id: 'cm', label: 'CM1 – CM2', title: 'Viser le CEP et la 6e', intro: 'Dernier cycle du primaire : on révise tout le programme et on s’entraîne aux épreuves.', goals: ['Réussir le CEP', 'Préparer le concours d’entrée en 6e', 'Travailler seul'], subjects: ['Français', 'Mathématiques', 'Sciences', 'Histoire-Géo'], support: ['Annales corrigées', 'Examen blanc', 'Conseils de méthode'] },
    ],
    subjects: [
      { name: 'Français', tagline: 'Lecture, dictée et rédaction.' },
      { name: 'Mathématiques', tagline: 'Calcul, problèmes et géométrie.' },
      { name: 'Anglais', tagline: 'Les bases de la seconde langue officielle.' },
      { name: 'Sciences', tagline: 'Comprendre le monde qui l’entoure.' },
    ],
    cta: { image: CTA, title: 'Inscrire votre enfant à un stage', text: 'Indiquez sa classe et votre quartier : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-college', rubrique: 'scolaires', resume: 'De la 6e à la 3e : méthode, lacunes et BEPC.',
    label: 'Stage collège', inLabel: 'au collège', profile: 'parent',
    hero: { image: '/c.jpg', title: 'Stage collège en petit groupe', lead: 'De la 6e à la 3e, le stage reprend les notions mal comprises, installe une méthode de travail et prépare le BEPC.', tag: 'De la 6e à la 3e' },
    challenges: [
      { title: 'Combler les lacunes', text: 'Un diagnostic en début de stage, puis un travail ciblé sur les points faibles.', image: '/d.jpg', offers: ['Diagnostic', 'Exercices ciblés'] },
      { title: 'Apprendre à apprendre', text: 'Prise de notes, fiches de révision, gestion du temps.', image: '/b.jpg', offers: ['Méthodologie', 'Organisation'] },
      { title: 'Viser le BEPC', text: 'En 3e, entraînement sur les épreuves avec des sujets types corrigés.', image: '/h.jpg', offers: ['Annales', 'Examen blanc'] },
    ],
    classesTitle: 'En quelle classe est votre enfant ?',
    classes: [
      { id: '6e-5e', label: '6e – 5e', title: 'Réussir l’entrée au collège', intro: 'Nouveaux professeurs, nouvelles matières : on prend tout de suite de bonnes habitudes.', goals: ['S’organiser', 'Consolider le français et les maths', 'Prendre confiance'], subjects: ['Mathématiques', 'Français', 'Anglais'], support: ['Méthodologie', 'Exercices corrigés', 'Suivi des progrès'] },
      { id: '4e', label: '4e', title: 'Tenir le rythme en 4e', intro: 'Les notions se complexifient : physique, algèbre, rédaction argumentée.', goals: ['Maîtriser le calcul littéral', 'Rédiger un paragraphe argumenté', 'Réviser régulièrement'], subjects: ['Mathématiques', 'Physique-Chimie', 'Français'], support: ['Fiches de synthèse', 'Entraînement régulier', 'Bilan de fin de stage'] },
      { id: '3e', label: '3e', title: 'Préparer le BEPC', intro: 'Année d’examen : on révise tout le programme et on s’entraîne en conditions réelles.', goals: ['Réviser le programme', 'Gérer son temps à l’épreuve', 'Réussir le BEPC'], subjects: ['Mathématiques', 'Français', 'Anglais', 'Sciences'], support: ['Sujets types', 'Examen blanc', 'Conseils le jour J'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Algèbre, géométrie et problèmes.' },
      { name: 'Français', tagline: 'Grammaire, expression écrite et lecture.' },
      { name: 'Anglais', tagline: 'Compréhension et expression.' },
      { name: 'Physique-Chimie', tagline: 'Comprendre et appliquer les lois.' },
    ],
    cta: { image: CTA, title: 'Un stage pour reprendre confiance', text: 'Indiquez la classe et les matières : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-lycee', rubrique: 'scolaires', resume: 'De la 2nde à la Terminale : séries et examens.',
    label: 'Stage lycée', inLabel: 'au lycée', profile: 'parent',
    hero: { image: '/etudiante.jpg', title: 'Stage lycée en petit groupe', lead: 'De la Seconde à la Terminale, des groupes par série pour approfondir les matières clés et préparer le Probatoire et le Baccalauréat.', tag: 'De la 2nde à la Tle' },
    challenges: [
      { title: 'Approfondir les matières de la série', text: 'Groupes par série (C, D, A, TI…) pour travailler ce qui compte vraiment.', image: '/n.jpg', offers: ['Groupes par série', 'Matières à fort coefficient'] },
      { title: 'S’entraîner sur des sujets', text: 'Méthode de la dissertation, des exercices et des problèmes.', image: '/h.jpg', offers: ['Sujets corrigés', 'Méthode'] },
      { title: 'Préparer les examens', text: 'Probatoire en Première, Baccalauréat en Terminale : examens blancs et corrections détaillées.', image: '/d.jpg', offers: ['Examens blancs', 'Correction détaillée'] },
    ],
    classesTitle: 'En quelle classe êtes-vous ?',
    classes: [
      { id: '2nde', label: 'Seconde', title: 'Réussir la Seconde', intro: 'Une année charnière pour choisir sa série et poser des bases solides.', goals: ['Consolider les acquis du collège', 'Préparer le choix de série', 'Adopter une méthode'], subjects: ['Mathématiques', 'Physique-Chimie', 'Français'], support: ['Diagnostic', 'Exercices corrigés', 'Conseils d’orientation'] },
      { id: '1ere', label: 'Première', title: 'Préparer le Probatoire', intro: 'Les matières de la série prennent de l’ampleur : on vise le Probatoire.', goals: ['Maîtriser le programme', 'S’entraîner sur des sujets', 'Réussir le Probatoire'], subjects: ['Mathématiques', 'Physique-Chimie', 'SVT', 'Français'], support: ['Annales', 'Examen blanc', 'Fiches de révision'] },
      { id: 'tle', label: 'Terminale', title: 'Décrocher le Baccalauréat', intro: 'Dernière ligne droite : révisions structurées et entraînement intensif.', goals: ['Réviser tout le programme', 'Gérer son temps', 'Réussir le Bac'], subjects: ['Mathématiques', 'Physique-Chimie', 'Philosophie', 'SVT'], support: ['Examens blancs', 'Corrections détaillées', 'Méthode de la dissertation'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Analyse, probabilités et géométrie.' },
      { name: 'Physique-Chimie', tagline: 'Mécanique, électricité et chimie.' },
      { name: 'SVT', tagline: 'Biologie et géologie au programme.' },
      { name: 'Philosophie', tagline: 'Dissertation et commentaire de texte.' },
    ],
    cta: { image: CTA, title: 'Rejoindre un groupe de votre série', text: 'Indiquez votre classe et votre série : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },

  // ---------- Stages vacances ----------
  {
    slug: 'stage-ete', rubrique: 'vacances', resume: 'Juillet : bilan de l’année et remise à niveau.',
    label: 'Stage été', inLabel: 'pendant l’été', profile: 'parent',
    hero: { image: '/b.jpg', title: 'Stage d’été : faire le bilan de l’année', lead: 'Au début des grandes vacances, quelques semaines pour revoir ce qui n’a pas été compris pendant l’année, sans empiéter sur le repos.', tag: 'Début des vacances' },
    challenges: [
      { title: 'Faire le point', text: 'Un bilan des notions fragiles de l’année écoulée.', image: '/d.jpg', offers: ['Bilan', 'Plan de travail'] },
      { title: 'Remettre à niveau', text: 'Un travail ciblé pour repartir sur de bonnes bases.', image: '/c.jpg', offers: ['Exercices ciblés', 'Petits groupes'] },
      { title: 'Garder le rythme', text: 'Quelques matinées par semaine : on travaille et on profite des vacances.', image: '/n.jpg', offers: ['Matinées', 'Rythme léger'] },
    ],
    classesTitle: 'Pour quel niveau ?',
    classes: PAR_CYCLE('Le stage d’été'),
    subjects: [
      { name: 'Mathématiques', tagline: 'Reprendre les chapitres clés de l’année.' },
      { name: 'Français', tagline: 'Lecture, grammaire et expression.' },
      { name: 'Anglais', tagline: 'Pratiquer à l’oral et à l’écrit.' },
      { name: 'Méthodologie', tagline: 'Apprendre à s’organiser pour l’an prochain.' },
    ],
    cta: { image: CTA, title: 'Réserver un stage d’été', text: 'Indiquez le niveau et votre quartier : un conseiller vous propose les prochains groupes.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-toussaint', rubrique: 'vacances', resume: 'Fin octobre : premier bilan du trimestre.',
    label: 'Stage Toussaint', inLabel: 'à la Toussaint', profile: 'parent',
    hero: { image: '/d.jpg', title: 'Stage Toussaint : rectifier le tir tôt', lead: 'Après les premières évaluations, un stage court pour corriger les difficultés avant qu’elles ne s’installent. Les dates suivent le calendrier de votre établissement.', tag: 'Premier trimestre' },
    challenges: [
      { title: 'Analyser les premières notes', text: 'On part des évaluations du trimestre pour cibler le travail.', image: '/c.jpg', offers: ['Diagnostic', 'Plan de travail'] },
      { title: 'Corriger vite', text: 'Quelques jours suffisent pour reprendre une notion mal comprise.', image: '/g.jpg', offers: ['Stage court', 'Petits groupes'] },
      { title: 'Finir le trimestre en confiance', text: 'Une méthode pour aborder sereinement les compositions.', image: '/b.jpg', offers: ['Méthodologie', 'Exercices corrigés'] },
    ],
    classesTitle: 'Pour quel niveau ?',
    classes: PAR_CYCLE('Le stage Toussaint'),
    subjects: [
      { name: 'Mathématiques', tagline: 'Les chapitres du début d’année.' },
      { name: 'Français', tagline: 'Grammaire, orthographe et rédaction.' },
      { name: 'Physique-Chimie', tagline: 'Les bases du programme de l’année.' },
      { name: 'Anglais', tagline: 'Compréhension et expression.' },
    ],
    cta: { image: CTA, title: 'Réserver un stage Toussaint', text: 'Indiquez le niveau et votre quartier : un conseiller vous propose les prochains groupes.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-noel', rubrique: 'vacances', resume: 'Congés de Noël : bilan du 1er trimestre.',
    label: 'Stage Noël', inLabel: 'à Noël', profile: 'parent',
    hero: { image: '/g.jpg', title: 'Stage Noël : bien démarrer le 2e trimestre', lead: 'Pendant les congés de fin d’année, on fait le bilan du premier trimestre et on prépare la reprise, en gardant du temps pour les fêtes.', tag: 'Congés de fin d’année' },
    challenges: [
      { title: 'Faire le bilan du trimestre', text: 'Les résultats du bulletin guident le programme du stage.', image: '/d.jpg', offers: ['Bulletin', 'Diagnostic'] },
      { title: 'Consolider', text: 'Reprendre les notions fragiles avant d’aborder les nouvelles.', image: '/c.jpg', offers: ['Exercices ciblés', 'Petits groupes'] },
      { title: 'Préparer la reprise', text: 'Une avance sur les premiers chapitres du deuxième trimestre.', image: '/f.jpg', offers: ['Anticipation', 'Méthode'] },
    ],
    classesTitle: 'Pour quel niveau ?',
    classes: PAR_CYCLE('Le stage de Noël'),
    subjects: [
      { name: 'Mathématiques', tagline: 'Consolider avant le 2e trimestre.' },
      { name: 'Français', tagline: 'Expression écrite et lecture.' },
      { name: 'SVT', tagline: 'Réviser et comprendre les chapitres.' },
      { name: 'Anglais', tagline: 'Pratiquer pour progresser.' },
    ],
    cta: { image: CTA, title: 'Réserver un stage de Noël', text: 'Indiquez le niveau et votre quartier : un conseiller vous propose les prochains groupes.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-paques', rubrique: 'vacances', resume: 'Congés de Pâques : dernière ligne droite avant les examens.',
    label: 'Stage Pâques', inLabel: 'à Pâques', profile: 'parent',
    hero: { image: '/h.jpg', title: 'Stage Pâques : la dernière ligne droite', lead: 'Les congés de Pâques précèdent les examens officiels : c’est le moment idéal pour réviser intensivement et s’entraîner sur des sujets.', tag: 'Avant les examens' },
    challenges: [
      { title: 'Réviser l’essentiel', text: 'Les chapitres incontournables, repris de façon structurée.', image: '/etudiante.jpg', offers: ['Révisions', 'Fiches de synthèse'] },
      { title: 'S’entraîner aux épreuves', text: 'Sujets types en temps limité, corrigés en détail.', image: '/d.jpg', offers: ['Annales', 'Examen blanc'] },
      { title: 'Gérer le stress', text: 'Méthode, planning de révision et conseils pour le jour J.', image: '/b.jpg', offers: ['Planning', 'Conseils'] },
    ],
    classesTitle: 'Pour quel niveau ?',
    classes: PAR_CYCLE('Le stage de Pâques'),
    subjects: [
      { name: 'Mathématiques', tagline: 'Sujets types et méthodes.' },
      { name: 'Physique-Chimie', tagline: 'Exercices d’examen corrigés.' },
      { name: 'Français', tagline: 'Dissertation, résumé et commentaire.' },
      { name: 'Anglais', tagline: 'Préparer l’épreuve écrite et orale.' },
    ],
    cta: { image: CTA, title: 'Réserver un stage de Pâques', text: 'Indiquez le niveau et l’examen visé : un conseiller vous propose les prochains groupes.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'stage-grandes-vacances', rubrique: 'vacances', resume: 'Août – septembre : préparer la rentrée.',
    label: 'Stage Grandes Vacances', inLabel: 'pendant les grandes vacances', profile: 'parent',
    hero: { image: '/n.jpg', title: 'Stage Grandes Vacances : préparer la rentrée', lead: 'En fin de vacances, on reprend le rythme et on prend de l’avance sur le programme de la classe suivante pour aborder la rentrée sereinement.', tag: 'Avant la rentrée' },
    challenges: [
      { title: 'Reprendre le rythme', text: 'Retrouver de bonnes habitudes de travail avant la rentrée.', image: '/b.jpg', offers: ['Rythme progressif', 'Méthode'] },
      { title: 'Prendre de l’avance', text: 'Les premiers chapitres de la classe suivante, déjà vus en stage.', image: '/c.jpg', offers: ['Anticipation', 'Petits groupes'] },
      { title: 'Changer de cycle', text: 'Entrée en 6e, en 2nde ou à l’université : un accompagnement dédié.', image: '/etudiante.jpg', offers: ['Transition', 'Orientation'] },
    ],
    classesTitle: 'Pour quel niveau ?',
    classes: PAR_CYCLE('Le stage de rentrée'),
    subjects: [
      { name: 'Mathématiques', tagline: 'Les bases de la classe suivante.' },
      { name: 'Français', tagline: 'Lecture et expression écrite.' },
      { name: 'Anglais', tagline: 'Retrouver l’aisance à l’oral.' },
      { name: 'Méthodologie', tagline: 'S’organiser dès le premier jour.' },
    ],
    cta: { image: CTA, title: 'Réserver un stage de rentrée', text: 'Indiquez la classe de la rentrée : un conseiller vous propose les prochains groupes.' },
    faq: FAQ_COMMUNE,
  },

  // ---------- Préparation examens ----------
  {
    slug: 'preparation-bepc', rubrique: 'examens', resume: 'Fin de 3e : réviser et s’entraîner aux épreuves.',
    label: 'BEPC', inLabel: 'pour le BEPC', profile: 'parent',
    hero: { image: '/d.jpg', title: 'Préparation au BEPC', lead: 'Le BEPC clôt le premier cycle du secondaire. En petit groupe, votre enfant révise le programme de 3e et s’entraîne sur des sujets types.', tag: 'Classe de 3e' },
    challenges: [
      { title: 'Réviser le programme', text: 'Toutes les matières de l’examen, reprises de façon structurée.', image: '/c.jpg', offers: ['Révisions', 'Fiches'] },
      { title: 'S’entraîner', text: 'Sujets des sessions précédentes, en temps limité.', image: '/g.jpg', offers: ['Annales', 'Examen blanc'] },
      { title: 'Préparer l’oral et le sport', text: 'Conseils pour les épreuves orales et pratiques.', image: '/h.jpg', offers: ['Oral', 'Conseils'] },
    ],
    classesTitle: 'Quelle formule ?',
    classes: [
      { id: 'annee', label: 'Toute l’année', title: 'Préparation sur l’année', intro: 'Un groupe hebdomadaire qui suit le programme de 3e jusqu’à l’examen.', goals: ['Suivre le programme', 'Combler les lacunes', 'Réviser progressivement'], subjects: ['Mathématiques', 'Français', 'Anglais'], support: ['Séances hebdomadaires', 'Évaluations régulières', 'Bilan trimestriel'] },
      { id: 'intensif', label: 'Stage intensif', title: 'Stage intensif avant l’examen', intro: 'Quelques jours de révisions intensives pendant les congés.', goals: ['Réviser l’essentiel', 'S’entraîner en conditions réelles', 'Gagner en confiance'], subjects: ['Mathématiques', 'Français', 'Sciences', 'Histoire-Géo'], support: ['Examen blanc', 'Correction détaillée', 'Conseils le jour J'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Les exercices types du BEPC.' },
      { name: 'Français', tagline: 'Rédaction, grammaire et compréhension.' },
      { name: 'Anglais', tagline: 'L’épreuve écrite et orale.' },
      { name: 'Sciences', tagline: 'SVT et Physique-Chimie.' },
    ],
    cta: { image: CTA, title: 'Préparer le BEPC avec un groupe', text: 'Indiquez votre quartier : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'preparation-probatoire', rubrique: 'examens', resume: 'Classe de Première : les matières de la série.',
    label: 'Probatoire', inLabel: 'pour le Probatoire', profile: 'parent',
    hero: { image: '/etudiante.jpg', title: 'Préparation au Probatoire', lead: 'Le Probatoire conditionne le passage en Terminale. Des groupes par série pour travailler les matières à fort coefficient et s’entraîner sur des sujets.', tag: 'Classe de Première' },
    challenges: [
      { title: 'Travailler par série', text: 'Des groupes C, D, A, TI… pour cibler les bonnes matières.', image: '/n.jpg', offers: ['Groupes par série', 'Coefficients'] },
      { title: 'Maîtriser la méthode', text: 'Dissertation, problèmes, exercices : la méthode attendue par les correcteurs.', image: '/d.jpg', offers: ['Méthode', 'Corrigés'] },
      { title: 'Examens blancs', text: 'Des épreuves en conditions réelles, corrigées en détail.', image: '/h.jpg', offers: ['Examen blanc', 'Bilan'] },
    ],
    classesTitle: 'Quelle série ?',
    classes: [
      { id: 'c-d', label: 'Séries C et D', title: 'Séries scientifiques', intro: 'Mathématiques, Physique-Chimie et SVT au cœur de la préparation.', goals: ['Maîtriser les chapitres clés', 'Résoudre des problèmes', 'Gérer son temps'], subjects: ['Mathématiques', 'Physique-Chimie', 'SVT'], support: ['Sujets types', 'Examen blanc', 'Fiches de synthèse'] },
      { id: 'a', label: 'Séries A', title: 'Séries littéraires', intro: 'Français, philosophie et langues : on travaille l’écrit et l’argumentation.', goals: ['Structurer une dissertation', 'Enrichir son expression', 'Analyser un texte'], subjects: ['Français', 'Langues', 'Histoire-Géo'], support: ['Méthode de la dissertation', 'Corrigés', 'Examen blanc'] },
      { id: 'ti', label: 'Séries techniques', title: 'Séries techniques', intro: 'Matières générales et techniques pour réussir l’examen.', goals: ['Consolider les mathématiques', 'Réviser les matières techniques', 'S’entraîner'], subjects: ['Mathématiques', 'Physique', 'Informatique'], support: ['Sujets types', 'Exercices corrigés', 'Bilan'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Les problèmes types du Probatoire.' },
      { name: 'Physique-Chimie', tagline: 'Exercices d’examen corrigés.' },
      { name: 'Français', tagline: 'Dissertation, résumé et commentaire.' },
      { name: 'SVT', tagline: 'Les chapitres incontournables.' },
    ],
    cta: { image: CTA, title: 'Préparer le Probatoire en groupe', text: 'Indiquez votre série et votre quartier : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'preparation-baccalaureat', rubrique: 'examens', resume: 'Terminale : révisions intensives et examens blancs.',
    label: 'Baccalauréat', inLabel: 'pour le Baccalauréat', profile: 'parent',
    hero: { image: '/etudiante-campus.jpg', title: 'Préparation au Baccalauréat', lead: 'Le Bac ouvre les portes du supérieur. En groupe par série, on révise tout le programme de Terminale et on multiplie les épreuves en conditions réelles.', tag: 'Classe de Terminale' },
    challenges: [
      { title: 'Réviser tout le programme', text: 'Un planning de révision structuré, matière par matière.', image: '/etudiante.jpg', offers: ['Planning', 'Fiches'] },
      { title: 'Philosophie et dissertation', text: 'La méthode pour une épreuve qui fait souvent peur.', image: '/d.jpg', offers: ['Méthode', 'Corrigés'] },
      { title: 'Examens blancs', text: 'Des sujets en temps réel, corrigés comme à l’examen.', image: '/n.jpg', offers: ['Examen blanc', 'Bilan'] },
    ],
    classesTitle: 'Quelle série ?',
    classes: [
      { id: 'c-d', label: 'Séries C et D', title: 'Séries scientifiques', intro: 'Analyse, probabilités, mécanique, biologie : les chapitres qui tombent.', goals: ['Maîtriser l’analyse et les probabilités', 'Résoudre des problèmes complets', 'Gérer le temps de l’épreuve'], subjects: ['Mathématiques', 'Physique-Chimie', 'SVT'], support: ['Annales corrigées', 'Examens blancs', 'Fiches de synthèse'] },
      { id: 'a', label: 'Séries A', title: 'Séries littéraires', intro: 'Philosophie, français et langues au cœur de la préparation.', goals: ['Réussir la dissertation', 'Argumenter avec rigueur', 'Analyser un texte'], subjects: ['Philosophie', 'Français', 'Langues'], support: ['Méthode', 'Corrigés commentés', 'Examen blanc'] },
      { id: 'ti', label: 'Séries techniques', title: 'Séries techniques', intro: 'Matières générales et techniques pour viser la mention.', goals: ['Consolider les mathématiques', 'Réviser les matières techniques', 'S’entraîner'], subjects: ['Mathématiques', 'Physique', 'Informatique'], support: ['Sujets types', 'Exercices corrigés', 'Bilan'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Analyse, probabilités, géométrie.' },
      { name: 'Physique-Chimie', tagline: 'Mécanique, électricité, chimie organique.' },
      { name: 'Philosophie', tagline: 'Dissertation et commentaire de texte.' },
      { name: 'SVT', tagline: 'Génétique, immunologie, géologie.' },
    ],
    cta: { image: CTA, title: 'Préparer le Bac en groupe', text: 'Indiquez votre série et votre quartier : un conseiller vous propose le groupe adapté.' },
    faq: FAQ_COMMUNE,
  },
  {
    slug: 'preparation-concours', rubrique: 'examens', resume: 'Entrée en 6e, lycées et grandes écoles.',
    label: 'Concours d’entrée', inLabel: 'pour les concours', profile: 'parent',
    hero: { image: '/g.jpg', title: 'Préparation aux concours d’entrée', lead: 'Concours d’entrée en 6e, lycées techniques ou grandes écoles : une préparation ciblée sur les épreuves, avec des sujets des sessions précédentes.', tag: 'Concours' },
    challenges: [
      { title: 'Connaître les épreuves', text: 'Le format, le barème et les attentes de chaque concours.', image: '/d.jpg', offers: ['Format', 'Barème'] },
      { title: 'S’entraîner sur les annales', text: 'Des sujets des sessions précédentes, corrigés en détail.', image: '/c.jpg', offers: ['Annales', 'Corrigés'] },
      { title: 'Se démarquer', text: 'Rapidité, méthode et culture générale pour faire la différence.', image: '/n.jpg', offers: ['Méthode', 'Culture générale'] },
    ],
    classesTitle: 'Quel concours ?',
    classes: [
      { id: '6e', label: 'Entrée en 6e', title: 'Concours d’entrée en 6e', intro: 'Pour les élèves de CM2 qui visent un établissement sélectif.', goals: ['Réviser le programme du primaire', 'Gagner en rapidité', 'Se familiariser avec les épreuves'], subjects: ['Français', 'Mathématiques', 'Culture générale'], support: ['Annales', 'Concours blanc', 'Conseils aux parents'] },
      { id: 'lycees', label: 'Lycées techniques', title: 'Entrée dans les lycées techniques', intro: 'Pour les élèves qui visent une filière technique ou professionnelle.', goals: ['Consolider les bases', 'Préparer les épreuves spécifiques', 'S’entraîner'], subjects: ['Mathématiques', 'Français', 'Sciences'], support: ['Sujets types', 'Corrigés', 'Bilan'] },
      { id: 'ecoles', label: 'Grandes écoles', title: 'Concours des grandes écoles', intro: 'Après le Bac : écoles d’ingénieurs, de santé, normales supérieures…', goals: ['Maîtriser les matières du concours', 'Travailler la culture générale', 'Gérer la pression'], subjects: ['Mathématiques', 'Physique-Chimie', 'Biologie', 'Culture générale'], support: ['Annales des concours', 'Concours blancs', 'Méthode'] },
    ],
    subjects: [
      { name: 'Mathématiques', tagline: 'Rapidité et rigueur.' },
      { name: 'Français', tagline: 'Rédaction et compréhension.' },
      { name: 'Culture générale', tagline: 'Actualité, histoire et société.' },
      { name: 'Sciences', tagline: 'Physique, chimie et biologie.' },
    ],
    cta: { image: CTA, title: 'Préparer un concours', text: 'Indiquez le concours visé : un conseiller vous propose la préparation adaptée.' },
    faq: FAQ_COMMUNE,
  },
]

export const stageParSlug = (slug: string | undefined) => STAGES.find((s) => s.slug === slug) ?? null
export const lienStage = (slug: string) => `/stages/${slug}`
