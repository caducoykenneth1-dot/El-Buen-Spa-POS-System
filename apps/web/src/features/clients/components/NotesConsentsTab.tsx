import { useState } from 'react';
import { FileText, Shield, Plus, Eye, Lock, Calendar, User } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import type { ClientNote, ClientConsent, NoteType, NoteFormData, ConsentFormData } from '../types';
import { useAddClientNote, useAddClientConsent } from '../hooks/useClients';

const NOTE_TYPE_CONFIG: Record<NoteType, { label: string; icon: typeof FileText; color: string }> = {
  GENERAL: { label: 'General', icon: FileText, color: 'blue' },
  MEDICAL: { label: 'Medical', icon: Shield, color: 'red' },
  PREFERENCE: { label: 'Preference', icon: FileText, color: 'green' },
  ALLERGY: { label: 'Allergy', icon: Shield, color: 'yellow' },
};

const NOTE_TYPES: NoteType[] = ['GENERAL', 'MEDICAL', 'PREFERENCE', 'ALLERGY'];

interface NotesConsentsTabProps {
  clientId: string;
  notes: ClientNote[];
  consents: ClientConsent[];
  onNotesChange: () => void;
  onConsentsChange: () => void;
}

export function NotesConsentsTab({ clientId, notes, consents, onNotesChange, onConsentsChange }: NotesConsentsTabProps) {
  const [activeTab, setActiveTab] = useState<'notes' | 'consents'>('notes');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [editingNote, setEditingNote] = useState<ClientNote | null>(null);
  const [viewingNote, setViewingNote] = useState<ClientNote | null>(null);

  const addNoteMutation = useAddClientNote();
  const addConsentMutation = useAddClientConsent();

  const handleAddNote = async (data: NoteFormData) => {
    await addNoteMutation.mutateAsync({ clientId, data });
    onNotesChange();
    setShowNoteModal(false);
    setEditingNote(null);
  };

  const handleAddConsent = async (data: ConsentFormData) => {
    await addConsentMutation.mutateAsync({ clientId, data });
    onConsentsChange();
    setShowConsentModal(false);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDateOnly = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="flex border-b border-neutral-200">
        <Button
          variant={activeTab === 'notes' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('notes')}
          className="rounded-tl-lg rounded-tr-lg"
        >
          <FileText className="h-4 w-4 mr-1" />
          Notes ({notes.length})
        </Button>
        <Button
          variant={activeTab === 'consents' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('consents')}
          className="rounded-tl-lg rounded-tr-lg"
        >
          <Shield className="h-4 w-4 mr-1" />
          Consents ({consents.length})
        </Button>
      </div>

      {/* Notes Tab */}
      {activeTab === 'notes' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => { setEditingNote(null); setShowNoteModal(true); }} disabled={addNoteMutation.isPending}>
              <Plus className="h-4 w-4 mr-1" />
              Add Note
            </Button>
          </div>

          {notes.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
                <p className="text-neutral-500 mb-4">No notes yet</p>
                <Button onClick={() => { setEditingNote(null); setShowNoteModal(true); }} size="sm">
                  <Plus className="h-4 w-4 mr-1" />
                  Add First Note
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {notes.map((note) => {
                const typeConfig = NOTE_TYPE_CONFIG[note.type];
                const TypeIcon = typeConfig.icon;

                return (
                  <Card key={note.id} className={note.isPrivate ? 'border-yellow-200 bg-yellow-50' : ''}>
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 flex-wrap mb-2">
                            <Badge variant={typeConfig.color as any}>
                              <TypeIcon className="h-3 w-3 mr-1" />
                              {typeConfig.label}
                            </Badge>
                            {note.isPrivate && (
                              <Badge variant="warning" className="flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                Private
                              </Badge>
                            )}
                            <span className="text-sm text-neutral-500">{formatDate(note.createdAt)}</span>
                            {note.staff && (
                              <span className="text-sm text-neutral-500 flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {note.staff.fullName}
                              </span>
                            )}
                          </div>
                          <p className="text-neutral-900 whitespace-pre-wrap">{note.content}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingNote(note)}
                            className="h-8 w-8 p-0"
                            aria-label="View note"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Consents Tab */}
      {activeTab === 'consents' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => setShowConsentModal(true)} disabled={addConsentMutation.isPending}>
              <Plus className="h-4 w-4 mr-1" />
              Add Consent Record
            </Button>
          </div>

          {consents.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Shield className="h-12 w-12 mx-auto text-neutral-300 mb-3" />
                <p className="text-neutral-500 mb-4">No consent records yet</p>
                <Button onClick={() => setShowConsentModal(true)} size="sm">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Consent Record
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {consents.map((consent) => (
                <Card key={consent.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap mb-2">
                          <Badge variant="blue">
                            <Shield className="h-3 w-3 mr-1" />
                            {consent.type}
                          </Badge>
                          <Badge variant="neutral">v{consent.version}</Badge>
                          <span className="text-sm text-neutral-500 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Signed: {formatDateOnly(consent.signedAt)}
                          </span>
                        </div>
                        {consent.ipAddress && (
                          <p className="text-sm text-neutral-500 font-mono">IP: {consent.ipAddress}</p>
                        )}
                        {consent.userAgent && (
                          <p className="text-sm text-neutral-500 truncate max-w-xs mt-1">
                            UA: {consent.userAgent}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Note Modal */}
      <Modal
        isOpen={showNoteModal}
        onClose={() => { setShowNoteModal(false); setEditingNote(null); }}
        title={editingNote ? 'Edit Note' : 'Add Note'}
        size="md"
      >
        <NoteForm
          initialData={editingNote
            ? { content: editingNote.content, type: editingNote.type, isPrivate: editingNote.isPrivate }
            : undefined}
          onSubmit={handleAddNote}
          onClose={() => { setShowNoteModal(false); setEditingNote(null); }}
          isLoading={addNoteMutation.isPending}
        />
      </Modal>

      {/* View Note Modal */}
      <Modal
        isOpen={!!viewingNote}
        onClose={() => setViewingNote(null)}
        title="Note Details"
        size="md"
      >
        {viewingNote && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant={NOTE_TYPE_CONFIG[viewingNote.type].color as any}>
                {NOTE_TYPE_CONFIG[viewingNote.type].label}
              </Badge>
              {viewingNote.isPrivate && (
                <Badge variant="warning" className="flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  Private
                </Badge>
              )}
            </div>
            <div className="text-neutral-900 whitespace-pre-wrap">{viewingNote.content}</div>
            <div className="border-t border-neutral-200 pt-4 text-sm text-neutral-500 space-y-1">
              <p>Created: {formatDate(viewingNote.createdAt)}</p>
              {viewingNote.staff && <p>By: {viewingNote.staff.fullName}</p>}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Consent Modal */}
      <Modal
        isOpen={showConsentModal}
        onClose={() => setShowConsentModal(false)}
        title="Add Consent Record"
        size="md"
      >
        <ConsentForm
          onSubmit={handleAddConsent}
          onClose={() => setShowConsentModal(false)}
          isLoading={addConsentMutation.isPending}
        />
      </Modal>
    </div>
  );
}

// Note Form Component
function NoteForm({
  initialData,
  onSubmit,
  onClose,
  isLoading,
}: {
  initialData?: NoteFormData;
  onSubmit: (data: NoteFormData) => Promise<void>;
  onClose: () => void;
  isLoading: boolean;
}) {
  const [formData, setFormData] = useState<NoteFormData>({
    content: '',
    type: 'GENERAL',
    isPrivate: false,
    ...initialData,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.content.trim()) return;
    await onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">Note Type</label>
        <select
          value={formData.type}
          onChange={(e) => setFormData({ ...formData, type: e.target.value as NoteType })}
          className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          disabled={isLoading}
        >
          {NOTE_TYPES.map((type) => (
            <option key={type} value={type}>
              {NOTE_TYPE_CONFIG[type].label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">Content <span className="text-red-500">*</span></label>
        <textarea
          value={formData.content}
          onChange={(e) => setFormData({ ...formData, content: e.target.value })}
          rows={4}
          className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
          placeholder="Enter note content..."
          disabled={isLoading}
          required
        />
      </div>

      <div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={formData.isPrivate}
            onChange={(e) => setFormData({ ...formData, isPrivate: e.target.checked })}
            className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            disabled={isLoading}
          />
          <span className="text-sm text-neutral-700">
            Private note (visible only to staff)
          </span>
        </label>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
        <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" loading={isLoading}>
          {initialData ? 'Save Changes' : 'Add Note'}
        </Button>
      </div>
    </form>
  );
}

// Consent Form Component
function ConsentForm({
  onSubmit,
  onClose,
  isLoading,
}: {
  onSubmit: (data: ConsentFormData) => Promise<void>;
  onClose: () => void;
  isLoading: boolean;
}) {
  const [formData, setFormData] = useState<ConsentFormData>({
    type: '',
    version: '1.0',
    ipAddress: '',
    userAgent: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type.trim()) return;
    await onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">Consent Type <span className="text-red-500">*</span></label>
        <Input
          value={formData.type}
          onChange={(e) => setFormData({ ...formData, type: e.target.value })}
          placeholder="e.g., Marketing, Treatment, Data Processing"
          required
          disabled={isLoading}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">Version <span className="text-red-500">*</span></label>
        <Input
          value={formData.version}
          onChange={(e) => setFormData({ ...formData, version: e.target.value })}
          placeholder="1.0"
          required
          disabled={isLoading}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">IP Address (auto-captured)</label>
        <Input
          value={formData.ipAddress}
          onChange={(e) => setFormData({ ...formData, ipAddress: e.target.value })}
          placeholder="Auto-filled on submit"
          disabled={true}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">User Agent (auto-captured)</label>
        <Input
          value={formData.userAgent}
          onChange={(e) => setFormData({ ...formData, userAgent: e.target.value })}
          placeholder="Auto-filled on submit"
          disabled={true}
        />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-neutral-200">
        <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" loading={isLoading} disabled={!formData.type.trim() || isLoading}>
          Add Consent Record
        </Button>
      </div>
    </form>
  );
}
