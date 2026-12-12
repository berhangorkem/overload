import { backupFileName } from '../../data/backup';
import type { BackupFile } from '../../data';

export type ExportOutcome = 'shared' | 'downloaded' | 'cancelled';

/** Shares the backup via the Web Share sheet when files can be shared (iOS), else triggers a download. */
export async function deliverBackup(file: BackupFile, shareTitle: string): Promise<ExportOutcome> {
  const json = JSON.stringify(file, null, 2);
  const name = backupFileName();
  const blob = new Blob([json], { type: 'application/json' });
  const f = new File([blob], name, { type: 'application/json' });

  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f], title: shareTitle });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // any other share failure: fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** Reads and JSON-parses a chosen file. Throws on unreadable / invalid JSON. */
export async function readJsonFile(file: File): Promise<unknown> {
  return JSON.parse(await file.text()) as unknown;
}
