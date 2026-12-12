import type { Messages } from '../messages';
import type { history as tr } from '../tr/history';
export const history: Messages<typeof tr> = {
  'history.title': 'History',
  'history.more': 'Load more',
  'history.empty.title': 'No workouts yet',
  'history.empty.action': 'Start a workout',
  'history.row.volume': '{value} kg',
  'history.stat.duration': 'Duration',
  'history.stat.sets': 'Sets',
  'history.stat.volume': 'Volume (kg)',
  'history.detail.note': 'Workout note',
  'history.detail.swappedFrom': '(instead of: {name})',
  'history.detail.skipped': 'Skipped',
  'history.detail.setLine': '{n}. {kg} kg × {reps}',
  'history.detail.e1rm': 'Est. 1RM: {value} kg',
  'history.delete.title': 'Delete this workout?',
  'history.delete.message': 'This cannot be undone.',
};
