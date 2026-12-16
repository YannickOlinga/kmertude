import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession, type UserType } from '../lib/session'

/** Page publique qui a son équivalent dans l'espace connecté : un utilisateur connecté y est
 *  envoyé directement (ex. « Demander un cours » → /client/demande), les autres voient la page publique. */
export default function EspaceSiConnecte({ cible, children }: {
  cible: Partial<Record<UserType, string | ((params: URLSearchParams) => string)>>
  children: ReactNode
}) {
  const session = useSession()
  const { search } = useLocation()
  const to = session ? cible[session.user.user_type] : undefined
  if (!to) return <>{children}</>
  return <Navigate to={typeof to === 'function' ? to(new URLSearchParams(search)) : to} replace />
}
