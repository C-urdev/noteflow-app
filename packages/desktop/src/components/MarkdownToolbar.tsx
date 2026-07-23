import type { RefObject } from 'react';
import {
  CheckSquare,
  Code,
  LinkSimple,
  TextB,
  TextHOne,
  TextItalic,
} from '@phosphor-icons/react';

interface MarkdownToolbarProps {
  value: string;
  textareaRef: RefObject<HTMLTextAreaElement>;
  onChange: (value: string) => void;
}

interface FormatAction {
  label: string;
  icon: typeof TextB;
  before: string;
  after: string;
  fallback: string;
}

const actions: FormatAction[] = [
  { label: 'Bold', icon: TextB, before: '**', after: '**', fallback: 'bold text' },
  { label: 'Italic', icon: TextItalic, before: '_', after: '_', fallback: 'italic text' },
  { label: 'Heading', icon: TextHOne, before: '## ', after: '', fallback: 'Heading' },
  { label: 'Checklist', icon: CheckSquare, before: '- [ ] ', after: '', fallback: 'Task' },
  { label: 'Link', icon: LinkSimple, before: '[[', after: ']]', fallback: 'Note title' },
  { label: 'Code', icon: Code, before: '`', after: '`', fallback: 'code' },
];

export function MarkdownToolbar({ value, textareaRef, onChange }: MarkdownToolbarProps) {
  const apply = (action: FormatAction) => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || action.fallback;
    const next = `${value.slice(0, start)}${action.before}${selected}${action.after}${value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      textarea?.focus();
      const cursor = start + action.before.length + selected.length + action.after.length;
      textarea?.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="markdown-toolbar" aria-label="Markdown formatting">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <button className="format-button" type="button" key={action.label} onClick={() => apply(action)} aria-label={action.label} title={action.label}>
            <Icon size={17} weight={action.label === 'Bold' ? 'bold' : 'regular'} />
          </button>
        );
      })}
      <span className="markdown-toolbar__hint">Markdown</span>
    </div>
  );
}
