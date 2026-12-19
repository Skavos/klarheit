import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Pin,
  Trash2,
  ArrowLeft,
  Check,
  X,
  FolderPlus
} from 'lucide-react';
import { formatShortDate } from '../utils/dates';

const PARA_KINDS = [
  { id: 'all', label: 'Alle' },
  { id: 'project', label: 'Projekte' },
  { id: 'area', label: 'Bereiche' },
  { id: 'resource', label: 'Ressourcen' },
  { id: 'archive', label: 'Archiv' }
];

export default function NotesView({
  notes,
  buckets,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAddBucket
}) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [newCheckItem, setNewCheckItem] = useState('');
  const [showNewBucket, setShowNewBucket] = useState(false);
  const [bucketName, setBucketName] = useState('');
  const [bucketKind, setBucketKind] = useState('project');

  const bucketMap = useMemo(
    () => Object.fromEntries(buckets.map((b) => [b.id, b])),
    [buckets]
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (kindFilter !== 'all') {
          const b = bucketMap[n.bucketId];
          if (!b || b.kind !== kindFilter) return false;
        }
        if (!q) return true;
        const checkText = (n.checklist || []).map((c) => c.text).join(' ');
        return (
          n.title.toLowerCase().includes(q) ||
          (n.body || '').toLowerCase().includes(q) ||
          checkText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [notes, kindFilter, query, bucketMap]);

  const activeNote = notes.find((n) => n.id === selectedId);

  const handleCreateNote = () => {
    const defaultBucket =
      kindFilter !== 'all'
        ? buckets.find((b) => b.kind === kindFilter)?.id || ''
        : '';
    const created = onAddNote({
      title: 'Neue Notiz',
      bucketId: defaultBucket,
      body: '',
      checklist: []
    });
    setSelectedId(created.id);
  };

  const handleAddChecklistLine = (e) => {
    e.preventDefault();
    if (!newCheckItem.trim() || !activeNote) return;
    const next = [
      ...(activeNote.checklist || []),
      { id: `c-${Date.now()}`, text: newCheckItem.trim(), done: false }
    ];
    onUpdateNote(activeNote.id, { checklist: next });
    setNewCheckItem('');
  };

  const toggleCheckItem = (itemId) => {
    if (!activeNote) return;
    const next = (activeNote.checklist || []).map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    onUpdateNote(activeNote.id, { checklist: next });
  };

  const removeCheckItem = (itemId) => {
    if (!activeNote) return;
    const next = (activeNote.checklist || []).filter((c) => c.id !== itemId);
    onUpdateNote(activeNote.id, { checklist: next });
  };

  const handleCreateBucket = (e) => {
    e.preventDefault();
    if (!bucketName.trim()) return;
    onAddBucket(bucketName, bucketKind);
    setBucketName('');
    setShowNewBucket(false);
  };

  if (activeNote) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-paper-border dark:border-obsidian-border">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
            Notizen
          </button>

          <div className="flex items-center gap-2">
            <select
              value={activeNote.bucketId}
              onChange={(e) => onUpdateNote(activeNote.id, { bucketId: e.target.value })}
              className="text-xs bg-transparent border border-paper-border dark:border-obsidian-border rounded px-2 py-1 text-ink-secondary dark:text-chalk-secondary"
            >
              <option value="">Ohne Kategorie</option>
              {buckets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onUpdateNote(activeNote.id, { isPinned: !activeNote.isPinned })
              }
              aria-label="Anpinnen"
              className={`p-1.5 rounded ${
                activeNote.isPinned
                  ? 'text-accent dark:text-accent-dark'
                  : 'text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk'
              }`}
            >
              <Pin className="h-4 w-4" strokeWidth={1.7} />
            </button>

            <button
              type="button"
              onClick={() => {
                onDeleteNote(activeNote.id);
                setSelectedId(null);
              }}
              aria-label="Notiz löschen"
              className="p-1.5 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={activeNote.title}
          onChange={(e) => onUpdateNote(activeNote.id, { title: e.target.value })}
          placeholder="Titel"
          className="w-full bg-transparent text-xl font-semibold tracking-tight text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none"
        />

        <textarea
          value={activeNote.body}
          onChange={(e) => onUpdateNote(activeNote.id, { body: e.target.value })}
          placeholder="Einfach losschreiben — ganz ohne Markdown-Syntax …"
          rows={6}
          className="w-full bg-transparent text-[15px] leading-relaxed text-ink dark:text-chalk placeholder:text-ink-muted dark:placeholder:text-chalk-muted focus:outline-none resize-none"
        />

        {/* Syntaxfreie Checkliste */}
        <div className="pt-4 border-t border-paper-border dark:border-obsidian-border space-y-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
            Checkliste
          </h3>

          {(activeNote.checklist || []).map((item) => (
            <div key={item.id} className="flex items-center gap-2.5 group">
              <button
                type="button"
                onClick={() => toggleCheckItem(item.id)}
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  item.done
                    ? 'border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-obsidian'
                    : 'border-ink-muted dark:border-chalk-muted'
                }`}
              >
                {item.done && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </button>
              <span
                className={`flex-1 text-sm ${
                  item.done
                    ? 'line-through text-ink-muted dark:text-chalk-muted'
                    : 'text-ink dark:text-chalk'
                }`}
              >
                {item.text}
              </span>
              <button
                type="button"
                onClick={() => removeCheckItem(item.id)}
                className="p-1 text-ink-muted hover:text-accent opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </div>
          ))}

          <form onSubmit={handleAddChecklistLine} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newCheckItem}
              onChange={(e) => setNewCheckItem(e.target.value)}
              placeholder="Checklisten-Punkt hinzufügen …"
              className="flex-1 bg-transparent border-b border-paper-border dark:border-obsidian-border py-1 text-sm text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
            />
            <button
              type="submit"
              disabled={!newCheckItem.trim()}
              className="text-xs font-medium text-ink dark:text-chalk disabled:opacity-30 px-2"
            >
              + Punkt
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Suche + Neue Notiz */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="h-4 w-4 absolute left-0 top-1/2 -translate-y-1/2 text-ink-muted dark:text-chalk-muted"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Notizen durchsuchen …"
            className="w-full pl-6 py-1.5 bg-transparent border-b border-paper-border dark:border-obsidian-border text-sm text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowNewBucket((v) => !v)}
          title="Neues Projekt / neuen Bereich anlegen"
          className="p-2 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk border border-paper-border dark:border-obsidian-border rounded"
        >
          <FolderPlus className="h-4 w-4" strokeWidth={1.6} />
        </button>
        <button
          type="button"
          onClick={handleCreateNote}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          Notiz
        </button>
      </div>

      {showNewBucket && (
        <form
          onSubmit={handleCreateBucket}
          className="p-3 rounded-md bg-paper-surface dark:bg-obsidian-surface border border-paper-border dark:border-obsidian-border flex flex-wrap gap-2 items-center"
        >
          <input
            type="text"
            value={bucketName}
            onChange={(e) => setBucketName(e.target.value)}
            placeholder="Name (z. B. Steuer 2026)"
            className="flex-1 min-w-[140px] px-2.5 py-1 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
          />
          <select
            value={bucketKind}
            onChange={(e) => setBucketKind(e.target.value)}
            className="px-2 py-1 text-xs bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
          >
            <option value="project">Projekt</option>
            <option value="area">Bereich</option>
            <option value="resource">Ressource</option>
            <option value="archive">Archiv</option>
          </select>
          <button
            type="submit"
            className="px-3 py-1 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            Anlegen
          </button>
        </form>
      )}

      {/* PARA-Tabs */}
      <div className="flex items-center gap-4 border-b border-paper-border dark:border-obsidian-border overflow-x-auto">
        {PARA_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setKindFilter(k.id)}
            className={`pb-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
              kindFilter === k.id
                ? 'border-ink text-ink dark:border-chalk dark:text-chalk font-medium'
                : 'border-transparent text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {/* Notiz-Liste */}
      {filteredNotes.length === 0 ? (
        <p className="py-10 text-sm text-center text-ink-muted dark:text-chalk-muted">
          Keine Notizen gefunden.
        </p>
      ) : (
        <div className="divide-y divide-paper-border dark:divide-obsidian-border">
          {filteredNotes.map((note) => {
            const bucket = bucketMap[note.bucketId];
            const openChecks = (note.checklist || []).filter((c) => !c.done).length;
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => setSelectedId(note.id)}
                className="w-full py-3.5 text-left group block"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-medium text-ink dark:text-chalk group-hover:underline">
                    {note.title}
                  </p>
                  {note.isPinned && (
                    <Pin
                      className="h-3.5 w-3.5 text-accent dark:text-accent-dark shrink-0"
                      strokeWidth={1.7}
                    />
                  )}
                </div>
                {note.body && (
                  <p className="mt-1 text-sm text-ink-secondary dark:text-chalk-secondary line-clamp-2">
                    {note.body}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-ink-muted dark:text-chalk-muted tabular-nums">
                  {[
                    bucket?.name,
                    openChecks > 0 ? `${openChecks} offene Punkte` : '',
                    formatShortDate(note.updatedAt)
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
