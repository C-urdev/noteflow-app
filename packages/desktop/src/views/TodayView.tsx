import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  PushPin,
  WarningCircle,
} from '@phosphor-icons/react';
import type { NoteRecord, VaultSnapshot } from '@noteflow/vault-core';
import { getTodaySections } from '../logic/today.js';

interface TodayViewProps {
  vault: VaultSnapshot;
  onOpenNote: (id: string) => void;
}

function NoteRow({ note, onOpen }: { note: NoteRecord; onOpen: (id: string) => void }) {
  return (
    <button className="today-row" type="button" onClick={() => onOpen(note.id)}>
      <span className="today-row__main">
        <strong>{note.title}</strong>
        <small>{note.path}</small>
      </span>
      {note.flow?.dueDate && <span className="today-row__date">{note.flow.dueDate}</span>}
      <ArrowRight size={17} />
    </button>
  );
}

export function TodayView({ vault, onOpenNote }: TodayViewProps) {
  const sections = getTodaySections(vault);
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <div className="view today-view">
      <div className="view-header today-header">
        <div>
          <div className="view-header__eyeline">{date}</div>
          <h1>Today</h1>
          <p>Your active work and the notes closest to now.</p>
        </div>
        <div className="today-summary">
          <strong>{sections.overdue.length + sections.dueToday.length}</strong>
          <span>open today</span>
        </div>
      </div>

      {sections.activeTask ? (
        <button className="focus-band" type="button" onClick={() => onOpenNote(sections.activeTask!.id)}>
          <span className="focus-band__icon"><PushPin size={19} weight="fill" /></span>
          <span className="focus-band__content">
            <small>Active task</small>
            <strong>{sections.activeTask.title}</strong>
            <span>{sections.activeTask.body}</span>
          </span>
          <ArrowRight size={20} />
        </button>
      ) : (
        <div className="focus-band focus-band--empty">
          <span className="focus-band__icon"><CheckCircle size={19} /></span>
          <span className="focus-band__content"><small>Active task</small><strong>Nothing pinned</strong><span>Pin a Flow note when you are ready to focus.</span></span>
        </div>
      )}

      <div className="today-grid">
        <section className="today-section">
          <header><WarningCircle size={18} /><h2>Overdue</h2><span>{sections.overdue.length}</span></header>
          <div>{sections.overdue.length ? sections.overdue.map((note) => <NoteRow key={note.id} note={note} onOpen={onOpenNote} />) : <p className="section-empty">Nothing overdue.</p>}</div>
        </section>
        <section className="today-section">
          <header><CalendarBlank size={18} /><h2>Due today</h2><span>{sections.dueToday.length}</span></header>
          <div>{sections.dueToday.length ? sections.dueToday.map((note) => <NoteRow key={note.id} note={note} onOpen={onOpenNote} />) : <p className="section-empty">Your day is clear.</p>}</div>
        </section>
      </div>

      <div className="today-grid today-grid--lower">
        <section className="today-section daily-note">
          <header><CalendarBlank size={18} /><h2>Daily note</h2></header>
          {sections.dailyNote ? (
            <button type="button" onClick={() => onOpenNote(sections.dailyNote!.id)}>
              <strong>{sections.dailyNote.title}</strong>
              <p>{sections.dailyNote.body.replace(/#/g, '').trim()}</p>
              <span>Open daily note <ArrowRight size={15} /></span>
            </button>
          ) : <p className="section-empty">No daily note yet.</p>}
        </section>
        <section className="today-section">
          <header><Clock size={18} /><h2>Recently edited</h2></header>
          <div>{sections.recent.slice(0, 4).map((note) => <NoteRow key={note.id} note={note} onOpen={onOpenNote} />)}</div>
        </section>
      </div>
    </div>
  );
}
