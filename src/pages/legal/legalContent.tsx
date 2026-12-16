/* eslint-disable react-refresh/only-export-components -- module de contenu (textes JSX), sans composant à rafraîchir */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Lang } from '../../lib/i18n'
import { ChoixCookies } from '../../components/CookieBanner.tsx'

// Pages légales, en français et en anglais (rédigées séparément : pas de traduction automatique).
// Les mentions surlignées « À compléter » doivent être remplacées par les informations officielles
// de la société avant la mise en ligne : elles ne sont connues que de l'éditeur.

export type LegalSection = { id: string; h: string; body: ReactNode }
export type LegalDoc = { slug: string; title: string; short: string; intro: ReactNode; sections: LegalSection[] }

export const LEGAL_UPDATED: Record<Lang, string> = { fr: '16 décembre 2026', en: 'December 16, 2026' }
export const TELEPHONE = '+237 622 244 994'
const TEL = <a href="tel:+237622244994">{TELEPHONE}</a>

const todoFr = (what: string) => <mark className="lg-todo">À compléter : {what}</mark>
const todoEn = (what: string) => <mark className="lg-todo">To be completed: {what}</mark>

/* =====================================================================
   FRANÇAIS
   ===================================================================== */
const FR: LegalDoc[] = [
  {
    slug: 'mentions-legales',
    title: 'Mentions légales',
    short: 'Mentions légales',
    intro: <>Informations sur l’éditeur et l’hébergement du site Kmertude, publiées conformément à la loi n° 2010/021 du 21 décembre 2010 régissant le commerce électronique au Cameroun.</>,
    sections: [
      {
        id: 'editeur',
        h: 'Éditeur du site',
        body: (
          <dl className="lg-dl">
            <div><dt>Raison sociale</dt><dd>{todoFr('dénomination et forme juridique')}</dd></div>
            <div><dt>Siège social</dt><dd>{todoFr('adresse complète et ville')}</dd></div>
            <div><dt>RCCM</dt><dd>{todoFr('numéro du registre du commerce')}</dd></div>
            <div><dt>NIU</dt><dd>{todoFr('numéro d’identifiant unique')}</dd></div>
            <div><dt>Directeur de la publication</dt><dd>{todoFr('nom et fonction')}</dd></div>
          </dl>
        ),
      },
      {
        id: 'contact',
        h: 'Nous contacter',
        body: (
          <dl className="lg-dl">
            <div><dt>Téléphone</dt><dd>{TEL}, du lundi au samedi, de 8 h à 19 h</dd></div>
            <div><dt>Email</dt><dd>{todoFr('adresse de contact')}</dd></div>
            <div><dt>Clients et enseignants</dt><dd>la messagerie de votre espace, rubrique « Écrire à mon conseiller »</dd></div>
          </dl>
        ),
      },
      {
        id: 'hebergement',
        h: 'Hébergement',
        body: (
          <dl className="lg-dl">
            <div><dt>Site web</dt><dd>GitHub Pages — GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis</dd></div>
            <div><dt>Plateforme et données</dt><dd>{todoFr('nom et adresse de l’hébergeur du serveur applicatif')}</dd></div>
          </dl>
        ),
      },
      {
        id: 'activite',
        h: 'Activité',
        body: (
          <p>
            Kmertude est une plateforme de soutien scolaire supervisé. Elle met en relation des familles et des apprenants
            avec des enseignants dont le dossier a été vérifié, organise les cours à domicile, en ligne ou en petit groupe,
            assure le suivi pédagogique et gère la facturation des familles et la rémunération des enseignants.
          </p>
        ),
      },
      {
        id: 'propriete',
        h: 'Propriété intellectuelle',
        body: (
          <p>
            L’ensemble des contenus du site (textes, logo, illustrations, photographies, mise en page, code) est la propriété
            de l’éditeur ou utilisé avec l’autorisation de leurs auteurs. Toute reproduction, représentation ou réutilisation,
            totale ou partielle, sans accord écrit préalable est interdite. Les fonds de carte proviennent d’OpenStreetMap
            (© les contributeurs d’OpenStreetMap, licence ODbL).
          </p>
        ),
      },
      {
        id: 'responsabilite',
        h: 'Responsabilité',
        body: (
          <p>
            L’éditeur s’efforce de fournir des informations exactes et à jour, sans pouvoir garantir l’absence d’erreur ni la
            disponibilité permanente du site. Les liens vers des sites tiers sont fournis à titre indicatif : l’éditeur n’est
            pas responsable de leur contenu.
          </p>
        ),
      },
      {
        id: 'signalement',
        h: 'Signaler un contenu',
        body: (
          <p>
            Pour signaler un contenu illicite ou un comportement inapproprié (message, compte rendu, profil), contactez-nous
            au {TEL}. Nous traitons chaque signalement dans les meilleurs délais.
          </p>
        ),
      },
      {
        id: 'droit',
        h: 'Droit applicable',
        body: <p>Le site et les présentes mentions sont soumis au droit camerounais.</p>,
      },
    ],
  },
  {
    slug: 'conditions-generales',
    title: 'Conditions générales de service',
    short: 'Conditions générales',
    intro: <>Ces conditions encadrent l’utilisation de la plateforme Kmertude par les familles, les apprenants adultes et les enseignants. Créer un compte ou envoyer une demande vaut acceptation de ces conditions.</>,
    sections: [
      {
        id: 'service',
        h: '1. Le service',
        body: (
          <p>
            Kmertude propose des cours particuliers à domicile, en ligne ou en petit groupe, du primaire au supérieur et pour
            les adultes. La plateforme qualifie chaque demande, sélectionne un enseignant certifié, suit les séances et gère la
            facturation. Les cours sont organisés exclusivement via la plateforme.
          </p>
        ),
      },
      {
        id: 'comptes',
        h: '2. Comptes',
        body: (
          <ul>
            <li>Chaque utilisateur est responsable de la confidentialité de ses identifiants et des actions faites depuis son compte.</li>
            <li>Les informations fournies (identité, téléphone, adresse des cours) doivent être exactes et tenues à jour.</li>
            <li>Un parent peut créer la fiche de ses enfants mineurs ; il reste responsable des informations saisies pour eux.</li>
          </ul>
        ),
      },
      {
        id: 'demandes',
        h: '3. Demandes et tarifs',
        body: (
          <ul>
            <li>La famille décrit son besoin (élève, matière, lieu, disponibilités). Un conseiller la rappelle pour le préciser.</li>
            <li>Le tarif horaire est fixé par Kmertude et communiqué avant toute affectation. Les montants sont en francs CFA (FCFA).</li>
            <li>Une demande peut être annulée par la famille tant qu’aucun enseignant ne lui a été affecté.</li>
          </ul>
        ),
      },
      {
        id: 'affectation',
        h: '4. Affectation de l’enseignant',
        body: (
          <ul>
            <li>Kmertude propose la mission à un ou plusieurs enseignants certifiés. La proposition est anonymisée et valable 48 heures.</li>
            <li>Le nom de famille, le téléphone et le point de repère ne sont communiqués à l’enseignant qu’une fois l’affectation confirmée par Kmertude.</li>
            <li>Si l’entente ne convient pas, la famille peut demander un autre enseignant à son conseiller.</li>
          </ul>
        ),
      },
      {
        id: 'seances',
        h: '5. Séances et comptes rendus',
        body: (
          <ul>
            <li>L’enseignant planifie les séances avec la famille. Après chaque séance, il déclare sa durée réelle et rédige un compte rendu (notions abordées, appréciations, conseils).</li>
            <li>La famille dispose de <b>72 heures</b> pour confirmer la séance ou la contester en indiquant un motif. Sans réponse dans ce délai, la séance est réputée confirmée.</li>
            <li>Une séance contestée est examinée par l’équipe Kmertude, qui peut la valider en totalité, partiellement ou l’annuler. Sa décision est motivée et visible par la famille et l’enseignant.</li>
          </ul>
        ),
      },
      {
        id: 'facturation',
        h: '6. Facturation et paiement',
        body: (
          <ul>
            <li>Les séances confirmées sont facturées chaque mois, sur une facture unique pour la famille.</li>
            <li>Le paiement s’effectue par MTN Mobile Money ou Orange Money, depuis l’espace client ou auprès d’un conseiller.</li>
            <li>Une facture non réglée plus de <b>10 jours</b> après son échéance, ou un encours supérieur au plafond fixé pour la famille, suspend la création de nouvelles demandes jusqu’à régularisation. Les cours en cours ne sont pas interrompus.</li>
            <li>Un paiement supérieur au montant dû est conservé en crédit et déduit des factures suivantes.</li>
          </ul>
        ),
      },
      {
        id: 'enseignants',
        h: '7. Enseignants',
        body: (
          <ul>
            <li>Un enseignant ne reçoit de mission qu’après certification de son dossier : pièce d’identité, diplômes ou justificatif d’études, zones d’intervention et numéro Mobile Money.</li>
            <li>Il reste libre d’accepter ou de refuser chaque proposition.</li>
            <li>Sa rémunération est débloquée une fois la facture correspondante payée par la famille, puis versée par bordereau sur le compte Mobile Money déclaré, dont il doit être titulaire.</li>
            <li>Il s’engage à ne pas solliciter de paiement direct auprès des familles ni à organiser de cours en dehors de la plateforme avec les familles qu’elle lui a présentées.</li>
          </ul>
        ),
      },
      {
        id: 'engagements',
        h: '8. Engagements de chacun',
        body: (
          <ul>
            <li>Utiliser la messagerie avec courtoisie, uniquement pour l’organisation et le suivi des cours.</li>
            <li>Pour un élève mineur, un adulte responsable est joignable pendant les séances à domicile.</li>
            <li>Prévenir le plus tôt possible en cas d’empêchement, par la messagerie de la mission.</li>
          </ul>
        ),
      },
      {
        id: 'responsabilite',
        h: '9. Responsabilité',
        body: (
          <p>
            Kmertude vérifie le dossier des enseignants et supervise le déroulement des missions. Elle ne garantit pas un
            résultat scolaire, qui dépend aussi de l’investissement de l’élève. Kmertude n’est pas responsable des
            interruptions du service dues à des causes extérieures (réseau, opérateurs de paiement, force majeure).
          </p>
        ),
      },
      {
        id: 'resiliation',
        h: '10. Fermeture et suspension du compte',
        body: (
          <p>
            L’utilisateur peut fermer son compte à tout moment, sous réserve du règlement des sommes dues ; il suffit d’en
            faire la demande à son conseiller. Kmertude peut suspendre un compte en cas de manquement à ces conditions,
            après en avoir informé l’utilisateur.
          </p>
        ),
      },
      {
        id: 'modifications',
        h: '11. Modification des conditions',
        body: (
          <p>
            Ces conditions peuvent évoluer. La date de mise à jour figure en haut de cette page ; en cas de changement
            important, les utilisateurs en sont informés dans leur espace.
          </p>
        ),
      },
      {
        id: 'litiges',
        h: '12. Droit applicable et litiges',
        body: (
          <p>
            Ces conditions sont soumises au droit camerounais. En cas de différend, les parties recherchent d’abord une
            solution amiable avec l’équipe Kmertude ; à défaut, les juridictions compétentes de {todoFr('ville du siège')} seront saisies.
          </p>
        ),
      },
    ],
  },
  {
    slug: 'donnees-personnelles',
    title: 'Données personnelles',
    short: 'Données personnelles',
    intro: <>Kmertude traite vos données dans le respect de la loi n° 2010/012 du 21 décembre 2010 relative à la cybersécurité et à la cybercriminalité au Cameroun. Cette page explique quelles données nous utilisons, pourquoi, et comment exercer vos droits.</>,
    sections: [
      {
        id: 'responsable',
        h: 'Responsable du traitement',
        body: <p>L’éditeur du site, {todoFr('dénomination')}, dont les coordonnées figurent dans les <Link to="/mentions-legales">mentions légales</Link>.</p>,
      },
      {
        id: 'donnees',
        h: 'Données collectées',
        body: (
          <ul>
            <li><b>Compte</b> : nom, prénom, nom d’utilisateur, email, téléphone, mot de passe (enregistré chiffré), photo ou avatar si vous en choisissez un.</li>
            <li><b>Élèves</b> : prénom, nom, classe, établissement, objectifs et besoins particuliers indiqués par le parent ou l’apprenant.</li>
            <li><b>Cours</b> : adresse des cours (ville, quartier, point de repère), disponibilités, demandes, séances, comptes rendus et appréciations, messages échangés.</li>
            <li><b>Enseignants</b> : pièces justificatives (identité, diplômes), zones d’intervention, numéro Mobile Money et nom du titulaire.</li>
            <li><b>Paiements</b> : factures, montants, numéro payeur et références de transaction Mobile Money.</li>
            <li><b>Mesure d’audience</b> : pages vues, type d’appareil et site d’origine, rattachés à un identifiant aléatoire — sans cookie ni adresse IP conservée.</li>
          </ul>
        ),
      },
      {
        id: 'finalites',
        h: 'Pourquoi nous les utilisons',
        body: (
          <ul>
            <li>Vous rappeler, qualifier votre demande et fixer le tarif.</li>
            <li>Choisir un enseignant adapté et organiser les cours.</li>
            <li>Assurer le suivi pédagogique (comptes rendus, progression, bilans).</li>
            <li>Facturer, encaisser les paiements et rémunérer les enseignants.</li>
            <li>Vérifier l’identité et les diplômes des enseignants.</li>
            <li>Améliorer le site grâce à des statistiques de visite anonymes.</li>
            <li>Respecter nos obligations légales et comptables.</li>
          </ul>
        ),
      },
      {
        id: 'bases',
        h: 'Sur quelle base',
        body: (
          <p>
            L’exécution du service que vous demandez (cours, suivi, facturation), nos obligations légales (comptabilité),
            votre consentement (rappel par un conseiller, newsletter, mesure d’audience anonyme acceptée dans le bandeau).
          </p>
        ),
      },
      {
        id: 'destinataires',
        h: 'Qui y a accès',
        body: (
          <ul>
            <li>L’équipe Kmertude, pour l’organisation des cours et le suivi.</li>
            <li>L’enseignant affecté, pour le strict nécessaire : prénom de l’élève, niveau, quartier, puis nom et téléphone une fois l’affectation confirmée. Les propositions envoyées aux enseignants sont anonymisées.</li>
            <li>MTN Mobile Money et Orange Money, uniquement pour les informations nécessaires au paiement.</li>
            <li>Nos hébergeurs techniques (voir les <Link to="/mentions-legales">mentions légales</Link>).</li>
            <li>OpenStreetMap, pour la carte de l’espace enseignant : le nom du quartier et de la ville est envoyé à son service de géolocalisation, sans nom ni coordonnées de la famille.</li>
          </ul>
        ),
      },
      {
        id: 'transferts',
        h: 'Transferts hors du Cameroun',
        body: (
          <p>
            Le site est servi par GitHub Pages (États-Unis) et la carte utilise les services d’OpenStreetMap (Royaume-Uni et
            Union européenne). Ces services ne reçoivent que les informations techniques nécessaires à l’affichage des pages
            et de la carte. Vos données ne sont jamais vendues.
          </p>
        ),
      },
      {
        id: 'conservation',
        h: 'Durée de conservation',
        body: (
          <ul>
            <li>Données de compte et de cours : tant que le compte est actif, puis archivées pendant la durée légale de conservation des pièces comptables.</li>
            <li>Demandes de rappel non abouties : supprimées au bout de 12 mois.</li>
            <li>Pièces justificatives d’un enseignant dont le dossier est refusé : supprimées au bout de 12 mois.</li>
          </ul>
        ),
      },
      {
        id: 'mineurs',
        h: 'Données des mineurs',
        body: (
          <p>
            Les fiches des élèves mineurs sont créées et gérées par leur parent ou responsable légal, titulaire du compte.
            Seules les informations utiles aux cours sont demandées.
          </p>
        ),
      },
      {
        id: 'securite',
        h: 'Sécurité',
        body: (
          <p>
            Les échanges avec la plateforme sont chiffrés (HTTPS) et les mots de passe ne sont jamais stockés en clair. Les
            documents des enseignants ne sont consultables que par leur auteur et l’équipe de validation. L’accès aux données
            est limité aux personnes qui en ont besoin.
          </p>
        ),
      },
      {
        id: 'droits',
        h: 'Vos droits',
        body: (
          <p>
            Vous pouvez accéder à vos données, les corriger, demander leur suppression ou vous opposer à leur utilisation.
            La plupart de vos informations se modifient directement depuis votre <Link to="/profil">profil</Link>. Pour toute
            autre demande, écrivez à {todoFr('adresse email dédiée')} ou appelez le {TEL} : nous répondons sous 30 jours.
          </p>
        ),
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Cookies et stockage local',
    short: 'Cookies',
    intro: <>Kmertude n’utilise <b>aucun cookie</b>, ni publicitaire ni de suivi. Le site enregistre seulement quelques informations dans le stockage local de votre navigateur, pour fonctionner et retenir vos préférences.</>,
    sections: [
      {
        id: 'stockage',
        h: 'Ce que nous enregistrons sur votre appareil',
        body: (
          <div className="lg-table-wrap">
            <table className="lg-table">
              <thead><tr><th>Élément</th><th>À quoi il sert</th><th>Durée</th></tr></thead>
              <tbody>
                <tr><td>Session</td><td>Vous garder connecté(e) à votre espace</td><td>Jusqu’à la déconnexion</td></tr>
                <tr><td>Thème et langue</td><td>Retenir le mode clair ou sombre et la langue choisie</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Recherches récentes</td><td>Pré-remplir vos prochaines demandes depuis l’accueil</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Newsletter</td><td>Mémoriser votre inscription</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Tutoriel</td><td>Ne pas vous remontrer la visite guidée déjà vue</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Photos et avatars</td><td>Afficher plus vite les photos de profil</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Carte (enseignants)</td><td>Éviter de relocaliser les mêmes quartiers</td><td>Jusqu’à suppression</td></tr>
                <tr><td>Mesure d’audience</td><td>Compter les visites avec un identifiant aléatoire, sans donnée personnelle</td><td>Jusqu’à suppression (visite : jusqu’à la fermeture de l’onglet)</td></tr>
                <tr><td>Votre choix (bandeau)</td><td>Retenir si vous avez accepté ou refusé la mesure d’audience</td><td>Jusqu’à suppression</td></tr>
              </tbody>
            </table>
          </div>
        ),
      },
      {
        id: 'audience',
        h: 'Mesure d’audience',
        body: (
          <>
            <p>
              Avec votre accord, donné dans le bandeau affiché lors de votre première visite, nous comptons les pages vues pour
              savoir quelles pages sont utiles. L’identifiant utilisé est tiré au hasard : il ne permet pas de vous identifier et
              n’est partagé avec aucun tiers. Sans accord, ou si votre navigateur envoie le signal « Ne pas me suivre » (Do Not
              Track), aucune visite n’est comptée. Refuser n’empêche pas d’utiliser le site.
            </p>
            <ChoixCookies lang="fr" />
          </>
        ),
      },
      {
        id: 'supprimer',
        h: 'Comment les supprimer',
        body: (
          <p>
            La déconnexion efface votre session. Vous pouvez supprimer toutes ces informations à tout moment depuis les réglages
            de votre navigateur (« Effacer les données de navigation » ou « Données de sites »). Le site reste utilisable : vous
            devrez seulement vous reconnecter et choisir à nouveau vos préférences.
          </p>
        ),
      },
    ],
  },
]

/* =====================================================================
   ENGLISH
   ===================================================================== */
const EN: LegalDoc[] = [
  {
    slug: 'mentions-legales',
    title: 'Legal notice',
    short: 'Legal notice',
    intro: <>Information about the publisher and hosting of the Kmertude website, published in accordance with Law No. 2010/021 of 21 December 2010 governing electronic commerce in Cameroon.</>,
    sections: [
      {
        id: 'editeur',
        h: 'Website publisher',
        body: (
          <dl className="lg-dl">
            <div><dt>Company name</dt><dd>{todoEn('name and legal form')}</dd></div>
            <div><dt>Registered office</dt><dd>{todoEn('full address and city')}</dd></div>
            <div><dt>RCCM</dt><dd>{todoEn('trade register number')}</dd></div>
            <div><dt>NIU</dt><dd>{todoEn('unique identification number')}</dd></div>
            <div><dt>Publication director</dt><dd>{todoEn('name and position')}</dd></div>
          </dl>
        ),
      },
      {
        id: 'contact',
        h: 'Contact us',
        body: (
          <dl className="lg-dl">
            <div><dt>Phone</dt><dd>{TEL}, Monday to Saturday, 8am to 7pm</dd></div>
            <div><dt>Email</dt><dd>{todoEn('contact address')}</dd></div>
            <div><dt>Clients and teachers</dt><dd>the messaging in your account, “Write to my advisor”</dd></div>
          </dl>
        ),
      },
      {
        id: 'hebergement',
        h: 'Hosting',
        body: (
          <dl className="lg-dl">
            <div><dt>Website</dt><dd>GitHub Pages — GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States</dd></div>
            <div><dt>Platform and data</dt><dd>{todoEn('name and address of the application server host')}</dd></div>
          </dl>
        ),
      },
      {
        id: 'activite',
        h: 'Activity',
        body: (
          <p>
            Kmertude is a supervised tutoring platform. It connects families and learners with teachers whose files have been
            checked, organises lessons at home, online or in small groups, provides educational follow-up and handles family
            invoicing and teacher pay.
          </p>
        ),
      },
      {
        id: 'propriete',
        h: 'Intellectual property',
        body: (
          <p>
            All content on the site (texts, logo, illustrations, photographs, layout, code) belongs to the publisher or is used
            with its authors’ permission. Any full or partial reproduction, display or reuse without prior written consent is
            prohibited. Map backgrounds come from OpenStreetMap (© OpenStreetMap contributors, ODbL licence).
          </p>
        ),
      },
      {
        id: 'responsabilite',
        h: 'Liability',
        body: (
          <p>
            The publisher strives to provide accurate, up-to-date information but cannot guarantee that it is error-free or that
            the site is permanently available. Links to third-party sites are provided for information only: the publisher is
            not responsible for their content.
          </p>
        ),
      },
      {
        id: 'signalement',
        h: 'Report content',
        body: (
          <p>
            To report unlawful content or inappropriate behaviour (message, report, profile), contact us on {TEL}. We handle
            every report as quickly as possible.
          </p>
        ),
      },
      {
        id: 'droit',
        h: 'Applicable law',
        body: <p>The site and this notice are governed by Cameroonian law.</p>,
      },
    ],
  },
  {
    slug: 'conditions-generales',
    title: 'Terms of service',
    short: 'Terms and conditions',
    intro: <>These terms govern the use of the Kmertude platform by families, adult learners and teachers. Creating an account or sending a request means you accept these terms.</>,
    sections: [
      {
        id: 'service',
        h: '1. The service',
        body: (
          <p>
            Kmertude offers private lessons at home, online or in small groups, from primary school to higher education and for
            adults. The platform qualifies each request, selects a certified teacher, follows up the sessions and handles
            invoicing. Lessons are organised exclusively through the platform.
          </p>
        ),
      },
      {
        id: 'comptes',
        h: '2. Accounts',
        body: (
          <ul>
            <li>Each user is responsible for keeping their login details confidential and for actions taken from their account.</li>
            <li>The information provided (identity, phone, lesson address) must be accurate and kept up to date.</li>
            <li>A parent may create records for their minor children; they remain responsible for the information entered for them.</li>
          </ul>
        ),
      },
      {
        id: 'demandes',
        h: '3. Requests and rates',
        body: (
          <ul>
            <li>The family describes its needs (student, subject, place, availability). An advisor calls back to clarify them.</li>
            <li>The hourly rate is set by Kmertude and communicated before any assignment. Amounts are in CFA francs (FCFA).</li>
            <li>The family can cancel a request as long as no teacher has been assigned to it.</li>
          </ul>
        ),
      },
      {
        id: 'affectation',
        h: '4. Teacher assignment',
        body: (
          <ul>
            <li>Kmertude offers the assignment to one or more certified teachers. The proposal is anonymised and valid for 48 hours.</li>
            <li>The family’s last name, phone number and landmark are only shared with the teacher once Kmertude confirms the assignment.</li>
            <li>If it doesn’t work out, the family can ask its advisor for another teacher.</li>
          </ul>
        ),
      },
      {
        id: 'seances',
        h: '5. Sessions and reports',
        body: (
          <ul>
            <li>The teacher schedules sessions with the family. After each session, they declare its actual duration and write a report (concepts covered, feedback, advice).</li>
            <li>The family has <b>72 hours</b> to confirm the session or dispute it, giving a reason. Without a reply within this time, the session is deemed confirmed.</li>
            <li>A disputed session is reviewed by the Kmertude team, which may validate it in full, partially or cancel it. Its decision is explained and visible to the family and the teacher.</li>
          </ul>
        ),
      },
      {
        id: 'facturation',
        h: '6. Invoicing and payment',
        body: (
          <ul>
            <li>Confirmed sessions are invoiced every month, on a single invoice for the family.</li>
            <li>Payment is made by MTN Mobile Money or Orange Money, from the client area or through an advisor.</li>
            <li>An invoice unpaid more than <b>10 days</b> after its due date, or an outstanding balance above the family’s limit, suspends the creation of new requests until it is settled. Ongoing lessons are not interrupted.</li>
            <li>A payment above the amount due is kept as credit and deducted from the following invoices.</li>
          </ul>
        ),
      },
      {
        id: 'enseignants',
        h: '7. Teachers',
        body: (
          <ul>
            <li>A teacher only receives assignments once their file is certified: ID document, diplomas or proof of studies, teaching areas and Mobile Money number.</li>
            <li>They remain free to accept or decline each proposal.</li>
            <li>Their pay is unlocked once the family has paid the corresponding invoice, then paid by payslip to the declared Mobile Money account, which must be in their name.</li>
            <li>They undertake not to ask families for direct payment or to organise lessons outside the platform with families it introduced to them.</li>
          </ul>
        ),
      },
      {
        id: 'engagements',
        h: '8. Everyone’s commitments',
        body: (
          <ul>
            <li>Use the messaging courteously, only to organise and follow up the lessons.</li>
            <li>For a minor student, a responsible adult can be reached during home sessions.</li>
            <li>Give notice as early as possible if something comes up, through the assignment’s messaging.</li>
          </ul>
        ),
      },
      {
        id: 'responsabilite',
        h: '9. Liability',
        body: (
          <p>
            Kmertude checks teachers’ files and supervises how assignments go. It does not guarantee academic results, which
            also depend on the student’s commitment. Kmertude is not responsible for service interruptions due to external
            causes (network, payment operators, force majeure).
          </p>
        ),
      },
      {
        id: 'resiliation',
        h: '10. Closing and suspending an account',
        body: (
          <p>
            Users can close their account at any time, subject to settling any amounts due; they just need to ask their
            advisor. Kmertude may suspend an account in the event of a breach of these terms, after informing the user.
          </p>
        ),
      },
      {
        id: 'modifications',
        h: '11. Changes to these terms',
        body: (
          <p>
            These terms may change. The date of the last update is shown at the top of this page; users are informed in their
            account of any significant change.
          </p>
        ),
      },
      {
        id: 'litiges',
        h: '12. Applicable law and disputes',
        body: (
          <p>
            These terms are governed by Cameroonian law. In the event of a dispute, the parties first seek an amicable solution
            with the Kmertude team; failing that, the competent courts of {todoEn('city of the registered office')} will have jurisdiction.
          </p>
        ),
      },
    ],
  },
  {
    slug: 'donnees-personnelles',
    title: 'Personal data',
    short: 'Personal data',
    intro: <>Kmertude processes your data in accordance with Law No. 2010/012 of 21 December 2010 on cybersecurity and cybercrime in Cameroon. This page explains which data we use, why, and how to exercise your rights.</>,
    sections: [
      {
        id: 'responsable',
        h: 'Data controller',
        body: <p>The website publisher, {todoEn('company name')}, whose details appear in the <Link to="/mentions-legales">legal notice</Link>.</p>,
      },
      {
        id: 'donnees',
        h: 'Data collected',
        body: (
          <ul>
            <li><b>Account</b>: last name, first name, username, email, phone, password (stored encrypted), photo or avatar if you choose one.</li>
            <li><b>Students</b>: first name, last name, class, school, goals and specific needs given by the parent or learner.</li>
            <li><b>Lessons</b>: lesson address (city, neighbourhood, landmark), availability, requests, sessions, reports and feedback, messages exchanged.</li>
            <li><b>Teachers</b>: supporting documents (identity, diplomas), teaching areas, Mobile Money number and holder’s name.</li>
            <li><b>Payments</b>: invoices, amounts, payer number and Mobile Money transaction references.</li>
            <li><b>Audience measurement</b>: pages viewed, device type and referring site, linked to a random identifier — no cookie and no IP address kept.</li>
          </ul>
        ),
      },
      {
        id: 'finalites',
        h: 'Why we use it',
        body: (
          <ul>
            <li>Call you back, qualify your request and set the rate.</li>
            <li>Choose a suitable teacher and organise the lessons.</li>
            <li>Provide educational follow-up (reports, progress, reviews).</li>
            <li>Invoice, collect payments and pay the teachers.</li>
            <li>Check teachers’ identity and diplomas.</li>
            <li>Improve the site with anonymous visit statistics.</li>
            <li>Meet our legal and accounting obligations.</li>
          </ul>
        ),
      },
      {
        id: 'bases',
        h: 'Legal basis',
        body: (
          <p>
            Performing the service you request (lessons, follow-up, invoicing), our legal obligations (accounting), your
            consent (call back by an advisor, newsletter, anonymous audience measurement accepted in the banner).
          </p>
        ),
      },
      {
        id: 'destinataires',
        h: 'Who has access',
        body: (
          <ul>
            <li>The Kmertude team, to organise and follow up the lessons.</li>
            <li>The assigned teacher, strictly as needed: student’s first name, level, neighbourhood, then name and phone once the assignment is confirmed. Proposals sent to teachers are anonymised.</li>
            <li>MTN Mobile Money and Orange Money, only for the information needed for payment.</li>
            <li>Our technical hosts (see the <Link to="/mentions-legales">legal notice</Link>).</li>
            <li>OpenStreetMap, for the map in the teacher area: the neighbourhood and city name is sent to its geolocation service, without the family’s name or contact details.</li>
          </ul>
        ),
      },
      {
        id: 'transferts',
        h: 'Transfers outside Cameroon',
        body: (
          <p>
            The site is served by GitHub Pages (United States) and the map uses OpenStreetMap services (United Kingdom and
            European Union). These services only receive the technical information needed to display the pages and the map.
            Your data is never sold.
          </p>
        ),
      },
      {
        id: 'conservation',
        h: 'Retention period',
        body: (
          <ul>
            <li>Account and lesson data: while the account is active, then archived for the legal retention period of accounting records.</li>
            <li>Unsuccessful call-back requests: deleted after 12 months.</li>
            <li>Supporting documents of a teacher whose file is rejected: deleted after 12 months.</li>
          </ul>
        ),
      },
      {
        id: 'mineurs',
        h: 'Minors’ data',
        body: (
          <p>
            Records for minor students are created and managed by their parent or legal guardian, who holds the account. Only
            information useful for the lessons is requested.
          </p>
        ),
      },
      {
        id: 'securite',
        h: 'Security',
        body: (
          <p>
            Exchanges with the platform are encrypted (HTTPS) and passwords are never stored in plain text. Teachers’ documents
            can only be viewed by their author and the validation team. Access to data is limited to the people who need it.
          </p>
        ),
      },
      {
        id: 'droits',
        h: 'Your rights',
        body: (
          <p>
            You can access your data, correct it, ask for it to be deleted or object to its use. Most of your information can
            be changed directly from your <Link to="/profil">profile</Link>. For any other request, write to {todoEn('dedicated email address')} or
            call {TEL}: we reply within 30 days.
          </p>
        ),
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Cookies and local storage',
    short: 'Cookies',
    intro: <>Kmertude uses <b>no cookies</b>, neither advertising nor tracking. The site only stores a few items in your browser’s local storage, to work and remember your preferences.</>,
    sections: [
      {
        id: 'stockage',
        h: 'What we store on your device',
        body: (
          <div className="lg-table-wrap">
            <table className="lg-table">
              <thead><tr><th>Item</th><th>What it’s for</th><th>Duration</th></tr></thead>
              <tbody>
                <tr><td>Session</td><td>Keep you logged in to your account</td><td>Until you log out</td></tr>
                <tr><td>Theme and language</td><td>Remember light or dark mode and the language chosen</td><td>Until deleted</td></tr>
                <tr><td>Recent searches</td><td>Pre-fill your next requests from the home page</td><td>Until deleted</td></tr>
                <tr><td>Newsletter</td><td>Remember your subscription</td><td>Until deleted</td></tr>
                <tr><td>Tutorial</td><td>Avoid showing you the guided tour again</td><td>Until deleted</td></tr>
                <tr><td>Photos and avatars</td><td>Show profile pictures faster</td><td>Until deleted</td></tr>
                <tr><td>Map (teachers)</td><td>Avoid locating the same neighbourhoods again</td><td>Until deleted</td></tr>
                <tr><td>Audience measurement</td><td>Count visits with a random identifier, with no personal data</td><td>Until deleted (visit: until the tab is closed)</td></tr>
                <tr><td>Your choice (banner)</td><td>Remember whether you accepted or refused audience measurement</td><td>Until deleted</td></tr>
              </tbody>
            </table>
          </div>
        ),
      },
      {
        id: 'audience',
        h: 'Audience measurement',
        body: (
          <>
            <p>
              With your consent, given in the banner shown on your first visit, we count page views to know which pages are
              useful. The identifier used is random: it can’t identify you and isn’t shared with any third party. Without consent,
              or if your browser sends the “Do Not Track” signal, no visit is counted. Refusing doesn’t stop you using the site.
            </p>
            <ChoixCookies lang="en" />
          </>
        ),
      },
      {
        id: 'supprimer',
        h: 'How to delete them',
        body: (
          <p>
            Logging out clears your session. You can delete all this information at any time from your browser settings
            (“Clear browsing data” or “Site data”). The site stays usable: you’ll just need to log in again and choose your
            preferences again.
          </p>
        ),
      },
    ],
  },
]

export const LEGAL_DOCS: Record<Lang, LegalDoc[]> = { fr: FR, en: EN }
export const LEGAL_SLUGS = FR.map((d) => d.slug)
