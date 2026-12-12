import { useMemo, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { toast } from '../../components/ui/toast';
import { useRepoQuery, useRepository } from '../../data';
import type { Exercise, MuscleGroup } from '../../data';
import { muscleGroupLabel, normalizeForSearch } from '../../domain/format';
import { useT, repoErrorText } from '../../i18n';
import styles from '../workout/workout.module.css';
import { ExerciseIcon } from './ExerciseIcon';

const GROUP_ORDER: readonly MuscleGroup[] = [
  'chest',
  'shoulders',
  'back',
  'biceps',
  'triceps',
  'legs',
  'abs',
  'other',
];

export function ExercisePicker(p: {
  open: boolean;
  title: string;
  excludeIds?: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return (
    <BottomSheet open={p.open} title={p.title} onClose={p.onClose}>
      <PickerBody excludeIds={p.excludeIds} onPick={p.onPick} />
    </BottomSheet>
  );
}

function PickerBody(p: {
  excludeIds?: string[];
  onPick: (exercise: Exercise) => void;
}): React.JSX.Element {
  const { t, locale } = useT();
  const repo = useRepository();
  const { data } = useRepoQuery((r) => r.listExercises(), []);
  const [query, setQuery] = useState('');
  const [choosingGroup, setChoosingGroup] = useState(false);
  const [busy, setBusy] = useState(false);

  const all = data ?? [];
  const q = normalizeForSearch(query);

  const grouped = useMemo(() => {
    const excluded = new Set(p.excludeIds ?? []);
    const filtered = all.filter(
      (e) => !excluded.has(e.id) && (q === '' || normalizeForSearch(e.name).includes(q)),
    );
    return GROUP_ORDER.map((g) => ({
      group: g,
      items: filtered.filter((e) => e.muscleGroup === g),
    })).filter((x) => x.items.length > 0);
  }, [all, p.excludeIds, q]);

  const hasExact = all.some((e) => normalizeForSearch(e.name) === q);
  const canCreate = query.trim() !== '' && !hasExact;

  const create = async (group: MuscleGroup): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const ex = await repo.createExercise({ name: query.trim(), muscleGroup: group });
      p.onPick(ex);
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
      setBusy(false);
    }
  };

  if (choosingGroup) {
    return (
      <div className="stack">
        <div className="muted">{t('exercises.chooseGroup')}</div>
        <div className={styles.chipRow}>
          {GROUP_ORDER.map((g) => (
            <button
              key={g}
              type="button"
              className="chip"
              style={{ minHeight: 44 }}
              disabled={busy}
              onClick={() => void create(g)}
            >
              {muscleGroupLabel(g, locale)}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => setChoosingGroup(false)}>
          {t('common.back')}
        </button>
      </div>
    );
  }

  return (
    <div className="stack">
      <input
        className="input"
        type="search"
        autoFocus
        value={query}
        placeholder={t('exercises.search.placeholder')}
        aria-label={t('exercises.search.aria')}
        onChange={(e) => setQuery(e.target.value)}
      />
      {grouped.map(({ group, items }) => (
        <div key={group}>
          <div className={styles.group}>{muscleGroupLabel(group, locale)}</div>
          {items.map((e) => (
            <button key={e.id} type="button" className={styles.pickRow} onClick={() => p.onPick(e)}>
              <ExerciseIcon group={e.muscleGroup} />
              <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere' }}>{e.name}</span>
            </button>
          ))}
        </div>
      ))}
      {grouped.length === 0 && !canCreate && <div className="muted">{t('exercises.none')}</div>}
      {canCreate && (
        <button
          type="button"
          className={`${styles.pickRow} badge-accent`}
          onClick={() => setChoosingGroup(true)}
        >
          {t('exercises.new', { name: query.trim() })}
        </button>
      )}
    </div>
  );
}
