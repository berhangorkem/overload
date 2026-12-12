import type { Message } from '../messages';
export const pwa = {} as const satisfies Record<`pwa.${string}`, Message>;
