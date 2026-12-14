import type { ExerciseRecords } from '../../data';
import { formatDateShort, formatKg, formatNumber } from '../../domain/format';
import { useT } from '../../i18n';
import styles from './progress.module.css';

export function PRList(p: { records: ExerciseRecords }): React.JSX.Element {
  const { t, locale } = useT();
  const { maxWeight, maxVolume } = p.records;
  const none = !maxWeight && !maxVolume;
  return (
    <section className="card">
      <h2 className={styles.sectionTitle}>{t('progress.pr.title')}</h2>
      {none && <div className="muted">{t('progress.pr.none')}</div>}
      {maxWeight && (
        <div className={styles.prRow}>
          {t('progress.pr.maxWeight', {
            kg: formatKg(maxWeight.weightKg, locale),
            reps: maxWeight.reps,
            date: formatDateShort(maxWeight.date, locale),
          })}
        </div>
      )}
      {maxVolume && (
        <div className={styles.prRow}>
          {t('progress.pr.maxVolume', {
            value: formatNumber(maxVolume.value, locale, 0),
            date: formatDateShort(maxVolume.date, locale),
          })}
        </div>
      )}
    </section>
  );
}
