import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export type PwaStatusTone = 'ready' | 'update' | 'offline' | 'active'

export interface PwaStatus {
  label: string
  tone: PwaStatusTone
  needRefresh: boolean
  isOnline: boolean
  applyUpdate: () => void
}

export function usePwaStatus(): PwaStatus {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false
    }
    return window.matchMedia('(display-mode: standalone)').matches
  })

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      setIsStandalone(event.matches)
    }

    mediaQuery?.addEventListener('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      mediaQuery?.removeEventListener('change', handleDisplayModeChange)
    }
  }, [])

  const applyUpdate = () => {
    void updateServiceWorker(true)
  }

  if (!isOnline) {
    return {
      label: 'Sin conexión',
      tone: 'offline',
      needRefresh,
      isOnline,
      applyUpdate,
    }
  }

  if (needRefresh) {
    return {
      label: 'Actualizar PWA',
      tone: 'update',
      needRefresh,
      isOnline,
      applyUpdate,
    }
  }

  if (isStandalone) {
    return {
      label: 'PWA Instalada',
      tone: 'ready',
      needRefresh,
      isOnline,
      applyUpdate,
    }
  }

  if (offlineReady) {
    return {
      label: 'PWA Offline Lista',
      tone: 'ready',
      needRefresh,
      isOnline,
      applyUpdate,
    }
  }

  return {
    label: 'PWA Lista',
    tone: 'active',
    needRefresh,
    isOnline,
    applyUpdate,
  }
}
