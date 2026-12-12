import type { Message } from '../messages';
export const program = {} as const satisfies Record<`program.${string}`, Message>;
