import { useMemo, useState } from 'react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { toast } from '../../components/ui/toast';
import { useRepoQuery, useRepository } from '../../data';
import type { Equipment, Exercise, MuscleGroup } from '../../data';
import { EQUIPMENT, EQUIPMENT_LABEL } from '../../domain/variants';
import { muscleGroupLabel, normalizeForSearch } from '../../domain/format';
import { useT, repoErrorText } from '../../i18n';
import styles from '../workout/workout.module.css';
import { ExerciseIcon } from './ExerciseIcon';
import { ExerciseName } from './ExerciseName';
import { buildPickerRows, takenEquipmentForName } from './exerciseSearch';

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
  /** already in the workout: variants show disabled with the "already in workout" reason, plain rows are hidden */
  excludeIds?: string[];
  /** never offered (e.g. the exercise itself, its variants, existing alternatives): hidden entirely */
  hideIds?: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}): React.JSX.Element | null {
  if (!p.open) return null;
  return (
    <BottomSheet open={p.open} title={p.title} onClose={p.onClose}>
      <PickerBody excludeIds={p.excludeIds} hideIds={p.hideIds} onPick={p.onPick} />
    </BottomSheet>
  );
}

function PickerBody(p: {
  excludeIds?: string[];
  hideIds?: string[];
  onPick: (exercise: Exercise) => void;
}): React.JSX.Element {
  const { t, locale } = useT();
  const repo = useRepository();
  const { data } = useRepoQuery((r) => r.listExercises(), []);
  const [query, setQuery] = useState('');
  const [choosingGroup, setChoosingGroup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<Map<string, boolean>>(new Map());
  const [equipment, setEquipment] = useState<Equipment | null>(null);

  const all = data ?? [];
  const q = normalizeForSearch(query);

  const grouped = useMemo(() => {
    const hidden = new Set(p.hideIds ?? []);
    const rows = buildPickerRows(
      hidden.size ? all.filter((e) => !hidden.has(e.id)) : all,
      new Set(p.excludeIds ?? []),
      q,
    );
    return GROUP_ORDER.map((g) => ({
      group: g,
      items: rows.filter((r) => (r.kind === 'single' ? r.exercise.muscleGroup : r.muscleGroup) === g),
    })).filter((x) => x.items.length > 0);
  }, [all, p.excludeIds, p.hideIds, q]);

  // same name + different equipment is allowed, so only block when every option is taken
  const taken = useMemo(() => takenEquipmentForName(all, query), [all, query]);
  const canCreate =
    query.trim() !== '' && (taken.size === 0 || [null, ...EQUIPMENT].some((eq) => !taken.has(eq)));
  const equipmentTaken = taken.has(equipment);

  const create = async (group: MuscleGroup): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const ex = await repo.createExercise({
        name: query.trim(),
        muscleGroup: group,
        ...(equipment ? { equipment } : {}),
      });
      p.onPick(ex);
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
      setBusy(false);
    }
  };

  if (choosingGroup) {
    return (
      <div className="stack">
        <div className="muted">{t('exercises.equipment')}</div>
        <div className={styles.chipRow}>
          {[null, ...EQUIPMENT].map((eq) => (
            <button
              key={eq ?? 'none'}
              type="button"
              className={`chip ${equipment === eq ? 'chip-active' : ''}`}
              style={{ minHeight: 44 }}
              aria-pressed={equipment === eq}
              disabled={taken.has(eq)}
              onClick={() => setEquipment(eq)}
            >
              {eq ? EQUIPMENT_LABEL[eq] : t('exercises.equipment.none')}
            </button>
          ))}
        </div>
        <div className="muted">{t('exercises.chooseGroup')}</div>
        <div className={styles.chipRow}>
          {GROUP_ORDER.map((g) => (
            <button
              key={g}
              type="button"
              className="chip"
              style={{ minHeight: 44 }}
              disabled={busy || equipmentTaken}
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
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-3)',
        height: 'calc(85dvh - 112px - var(--safe-bottom))',
      }}
    >
      <input
        className="input"
        type="search"
        autoFocus
        value={query}
        placeholder={t('exercises.search.placeholder')}
        aria-label={t('exercises.search.aria')}
        style={{ flex: '0 0 auto' }}
        onChange={(e) => {
          setQuery(e.target.value);
          setExpanded(new Map());
        }}
      />
      <div className="stack" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', alignContent: 'start' }}>
      {grouped.map(({ group, items }) => (
        <div key={group}>
          <div className={styles.group}>{muscleGroupLabel(group, locale)}</div>
          {items.map((r) => {
            if (r.kind === 'single') {
              const e = r.exercise;
              return (
                <button key={e.id} type="button" className={styles.pickRow} onClick={() => p.onPick(e)}>
                  <ExerciseIcon group={e.muscleGroup} exercise={e} size={32} />
                  <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere' }}>
                    <ExerciseName exercise={e} all={all} />
                  </span>
                </button>
              );
            }
            const open = expanded.get(r.key) ?? r.autoExpand;
            return (
              <div key={r.key}>
                <button
                  type="button"
                  className={styles.pickRow}
                  aria-expanded={open}
                  onClick={() =>
                    setExpanded((prev) => new Map(prev).set(r.key, !open))
                  }
                >
                  <ExerciseIcon group={r.muscleGroup} exercise={r.variants[0].exercise} size={32} />
                  <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere', flex: 1 }}>{r.name}</span>
                  <span className="muted" aria-hidden="true" style={{ flex: '0 0 auto', paddingLeft: 8 }}>
                    {open ? '▾' : '▸'}
                  </span>
                </button>
                {open &&
                  r.variants.map(({ exercise: v, disabled, showName }) => (
                    <button
                      key={v.id}
                      type="button"
                      className={styles.pickRow}
                      disabled={disabled}
                      style={{ paddingLeft: 24, opacity: disabled ? 0.45 : 1 }}
                      onClick={() => p.onPick(v)}
                    >
                      <ExerciseIcon group={v.muscleGroup} exercise={v} size={32} />
                      <span style={{ marginLeft: 8, minWidth: 0, overflowWrap: 'anywhere', flex: 1 }}>
                        {showName ? (
                          <ExerciseName exercise={v} all={all} />
                        ) : v.equipment ? (
                          EQUIPMENT_LABEL[v.equipment]
                        ) : (
                          v.name
                        )}
                        {disabled && (
                          <span className="muted small" style={{ display: 'block' }}>
                            {t('workout.variant.inWorkout')}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      ))}
      {grouped.length === 0 && !canCreate && <div className="muted">{t('exercises.none')}</div>}
      {canCreate && (
        <button
          type="button"
          className={`${styles.pickRow} badge-accent`}
          onClick={() => {
            setEquipment([null, ...EQUIPMENT].find((eq) => !taken.has(eq)) ?? null);
            setChoosingGroup(true);
          }}
        >
          {t('exercises.new', { name: query.trim() })}
        </button>
      )}
      </div>
    </div>
  );
}
