import type { Messages } from '../messages';
import type { exercises as tr } from '../tr/exercises';
export const exercises: Messages<typeof tr> = {
  'exercises.search.placeholder': 'Search exercises…',
  'exercises.search.aria': 'Search exercises',
  'exercises.new': '+ New exercise: "{name}"',
  'exercises.chooseGroup': 'Choose muscle group',
  'exercises.none': 'No exercises found.',
  'exercises.equipment': 'Equipment (optional)',
  'exercises.equipment.none': 'None',
};
