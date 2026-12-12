import type { Message } from '../messages';
export const today = {} as const satisfies Record<`today.${string}`, Message>;
