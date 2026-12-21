/**
 * Serverstand übernehmen, aber nichts zurückdrehen, was während des Ladens hier geändert wurde:
 * für diese Ids gilt der lokale Stand (geändert, neu oder gelöscht). Der nächste Abgleich zieht sie glatt.
 */
export function keepLocalEdits(remote, local, touchedIds) {
  if (touchedIds.size === 0) return remote;
  const kept = local.filter((item) => touchedIds.has(item.id));
  // Neue Termine bekommen auf dem Server eine andere Id, aber dieselbe Adresse
  const keptHrefs = new Set(kept.map((item) => item.href).filter(Boolean));
  return [...kept, ...remote.filter((item) => !touchedIds.has(item.id) && !keptHrefs.has(item.href))];
}
