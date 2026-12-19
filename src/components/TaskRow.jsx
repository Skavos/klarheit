import React from 'react';
import { Check, Star, ArrowRight } from 'lucide-react';
import { formatShortDate, toISODate } from '../utils/dates';

export default function TaskRow({
  task,
  bucketName,
  onToggleDone,
  onToggleFocus,
  onSelect,
  onDeferTomorrow,
  showStartDate = false,
  staleAction = null
}) {
  const today = toISODate();
  const isDone = task.status === 'done';
  const isOverdue = !isDone && task.dueDate && task.dueDate < today;

  const metaParts = [];
  if (bucketName) metaParts.push(bucketName);
  if (showStartDate && task.startDate) {
    metaParts.push(`Ab ${formatShortDate(task.startDate)}`);
  } else if (task.dueDate) {
    metaParts.push(formatShortDate(task.dueDate));
  }
  if (task.status === 'waiting' && task.waitingFor) {
    metaParts.push(`Wartet auf: ${task.waitingFor}`);
  }

  return (
    <div className="group py-3 border-b border-paper-border dark:border-obsidian-border last:border-b-0">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          aria-label={isDone ? 'Als offen markieren' : 'Abhaken'}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
            isDone
              ? 'border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-obsidian'
              : 'border-ink-muted/70 hover:border-ink dark:border-chalk-muted dark:hover:border-chalk'
          }`}
        >
          {isDone && <Check className="h-3 w-3" strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={() => onSelect(task)}
          className="min-w-0 flex-1 text-left"
        >
          <p
            className={`text-[15px] leading-snug ${
              isDone
                ? 'line-through text-ink-muted dark:text-chalk-muted'
                : 'text-ink dark:text-chalk'
            }`}
          >
            {task.title}
          </p>
          {metaParts.length > 0 && (
            <p
              className={`mt-0.5 text-xs tabular-nums ${
                isOverdue
                  ? 'text-accent dark:text-accent-dark font-medium'
                  : 'text-ink-secondary dark:text-chalk-secondary'
              }`}
            >
              {metaParts.join(' · ')}
            </p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isOverdue && onDeferTomorrow && (
            <button
              type="button"
              onClick={() => onDeferTomorrow(task)}
              title="Auf morgen verschieben"
              className="px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk border border-paper-border dark:border-obsidian-border rounded transition-colors"
            >
              Morgen
            </button>
          )}
          {!isDone && onToggleFocus && (
            <button
              type="button"
              onClick={() => onToggleFocus(task)}
              aria-label={task.isFocus ? 'Fokus entfernen' : 'Als Fokus markieren'}
              className={`p-1.5 rounded transition-colors ${
                task.isFocus
                  ? 'text-accent dark:text-accent-dark'
                  : 'text-ink-muted/50 hover:text-ink-secondary dark:text-chalk-muted/60 dark:hover:text-chalk-secondary'
              }`}
            >
              <Star
                className="h-4 w-4"
                strokeWidth={1.6}
                fill={task.isFocus ? 'currentColor' : 'none'}
              />
            </button>
          )}
        </div>
      </div>

      {staleAction && (
        <div className="mt-2 ml-8 flex items-center justify-between gap-2 text-xs text-ink-secondary dark:text-chalk-secondary">
          <span>Seit {staleAction.days} Tagen unverändert</span>
          <button
            type="button"
            onClick={staleAction.onPark}
            className="inline-flex items-center gap-1 font-medium text-ink dark:text-chalk hover:underline"
          >
            In Irgendwann parken
            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
