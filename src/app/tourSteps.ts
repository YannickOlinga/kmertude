import type { UserType } from '../lib/session'
import type { IconName } from './icons'

// Mémorisation par utilisateur (localStorage) et relance via le bouton « ? »
export const TOUR_EVENT = 'kmertude:tour'
const KEY = (userId: number) => `kmertude:tour:v1:${userId}`
export const restartTour = () => window.dispatchEvent(new Event(TOUR_EVENT))
export const isTourDone = (userId: number) => { try { return localStorage.getItem(KEY(userId)) === 'done' } catch { return true } }
export const markTourDone = (userId: number) => { try { localStorage.setItem(KEY(userId), 'done') } catch { /* navigation privée */ } }

// Une étape : soit une carte centrée (pas de cible), soit une bulle accrochée à un élément [data-tour="…"]
export type TourStep = {
  target?: string
  title: string
  text: string
  icon?: IconName
}
export type TourScript = {
  intro: { title: string; lead: string; flow: [IconName, string][] }
  steps: TourStep[]
  finish: { title: string; text: string; cta: string; to: string }
}

export const TOURS: Record<UserType, TourScript> = {
  famille: {
    intro: {
      title: 'Bienvenue sur Kmertude',
      lead: 'Un conseiller vous accompagne à chaque étape. Voici comment ça marche :',
      flow: [
        ['users', 'Vous créez la fiche de l’élève'],
        ['pen', 'Vous décrivez votre besoin'],
        ['phone', 'Un conseiller vous rappelle et fixe le tarif'],
        ['cap', 'Nous vous présentons l’enseignant'],
      ],
    },
    steps: [
      { target: '/client', icon: 'home', title: 'Votre accueil', text: 'Retrouvez vos élèves, les séances à confirmer et les alertes importantes. Commencez ici en ajoutant un enfant… ou vous-même.' },
      { target: '/client/demande', icon: 'pen', title: 'Demander un cours', text: 'Matière, lieu, disponibilités : décrivez le besoin. Pas de tarif à saisir, notre équipe le fixe avec vous par téléphone.' },
      { target: '/client/missions', icon: 'book', title: 'Suivre les cours', text: 'Après chaque séance, l’enseignant envoie un compte rendu. Vous avez 72 h pour la confirmer ou la contester. Le chat avec l’enseignant est ici aussi.' },
      { target: '/messages', icon: 'chat', title: 'Messages', text: 'Une conversation par mission avec l’enseignant. Un badge vous signale les nouveaux messages.' },
      { target: '/client/factures', icon: 'receipt', title: 'Factures & paiement', text: 'Une seule facture par mois pour toute la famille, payable par MTN MoMo ou Orange Money.' },
      { target: 'notifications', icon: 'bell', title: 'Notifications', text: 'Messages, propositions, séances, factures : vous êtes prévenu ici en direct, sans recharger la page.' },
      { target: 'profil', icon: 'user', title: 'Votre profil', text: 'Gardez votre numéro à jour : c’est lui que le conseiller appelle.' },
    ],
    finish: { title: 'C’est parti !', text: 'Première étape : créer la fiche de l’élève qui suivra les cours.', cta: 'Ajouter un élève', to: '/client' },
  },

  enseignant: {
    intro: {
      title: 'Bienvenue dans l’équipe',
      lead: 'Kmertude vous envoie des missions près de chez vous. Voici le parcours :',
      flow: [
        ['folder', 'Vous complétez votre dossier'],
        ['checkCircle', 'Notre équipe certifie votre profil'],
        ['inbox', 'Vous recevez des propositions de mission'],
        ['money', 'Vous êtes payé par Mobile Money'],
      ],
    },
    steps: [
      { target: '/enseignant', icon: 'home', title: 'Votre tableau de bord', text: 'Le statut de votre profil s’affiche en premier. Tant qu’il n’est pas certifié, vous ne pouvez pas accepter de mission.' },
      { target: '/enseignant/dossier', icon: 'folder', title: 'Votre dossier', text: 'Trois choses à remplir : vos zones d’intervention, votre numéro Mobile Money et vos justificatifs (CNI, diplômes). C’est ce qui déclenche la certification.' },
      { target: '/enseignant/propositions', icon: 'inbox', title: 'Les propositions', text: 'Chaque proposition indique la matière, le niveau, le quartier et votre tarif. Les coordonnées de la famille sont dévoilées une fois la mission confirmée. Répondez sous 48 h.' },
      { target: '/enseignant/seance', icon: 'pen', title: 'Vos séances', text: 'Planifiez vos cours puis déclarez chaque séance avec un compte rendu. La famille a 72 h pour la confirmer.' },
      { target: '/messages', icon: 'chat', title: 'Messages', text: 'Échangez avec la famille de chaque mission : horaires, devoirs, imprévus.' },
      { target: 'notifications', icon: 'bell', title: 'Notifications', text: 'Messages, propositions, séances, factures : vous êtes prévenu ici en direct, sans recharger la page.' },
      { target: '/enseignant/gains', icon: 'wallet', title: 'Vos gains', text: 'Vos gains sont débloqués dès que la famille a payé, puis versés par bordereau sur votre Mobile Money.' },
    ],
    finish: { title: 'Prêt à commencer ?', text: 'Complétez votre dossier pour être certifié le plus vite possible.', cta: 'Compléter mon dossier', to: '/enseignant/dossier' },
  },

  administrateur: {
    intro: {
      title: 'Bienvenue dans le back-office',
      lead: 'Vous pilotez tout le parcours, de la demande au paiement :',
      flow: [
        ['list', 'Qualifier les demandes et fixer le tarif'],
        ['users', 'Proposer un enseignant certifié'],
        ['scale', 'Arbitrer les séances contestées'],
        ['wallet', 'Facturer, rapprocher, payer les profs'],
      ],
    },
    steps: [
      { target: '/admin', icon: 'chart', title: 'Cockpit', text: 'Les indicateurs clés en FCFA. Les cartes orange demandent une action, cliquez dessus pour y aller.' },
      { target: '/admin/statistiques', icon: 'trend', title: 'Statistiques', text: 'Visites du site, nouveaux parents et enseignants, demandes, missions et finances sur la période de votre choix, avec l’évolution par rapport à la période précédente.' },
      { target: '/admin/demandes', icon: 'list', title: 'Demandes', text: 'Qualifiez chaque demande (tarif client), puis proposez un enseignant : les profs les plus compatibles sont suggérés automatiquement avec un score.' },
      { target: '/admin/enseignants', icon: 'cap', title: 'Enseignants', text: 'Vérifiez les pièces, certifiez, refusez ou suspendez les profils, et gérez les comptes.' },
      { target: '/admin/clients', icon: 'users', title: 'Clients', text: 'Toutes les familles avec leurs élèves, demandes, missions et impayés.' },
      { target: '/admin/litiges', icon: 'scale', title: 'Litiges', text: 'Les séances contestées par les familles : validez en totalité, partiellement, ou annulez.' },
      { target: '/messages', icon: 'chat', title: 'Messages', text: 'Toutes les conversations familles ↔ enseignants, pour superviser et intervenir si besoin.' },
      { target: 'notifications', icon: 'bell', title: 'Notifications', text: 'Messages, propositions, séances, factures : vous êtes prévenu ici en direct, sans recharger la page.' },
      { target: '/admin/finance', icon: 'wallet', title: 'Finance', text: 'Générez et émettez les factures du mois, rapprochez les paiements Mobile Money reçus par SMS et payez les enseignants.' },
    ],
    finish: { title: 'À vous de jouer', text: 'Commencez par les demandes en attente.', cta: 'Voir les demandes', to: '/admin/demandes' },
  },
}
