import { FormEvent, useState } from 'react';
import { LogOut, Bell, Menu, ShieldCheck } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { InlineNetworkStatus } from '../ui/NetworkStatusIndicator';
import { api } from '../../lib/api';

interface HeaderProps {
  user: { fullName: string; email: string; roles: string[] } | null;
  onLogout: () => void;
  onOpenMenu: () => void;
}

export function Header({ user, onLogout, onOpenMenu }: HeaderProps) {
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSaved, setPinSaved] = useState(false);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const canManagePin = user?.roles.some((role) => ['owner', 'manager', 'admin'].includes(role.toLowerCase())) ?? false;

  const savePin = async (event: FormEvent) => {
    event.preventDefault();
    setPinError('');
    if (!/^\d{4,8}$/.test(pin)) {
      setPinError('PIN must contain 4 to 8 digits.');
      return;
    }
    if (pin !== confirmPin) {
      setPinError('PIN entries do not match.');
      return;
    }
    setIsSavingPin(true);
    try {
      await api.post('/auth/admin-pin', { pin });
      setPin('');
      setConfirmPin('');
      setPinSaved(true);
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message;
      setPinError(message || 'Unable to save the PIN. Please try again.');
    } finally {
      setIsSavingPin(false);
    }
  };

  const closePinSetup = () => {
    setShowPinSetup(false);
    setPin('');
    setConfirmPin('');
    setPinError('');
    setPinSaved(false);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 lg:hidden"
              aria-label="Open navigation"
              onClick={onOpenMenu}
            >
              <Menu className="h-6 w-6" />
            </button>
            <h2 className="truncate text-base font-semibold text-neutral-900 sm:text-lg">
              Spa POS
            </h2>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <InlineNetworkStatus />
            <button className="p-2 text-neutral-400 hover:text-neutral-600 rounded-lg hover:bg-neutral-100 transition-colors" aria-label="Notifications">
              <Bell className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 border-l border-neutral-200 pl-2 sm:gap-3 sm:pl-4">
              {canManagePin && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPinSetup(true)}
                  aria-label="Set Owner/Manager approval PIN"
                  title="Set Owner/Manager approval PIN"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span className="hidden sm:inline">Approval PIN</span>
                </Button>
              )}
              <div className="hidden md:block text-right">
                <p className="text-sm font-medium text-neutral-900">{user?.fullName}</p>
                <p className="text-xs text-neutral-500">{user?.email}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={onLogout} className="gap-1">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>
      <Modal isOpen={showPinSetup} onClose={closePinSetup} title="Owner/Manager approval PIN" size="sm">
        {pinSaved ? (
          <div className="space-y-4">
            <p className="text-sm text-green-700" role="status">Approval PIN saved. Protected changes will require this PIN.</p>
            <div className="flex justify-end">
              <Button type="button" onClick={closePinSetup}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={savePin} className="space-y-4">
            <p className="text-sm text-neutral-600">Set or replace the PIN used to approve commission changes and voiding completed orders.</p>
            <Input
              label="New PIN"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              required
              minLength={4}
              maxLength={8}
              error={pinError}
            />
            <Input
              label="Confirm PIN"
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={confirmPin}
              onChange={(event) => setConfirmPin(event.target.value)}
              required
              minLength={4}
              maxLength={8}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={closePinSetup}>Cancel</Button>
              <Button type="submit" loading={isSavingPin}>Save PIN</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}