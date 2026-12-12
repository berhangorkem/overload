import type { Messages } from '../messages';
import type { today as tr } from '../tr/today';
export const today: Messages<typeof tr> = {
  'today.inProgress.title': 'Workout in progress',
  'today.inProgress.started': 'Started {time}',
  'today.inProgress.resume': 'Resume',
  'today.inProgress.discard': 'Discard',
  'today.discard.title': 'Delete this workout?',
  'today.discard.message': 'All logged sets will be deleted.',
  'today.rest.title': 'Today is a rest day',
  'today.rest.description': 'You can still pick another day and train.',
  'today.emptyDay': 'No exercises for this day. Start the workout and add some.',
  'today.lastLine': 'Last: {sets} · {date}',
  'today.hint': '↑ {kg} kg',
  'today.start': 'Start Workout',
  'today.otherDay': "Another day's plan",
  'today.scratch': 'Start from scratch',
};
