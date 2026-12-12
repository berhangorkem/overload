import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockScroll, scrollLockCount, unlockScroll } from './scrollLock';

describe('scrollLock', () => {
  const body = { style: { overflow: '' } };
  beforeEach(() => {
    vi.stubGlobal('document', { body });
    body.style.overflow = '';
  });
  afterEach(() => {
    while (scrollLockCount() > 0) unlockScroll();
    vi.unstubAllGlobals();
  });

  it('locks and restores', () => {
    lockScroll();
    expect(body.style.overflow).toBe('hidden');
    unlockScroll();
    expect(body.style.overflow).toBe('');
  });

  it('nested locks unwound in any order leave scrolling enabled', () => {
    body.style.overflow = 'auto';
    lockScroll();
    lockScroll();
    unlockScroll();
    expect(body.style.overflow).toBe('hidden');
    unlockScroll();
    expect(body.style.overflow).toBe('auto');
  });

  it('extra unlock is a no-op', () => {
    unlockScroll();
    expect(scrollLockCount()).toBe(0);
    expect(body.style.overflow).toBe('');
  });
});
