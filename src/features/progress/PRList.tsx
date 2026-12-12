import type { ExerciseRecords } from '../../data';
import { formatDateShort, formatKg, formatNumber } from '../../domain/format';
import { useT } from '../../i18n';
import styles from './progress.module.css';

export function PRList(p: { records: ExerciseRecords }): React.JSX.Element {
  const { t, locale } = useT();
  const { maxWeight, maxE1RM, maxVolume } = p.records;
  const none = !maxWeight && !maxE1RM && !maxVolume;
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
      {maxE1RM && (
        <div className={styles.prRow}>
          {t('progress.pr.maxE1RM', {
            value: formatNumber(maxE1RM.value, locale, 0),
            kg: formatKg(maxE1RM.weightKg, locale),
            reps: maxE1RM.reps,
            date: formatDateShort(maxE1RM.date, locale),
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
