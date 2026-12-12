export interface StorageStatus {
  supported: boolean; // navigator.storage?.persist exists
  persisted: boolean; // navigator.storage.persisted()
  usageBytes: number | null; // estimate()
  quotaBytes: number | null;
}

/** Safe no-op → false when unsupported. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.storage?.persist !== 'function') return false;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageStatus(): Promise<StorageStatus> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  const supported = typeof storage?.persist === 'function';
  let persisted = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof storage?.persisted === 'function') persisted = await storage.persisted();
  } catch {
    /* ignore */
  }
  try {
    if (typeof storage?.estimate === 'function') {
      const est = await storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    }
  } catch {
    /* ignore */
  }
  return { supported, persisted, usageBytes, quotaBytes };
}
