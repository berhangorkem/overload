import Dexie, { type Table } from 'dexie';
import { DB_SCHEMA_VERSION } from './dbVersion';
import type { DayKey, Exercise, ProgramDay, SettingRow, Settings, WorkoutSession } from './types';

export const DB_NAME = 'overload';
export { DB_SCHEMA_VERSION };

export class AppDB extends Dexie {
  exercises!: Table<Exercise, string>;
  programDays!: Table<ProgramDay, DayKey>;
  sessions!: Table<WorkoutSession, string>;
  settings!: Table<SettingRow, keyof Settings>;

  constructor(name = DB_NAME) {
    super(name);
    // Never edit an existing version block: add version(n+1) with .upgrade() and bump DB_SCHEMA_VERSION.
    this.version(1).stores({
      exercises: 'id, name, updatedAt',
      programDays: 'id, weekday, updatedAt',
      sessions: 'id, date, status, startedAt, *exerciseIds, updatedAt',
      settings: 'key',
    });
  }
}
