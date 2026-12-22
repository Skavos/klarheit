/** Was zusammengehört, wird zusammen übernommen: ein „wichtig“ ohne seinen Tag ergäbe keinen Sinn. */
export const TASK_FIELDS = [
  ['title'],
  ['details'],
  ['dueDate'],
  ['startDate'],
  ['isFocus', 'focusDate'],
  ['timeSlot'],
  ['contexts'],
  ['otherCategories'],
  ['waitingFor'],
  ['whenWhere'],
  ['planB'],
  ['projectId'],
  ['deferCount'],
  ['hasRecurrence', 'rrule', 'series'],
  ['originList'],
  ['status', 'completedAt']
];

export const EVENT_FIELDS = [['title'], ['description'], ['location'], ['date', 'endDate', 'startTime', 'endTime', 'allDay']];

const EMPTY = { isFocus: false, hasRecurrence: false, allDay: false, deferCount: 0 };
const norm = (key, value) => JSON.stringify(value ?? EMPTY[key] ?? (key === 'contexts' || key === 'otherCategories' ? [] : ''));

/** „Offen“ in einer anderen Liste ist kein anderer Erledigt-Stand; die Liste steht in originList. */
const view = (item, key) => (key === 'status' ? (item.status === 'done' ? 'done' : 'open') : item[key]);
const groupDiffers = (keys, a, b) => {
  // Ohne „wichtig“ ist ein übrig gebliebenes Datum belanglos
  if (keys[0] === 'isFocus' && !a.isFocus && !b.isFocus) return false;
  return keys.some((key) => norm(key, view(a, key)) !== norm(key, view(b, key)));
};

export function differs(fields, a, b) {
  return fields.some((keys) => groupDiffers(keys, a, b));
}

/**
 * Drei Stände zusammenführen: Was hier geändert wurde (gegenüber `base`, dem letzten gemeinsamen Stand), gilt.
 * Alles andere kommt vom Server. So überlebt eine Notiz aus Tasks.org, wenn hier gleichzeitig verschoben wurde.
 */
export function mergeEdits(fields, base, local, remote) {
  const merged = { ...local };
  for (const keys of fields) {
    if (groupDiffers(keys, local, base)) continue;
    for (const key of keys) merged[key] = remote[key];
  }
  if ('originList' in merged) merged.status = merged.status === 'done' ? 'done' : merged.originList;
  return merged;
}
