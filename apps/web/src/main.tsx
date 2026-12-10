import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/globals.css';
import { registerServiceWorker } from './lib/swRegistration';
import { OnlineStatusProvider } from './hooks/OnlineStatusProvider';
import { NetworkStatusProvider } from './components/ui/NetworkStatusIndicator';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerServiceWorker().catch(console.error);
  } else {
    navigator.serviceWorker.getRegistrations()
      .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
      .catch(error => console.error('Failed to unregister development service workers:', error));
  }
}

function AppWithProviders() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <OnlineStatusProvider>
          <NetworkStatusProvider>
            <App />
          </NetworkStatusProvider>
        </OnlineStatusProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppWithProviders />
  </React.StrictMode>
);