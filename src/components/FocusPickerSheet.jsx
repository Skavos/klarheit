import React, { useMemo, useState } from 'react';
import { Star, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import Chip, { ChipRow } from './ui/Chip';
import TaskMeta from './TaskMeta';
import { toISODate, isDeferred, isActiveFocusToday } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

/** „Tagesfokus wählen“ — ganze Zeile tippbar, Modus-Filter ab > 5 Kandidaten. */
export default function FocusPickerSheet({ open, onClose, tasks, projects = [], onPickTask, onCreateNewFocusTask }) {
  const [contextFilter, setContextFilter] = useState('');
  const today = toISODate();

  const candidates = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'next' && !isDeferred(t, today) && !isActiveFocusToday(t, today))
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    [tasks, today]
  );
  const projectMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.title])), [projects]);
  const usedContexts = CONTEXT_TAGS.filter((c) => candidates.some((t) => (t.contexts || []).includes(c.id)));
  const showFilter = candidates.length > 5 && usedContexts.length > 0;
  const visible = contextFilter ? candidates.filter((t) => (t.contexts || []).includes(contextFilter)) : candidates;

  const close = () => {
    setContextFilter('');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Tagesfokus wählen"
      subtitle="Wähle eine konkrete Aufgabe aus „Nächste“."
      footer={
        <button
          type="button"
          onClick={() => {
            close();
            onCreateNewFocusTask();
          }}
          className="btn btn-secondary w-full"
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          Neue Fokus-Aufgabe erfassen
        </button>
      }
      bodyClassName="space-y-3"
    >
      {showFilter && (
        <ChipRow>
          <Chip active={!contextFilter} onClick={() => setContextFilter('')}>
            Alle
          </Chip>
          {usedContexts.map((c) => (
            <Chip key={c.id} active={contextFilter === c.id} onClick={() => setContextFilter(contextFilter === c.id ? '' : c.id)}>
              {c.label}
            </Chip>
          ))}
        </ChipRow>
      )}

      {visible.length === 0 ? (
        <p className="py-10 text-center font-serif text-base text-secondary">
          {contextFilter ? 'Keine Aufgabe mit diesem Modus.' : 'Keine weiteren offenen Aufgaben in „Nächste“.'}
        </p>
      ) : (
        <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
          {visible.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => {
                onPickTask(task);
                close();
              }}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-elevated"
            >
              <span className="min-w-0">
                <span className="block break-words text-sm leading-snug text-primary">{task.title}</span>
                <TaskMeta task={task} projectName={task.projectId ? projectMap[task.projectId] : ''} />
              </span>
              <Star className="h-[18px] w-[18px] shrink-0 text-secondary" strokeWidth={1.7} />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
