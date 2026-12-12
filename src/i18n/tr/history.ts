import type { Message } from '../messages';
export const history = {} as const satisfies Record<`history.${string}`, Message>;
