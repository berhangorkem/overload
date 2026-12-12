let count = 0;
let saved = '';

/** Ref-counted body scroll lock: only the first lock saves and only the last unlock restores. */
export function lockScroll(): void {
  if (count === 0) {
    saved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  count++;
}

export function unlockScroll(): void {
  if (count === 0) return;
  count--;
  if (count === 0) document.body.style.overflow = saved;
}

export function scrollLockCount(): number {
  return count;
}
