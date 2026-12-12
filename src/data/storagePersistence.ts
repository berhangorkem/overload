export interface StorageStatus {
  supported: boolean; // navigator.storage?.persist exists
  persisted: boolean; // navigator.storage.persisted()
  usageBytes: number | null; // estimate()
  quotaBytes: number | null;
}

/** Safe no-op → false when unsupported. */
export function requestPersistentStorage(): Promise<boolean> {
  throw new Error('TODO');
}

export function getStorageStatus(): Promise<StorageStatus> {
  throw new Error('TODO');
}
