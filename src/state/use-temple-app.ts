import { useContext } from 'react'
import { TempleAppContext } from './temple-context'

export function useTempleApp() {
  const value = useContext(TempleAppContext)
  if (!value) throw new Error('useTempleApp must be used inside an app state provider.')
  return value
}
