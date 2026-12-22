const plain = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss');

/** Alle Wörter müssen vorkommen, in Titel, Beschreibung, Schlagwörtern oder Projektname. Titel zuerst, Offenes vor Erledigtem. */
export function searchTasks(tasks, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const projects = new Map(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title]));
  return tasks
    .map((task) => {
      const title = plain(task.title);
      const all = `${title} ${plain(task.details)} ${plain(task.whenWhere)} ${plain((task.otherCategories || []).join(' '))} ${plain(projects.get(task.projectId))}`;
      if (!words.every((w) => all.includes(w))) return null;
      return { task, rank: (task.status === 'done' ? 2 : 0) + (words.every((w) => title.includes(w)) ? 0 : 1) };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || (b.task.completedAt || '').localeCompare(a.task.completedAt || ''))
    .map((x) => x.task);
}
