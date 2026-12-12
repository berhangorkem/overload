export type PluralMessage = { readonly one: string; readonly other: string };
export type Message = string | PluralMessage;
/** Same keys as T. A plain string stays a string, a plural object stays a plural object. */
export type Messages<T> = { [K in keyof T]: T[K] extends string ? string : PluralMessage };
