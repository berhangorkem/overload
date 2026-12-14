import type { Messages } from '../messages';
import type { history as tr } from '../tr/history';
export const history: Messages<typeof tr> = {
  'history.title': 'History',
  'history.more': 'Load more',
  'history.empty.title': 'No workouts yet',
  'history.empty.action': 'Start a workout',
  'history.stat.duration': 'Duration',
  'history.detail.note': 'Workout note',
  'history.detail.swappedFrom': '(instead of: {name})',
  'history.detail.skipped': 'Skipped',
  'history.detail.setLine': '{n}. {kg} kg × {reps}',
  'history.detail.warmupLine': 'I. {kg} kg × {reps}',
  'history.delete.title': 'Delete this workout?',
  'history.delete.message': 'This cannot be undone.',
  'history.stat.exercises': 'Exercises',
  'history.stat.sets': 'Sets',
  'history.week.adherence': '{done}/{total} workouts',
  'history.row.plan': '{day} plan',
  'history.week.current': 'This week',
  'history.week.done': 'Done',
  'history.week.missed': 'Missed',
  'history.week.upcoming': 'Upcoming',
};
