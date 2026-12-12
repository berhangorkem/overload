import type { Message } from '../messages';
export const progress = {} as const satisfies Record<`progress.${string}`, Message>;
