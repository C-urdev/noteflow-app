export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface AttachmentRef {
  id: string;
  name: string;
  path: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface FlowPlacement {
  boardId: string;
  columnId: string;
  priority: Priority;
  dueDate: string | null;
  pinned: boolean;
  sortOrder: number;
}

export interface NoteRecord {
  id: string;
  title: string;
  body: string;
  path: string;
  tags: string[];
  attachments: AttachmentRef[];
  checklist: ChecklistItem[];
  flow: FlowPlacement | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface ColumnDefinition {
  id: string;
  name: string;
  color: string;
  archived: boolean;
}

export interface BoardDefinition {
  id: string;
  name: string;
  columns: ColumnDefinition[];
}

export interface VaultSnapshot {
  id: string;
  name: string;
  notes: NoteRecord[];
  boards: BoardDefinition[];
  activeBoardId: string;
  createdAt: string;
  updatedAt: string;
}

export interface MutationContext {
  id?: string;
  now?: string;
}

export interface CreateNoteInput {
  title: string;
  body?: string;
  path?: string;
  tags?: string[];
  attachments?: AttachmentRef[];
  checklist?: ChecklistItem[];
  flow?: Partial<FlowPlacement> | null;
}

export type NoteUpdate = Partial<
  Pick<NoteRecord, 'title' | 'body' | 'path' | 'tags' | 'attachments' | 'checklist' | 'flow'>
>;
