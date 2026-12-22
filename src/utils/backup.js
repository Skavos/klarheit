/**
 * Inhalt einer Sicherungsdatei: eine aus Klarheit oder der Klarheit-Teil einer gemeinsamen
 * Sicherung aus Tresor (`tresor-sicherung`, eine Datei für alle eigenen Apps).
 */
export function readBackupFile(text) {
  const parsed = JSON.parse(text);
  const own = parsed?.format === 'tresor-sicherung' ? parsed.apps?.klarheit : parsed;
  if (!own || !Array.isArray(own.tasks)) throw new Error('Das ist keine Sicherung aus Klarheit.');
  return own;
}
