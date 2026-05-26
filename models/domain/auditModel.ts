export type AuditAction = 'create' | 'update' | 'delete' | 'upload_document';
export type AuditEntityType = 'asset' | 'unit' | 'lease' | 'transaction' | 'company' | 'ownership' | 'document';

export interface AuditActor {
  userId: string;
  partnerId?: string;
  displayName?: string;
}

export interface AuditEntry {
  id: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  actor: AuditActor;
  changedAt: string;
  before?: unknown;
  after?: unknown;
  summary?: string;
}

export function createAuditEntry(input: Omit<AuditEntry, 'id' | 'changedAt'>): AuditEntry {
  return {
    ...input,
    id: crypto.randomUUID(),
    changedAt: new Date().toISOString(),
  };
}
