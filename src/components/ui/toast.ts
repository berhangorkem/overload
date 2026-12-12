export function toast(
  message: string,
  opts?: { kind?: 'info' | 'success' | 'error'; durationMs?: number },
): void {
  console.log(`[toast:${opts?.kind ?? 'info'}]`, message);
}
