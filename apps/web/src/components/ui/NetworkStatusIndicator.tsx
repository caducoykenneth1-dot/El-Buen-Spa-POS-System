import { Wifi, WifiOff, Loader2, AlertCircle } from 'lucide-react';
import { useOnlineStatusContext } from '../../hooks/OnlineStatusProvider';
import { createContext, useContext, ReactNode, useState } from 'react';

// Context for the network status indicator to be used anywhere in the app
interface NetworkStatusContextType {
  isOnline: boolean;
  wasOffline: boolean;
  lastCheck: Date | null;
}

const NetworkStatusContext = createContext<NetworkStatusContextType | null>(null);

export function NetworkStatusProvider({ children }: { children: ReactNode }) {
  const status = useOnlineStatusContext();
  return (
    <NetworkStatusContext.Provider value={status}>
      {children}
    </NetworkStatusContext.Provider>
  );
}

export function useNetworkStatus(): NetworkStatusContextType {
  const context = useContext(NetworkStatusContext);
  if (!context) {
    // Fallback to direct hook if not in provider
    const status = useOnlineStatusContext();
    return status;
  }
  return context;
}

export function NetworkStatusIndicator() {
  const { isOnline, wasOffline, lastCheck } = useNetworkStatus();
  const [showDetails, setShowDetails] = useState(false);

  if (!wasOffline && isOnline) {
    // Only show indicator when there was an offline event or currently offline
    return null;
  }

  return (
    <div className="relative">
      <button
        onClick={() => setShowDetails(!showDetails)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
          isOnline
            ? 'bg-green-100 text-green-800'
            : 'bg-red-100 text-red-800 animate-pulse'
        }`}
        aria-label={isOnline ? 'Online' : 'Offline'}
      >
        {isOnline ? (
          <Wifi className="h-4 w-4" />
        ) : (
          <WifiOff className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">
          {isOnline ? 'Online' : 'Offline'}
        </span>
        {wasOffline && isOnline && (
          <span className="flex items-center gap-1 text-green-600">
            <Loader2 className="h-3 w-3 animate-spin" />
            Syncing...
          </span>
        )}
      </button>

      {showDetails && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-neutral-200 rounded-lg shadow-lg p-3 z-50">
          <div className="flex items-center gap-2 mb-2">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-green-600" />
            ) : (
              <WifiOff className="h-5 w-5 text-red-600" />
            )}
            <span className="font-medium">
              {isOnline ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          <div className="text-xs text-neutral-600 space-y-1">
            <p>Last checked: {lastCheck ? lastCheck.toLocaleTimeString() : 'Never'}</p>
            {wasOffline && isOnline && (
              <p className="text-green-600">Sync in progress...</p>
            )}
            {!isOnline && (
              <p className="text-red-600 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Changes saved locally. Will sync when online.
              </p>
            )}
          </div>

          <button
            onClick={() => setShowDetails(false)}
            className="mt-2 w-full text-xs text-primary-600 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

// Small inline indicator for header
export function InlineNetworkStatus() {
  const { isOnline, wasOffline } = useNetworkStatus();

  if (!wasOffline && isOnline) return null;

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={`relative flex h-2 w-2 rounded-full ${
          isOnline ? 'bg-green-500' : 'bg-red-500 animate-pulse'
        }`}
        aria-label={isOnline ? 'Online' : 'Offline'}
      />
      <span className="text-xs font-medium text-neutral-600 hidden sm:inline">
        {isOnline ? 'Online' : 'Offline'}
      </span>
    </div>
  );
}