import { FormEvent, useState } from 'react';
import { api } from '../../lib/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export type PinProtectedAction = 'PRICE_OVERRIDE' | 'COMMISSION_RATE_CHANGE' | 'DELETE_COMPLETED_RECORD';

interface PinApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: PinProtectedAction;
  entityId: string;
  payload: unknown;
  onApproved: (approval: { approvalId: string; approvedById: string }) => void;
}

export function PinApprovalModal({ isOpen, onClose, action, entityId, payload, onApproved }: PinApprovalModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/auth/pin-approval', { pin, action, entityId, payload });
      onApproved(response.data);
      setPin('');
      onClose();
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || 'PIN approval failed. Check the PIN and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Owner/Manager approval" size="sm">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-neutral-600">Enter an Owner/Manager PIN to approve this action. Approval is limited to this operation.</p>
        <Input label="Admin PIN" type="password" inputMode="numeric" autoComplete="one-time-code" value={pin} onChange={(event) => setPin(event.target.value)} required minLength={4} maxLength={8} error={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Approve</Button>
        </div>
      </form>
    </Modal>
  );
}
