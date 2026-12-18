import type { ReactNode } from 'react'

// Mise en forme légère des articles du blog, sans HTML (aucun risque d'injection) :
// « ## Titre », « ### Sous-titre », « - élément », « 1. élément », « > citation »,
// « **gras** », « *italique* » et liens « [texte](https://…) ». Une ligne vide sépare les paragraphes.

function enLigne(texte: string, cle: string): ReactNode[] {
  const out: ReactNode[] = []
  const motif = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g
  let dernier = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = motif.exec(texte))) {
    if (m.index > dernier) out.push(texte.slice(dernier, m.index))
    const k = `${cle}-${i++}`
    if (m[1]) out.push(<strong key={k}>{m[1]}</strong>)
    else if (m[2]) out.push(<em key={k}>{m[2]}</em>)
    else {
      const externe = /^https?:/.test(m[4])
      out.push(<a key={k} href={externe ? m[4] : `${import.meta.env.BASE_URL}${m[4].replace(/^\/+/, '')}`}
        {...(externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{m[3]}</a>)
    }
    dernier = motif.lastIndex
  }
  if (dernier < texte.length) out.push(texte.slice(dernier))
  return out
}

export default function TexteArticle({ texte }: { texte: string }) {
  const blocs: ReactNode[] = []
  const lignes = texte.replace(/\r\n?/g, '\n').split('\n')
  let para: string[] = []
  let liste: { ordonnee: boolean; items: string[] } | null = null
  let n = 0
  const fermer = () => {
    if (para.length) { blocs.push(<p key={`b${n++}`}>{enLigne(para.join(' '), `p${n}`)}</p>); para = [] }
    if (liste) {
      const items = liste.items.map((t, i) => <li key={i}>{enLigne(t, `l${n}-${i}`)}</li>)
      blocs.push(liste.ordonnee ? <ol key={`b${n++}`}>{items}</ol> : <ul key={`b${n++}`}>{items}</ul>)
      liste = null
    }
  }
  for (const brute of lignes) {
    const l = brute.trim()
    let m: RegExpMatchArray | null
    if (!l) { fermer(); continue }
    if ((m = l.match(/^(#{2,3})\s+(.+)$/))) {
      fermer()
      blocs.push(m[1].length === 2 ? <h2 key={`b${n++}`}>{enLigne(m[2], `h${n}`)}</h2> : <h3 key={`b${n++}`}>{enLigne(m[2], `h${n}`)}</h3>)
    } else if ((m = l.match(/^[-*]\s+(.+)$/)) || (m = l.match(/^\d+[.)]\s+(.+)$/))) {
      const ordonnee = /^\d/.test(l)
      if (para.length || (liste && liste.ordonnee !== ordonnee)) fermer()
      liste ??= { ordonnee, items: [] }
      liste.items.push(m[1])
    } else if ((m = l.match(/^>\s?(.*)$/))) {
      fermer()
      blocs.push(<blockquote key={`b${n++}`}>{enLigne(m[1], `q${n}`)}</blockquote>)
    } else {
      if (liste) fermer()
      para.push(l)
    }
  }
  fermer()
  return <>{blocs}</>
}
