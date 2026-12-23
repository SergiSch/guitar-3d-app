import { useCallback, useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt: () => Promise<void>
}

export type PwaStatusTone = 'ready' | 'update' | 'offline' | 'active'

export interface PwaStatus {
  label: string
  tone: PwaStatusTone
  needRefresh: boolean
  isOnline: boolean
  canInstall: boolean
  installApp: () => Promise<void>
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
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsStandalone(true)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      setIsStandalone(event.matches)
    }

    mediaQuery?.addEventListener('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery?.removeEventListener('change', handleDisplayModeChange)
    }
  }, [])

  const applyUpdate = useCallback(() => {
    void updateServiceWorker(true)
  }, [updateServiceWorker])

  const installApp = useCallback(async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }, [deferredPrompt])

  const canInstall = !isStandalone && deferredPrompt !== null

  if (!isOnline) {
    return {
      label: 'Sin conexión',
      tone: 'offline',
      needRefresh,
      isOnline,
      canInstall,
      installApp,
      applyUpdate,
    }
  }

  if (needRefresh) {
    return {
      label: 'Actualizar PWA',
      tone: 'update',
      needRefresh,
      isOnline,
      canInstall,
      installApp,
      applyUpdate,
    }
  }

  if (isStandalone) {
    return {
      label: 'PWA Instalada',
      tone: 'ready',
      needRefresh,
      isOnline,
      canInstall: false,
      installApp,
      applyUpdate,
    }
  }

  if (offlineReady) {
    return {
      label: 'PWA Offline Lista',
      tone: 'ready',
      needRefresh,
      isOnline,
      canInstall,
      installApp,
      applyUpdate,
    }
  }

  return {
    label: 'PWA Lista',
    tone: 'active',
    needRefresh,
    isOnline,
    canInstall,
    installApp,
    applyUpdate,
  }
}
