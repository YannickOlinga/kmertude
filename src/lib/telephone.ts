// Téléphone international : indicatif du pays (Cameroun par défaut) + numéro local.
// Cameroun : format canonique +2376XXXXXXXX (9 chiffres commençant par 6), comme le reste du site.
// Autres pays : +<indicatif><numéro sans le 0 initial>, 6 à 12 chiffres.

export type Pays = { code: string; nom: string; indicatif: string; drapeau: string }

export const PAYS_DEFAUT = 'CM'

export const PAYS: Pays[] = [
  { code: 'CM', nom: 'Cameroun', indicatif: '237', drapeau: '🇨🇲' },
  { code: 'GA', nom: 'Gabon', indicatif: '241', drapeau: '🇬🇦' },
  { code: 'CG', nom: 'Congo', indicatif: '242', drapeau: '🇨🇬' },
  { code: 'CD', nom: 'RD Congo', indicatif: '243', drapeau: '🇨🇩' },
  { code: 'TD', nom: 'Tchad', indicatif: '235', drapeau: '🇹🇩' },
  { code: 'CF', nom: 'Centrafrique', indicatif: '236', drapeau: '🇨🇫' },
  { code: 'GQ', nom: 'Guinée équatoriale', indicatif: '240', drapeau: '🇬🇶' },
  { code: 'NG', nom: 'Nigeria', indicatif: '234', drapeau: '🇳🇬' },
  { code: 'CI', nom: 'Côte d’Ivoire', indicatif: '225', drapeau: '🇨🇮' },
  { code: 'SN', nom: 'Sénégal', indicatif: '221', drapeau: '🇸🇳' },
  { code: 'FR', nom: 'France', indicatif: '33', drapeau: '🇫🇷' },
  { code: 'BE', nom: 'Belgique', indicatif: '32', drapeau: '🇧🇪' },
  { code: 'CH', nom: 'Suisse', indicatif: '41', drapeau: '🇨🇭' },
  { code: 'DE', nom: 'Allemagne', indicatif: '49', drapeau: '🇩🇪' },
  { code: 'GB', nom: 'Royaume-Uni', indicatif: '44', drapeau: '🇬🇧' },
  { code: 'CA', nom: 'Canada', indicatif: '1', drapeau: '🇨🇦' },
  { code: 'US', nom: 'États-Unis', indicatif: '1', drapeau: '🇺🇸' },
]

export const paysParCode = (code: string) => PAYS.find((p) => p.code === code) ?? PAYS[0]

// Chiffres du numéro local, sans l'indicatif s'il a été retapé ni le 0 initial (hors Cameroun)
export function chiffresLocaux(code: string, saisie: string) {
  const { indicatif } = paysParCode(code)
  let d = saisie.replace(/[^\d+]/g, '')
  if (d.startsWith(`+${indicatif}`)) d = d.slice(indicatif.length + 1)
  else if (d.startsWith(`00${indicatif}`)) d = d.slice(indicatif.length + 2)
  else if (code === 'CM' && d.startsWith('237') && d.length === 12) d = d.slice(3)
  d = d.replace(/\D/g, '')
  return code === 'CM' ? d : d.replace(/^0+/, '')
}

// Numéro complet envoyé au serveur ('' si rien n'est saisi)
export function composerTelephone(code: string, saisie: string) {
  const d = chiffresLocaux(code, saisie)
  return d ? `+${paysParCode(code).indicatif}${d}` : ''
}

export function telephoneValide(code: string, saisie: string) {
  const d = chiffresLocaux(code, saisie)
  return code === 'CM' ? /^6\d{8}$/.test(d) : /^\d{6,12}$/.test(d)
}

export const messageTelephone = (code: string) => code === 'CM'
  ? 'Numéro camerounais à 9 chiffres commençant par 6 (ex. 6 70 00 00 00).'
  : 'Numéro invalide pour ce pays (6 à 12 chiffres, sans l’indicatif).'

export const exempleTelephone = (code: string) => (code === 'CM' ? '6 70 00 00 00' : 'Numéro sans l’indicatif')

export type Tel = { pays: string; local: string }
export const TEL_VIDE: Tel = { pays: PAYS_DEFAUT, local: '' }

// Numéro enregistré (+33622249449) → pays + numéro local, pour pré-remplir un formulaire
export function decomposerTelephone(complet: string | null | undefined): Tel {
  const v = (complet ?? '').replace(/[^\d+]/g, '')
  if (!v) return { ...TEL_VIDE }
  if (v.startsWith('+')) {
    const p = [...PAYS].sort((a, b) => b.indicatif.length - a.indicatif.length).find((x) => v.startsWith(`+${x.indicatif}`))
    if (p) return { pays: p.code, local: v.slice(p.indicatif.length + 1) }
  }
  return { pays: PAYS_DEFAUT, local: chiffresLocaux(PAYS_DEFAUT, v) }
}

// Mobile Money : numéro camerounais uniquement (MTN MoMo, Orange Money)
export const MSG_MOMO = 'Numéro Mobile Money camerounais : 9 chiffres commençant par 6 (ex. 6 70 00 00 00).'
// Pré-remplissage d'un champ Mobile Money à partir d'un numéro enregistré (vide s'il n'est pas camerounais)
export function localCamerounais(complet: string | null | undefined) {
  const t = decomposerTelephone(complet)
  return t.pays === 'CM' ? t.local : ''
}
