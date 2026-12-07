// Service Worker Registration using vite-plugin-pwa's virtual module
// Using dynamic import to avoid TypeScript issues with virtual modules

export async function registerServiceWorker() {
  try {
    const { registerSW } = await import('virtual:pwa-register/react');

    const updateSW = registerSW({
      onNeedRefresh() {
        if (confirm('New content available. Reload to update?')) {
          updateSW(true);
        }
      },
      onOfflineReady() {
        console.log('App ready to work offline');
      },
      onRegistered(r: ServiceWorkerRegistration | undefined) {
        console.log('Service worker registered:', r?.scope);
      },
      onRegisterError(error: unknown) {
        console.error('Service worker registration failed:', error);
      },
    });

    return updateSW;
  } catch (error) {
    console.warn('PWA registration not available:', error);
    return () => Promise.resolve();
  }
}