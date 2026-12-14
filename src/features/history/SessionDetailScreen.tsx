import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useRepoQuery, useRepository } from '../../data';
import { doneSets, sessionStats } from '../../domain/calc';
import {
  formatDate,
  formatDuration,
  formatKg,
  sessionTitle,
} from '../../domain/format';
import { exerciseLabel } from '../../domain/variants';
import { repoErrorText, useT } from '../../i18n';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { toast } from '../../components/ui/toast';
import styles from './history.module.css';

export function SessionDetailScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const repo = useRepository();
  const navigate = useNavigate();
  const { sessionId = '' } = useParams();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { data, loading } = useRepoQuery(
    async (r) => {
      const [session, exercises] = await Promise.all([r.getSession(sessionId), r.listExercises()]);
      return {
        session,
        names: new Map(
          exercises.map((e) => {
            const l = exerciseLabel(e, exercises);
            return [e.id, { name: l.name, equipment: l.equipment, ex: e }] as const;
          }),
        ),
      };
    },
    [sessionId],
  );

  const session = data?.session;

  if (!session) {
    if (loading || !data) return <PageHeader title="" backTo="/history" />;
    return (
      <>
        <PageHeader title={t('common.notFound')} backTo="/history" />
        <div className="screen">
          <EmptyState
            title={t('common.notFound')}
            action={
              <Link to="/history" className="btn btn-secondary">
                {t('common.back')}
              </Link>
            }
          />
        </div>
      </>
    );
  }

  const names = data.names;
  const nameOf = (id: string): React.ReactNode => {
    const n = names.get(id);
    if (!n) return id;
    return n.equipment ? (
      <>
        {n.name}
        <span className="muted"> · {n.equipment}</span>
      </>
    ) : (
      n.name
    );
  };
  const plainName = (id: string): string => {
    const n = names.get(id);
    return n ? (n.equipment ? `${n.name} · ${n.equipment}` : n.name) : id;
  };
  const stats = sessionStats(session);

  async function doDelete() {
    setConfirmOpen(false);
    try {
      await repo.deleteSession(sessionId);
      navigate('/history');
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  }

  return (
    <>
      <PageHeader
        title={sessionTitle(session, locale)}
        subtitle={formatDate(session.date, locale)}
        backTo="/history"
      />
      <div className="screen stack">
        <div className={styles.stats}>
          {stats.durationMin !== null && (
            <div className={styles.stat}>
              <div className={styles.statValue}>{formatDuration(stats.durationMin, locale)}</div>
              <div className="muted small">{t('history.stat.duration')}</div>
            </div>
          )}
          <div className={styles.stat}>
            <div className={styles.statValue}>{stats.exerciseCount}</div>
            <div className="muted small">{t('history.stat.exercises')}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statValue}>{stats.setCount}</div>
            <div className="muted small">{t('history.stat.sets')}</div>
          </div>
        </div>

        {session.note && (
          <div className="card">
            <div className="muted small">{t('history.detail.note')}</div>
            <div>{session.note}</div>
          </div>
        )}

        {session.entries.map((entry) => {
          const sets = doneSets(entry.sets); // working sets only (warm-ups excluded by calc)
          const warmups = doneSets(entry.sets.filter((s) => s.warmup === true).map((s) => ({ ...s, warmup: false })));
          return (
            <section key={entry.id} className={`card ${styles.entry}`}>
              <div className={styles.entryName}>
                {nameOf(entry.exerciseId)}
                {entry.source === 'swap' && entry.originalExerciseId && (
                  <span className="muted small">
                    {' '}
                    {t('history.detail.swappedFrom', { name: plainName(entry.originalExerciseId) })}
                  </span>
                )}
              </div>
              {sets.length === 0 && warmups.length === 0 ? (
                <div className="muted">{t('history.detail.skipped')}</div>
              ) : (
                <>
                  {warmups.map((s, i) => (
                    <div key={`w${i}`} className={`${styles.setLine} muted`}>
                      {t('history.detail.warmupLine', {
                        kg: formatKg(s.weightKg, locale),
                        reps: s.reps,
                      })}
                    </div>
                  ))}
                  {sets.map((s, i) => (
                    <div key={i} className={styles.setLine}>
                      {t('history.detail.setLine', {
                        n: i + 1,
                        kg: formatKg(s.weightKg, locale),
                        reps: s.reps,
                      })}
                    </div>
                  ))}
                </>
              )}
              {entry.note && <div className="muted small">{entry.note}</div>}
            </section>
          );
        })}

        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-secondary spacer"
            onClick={() => navigate(`/workout/${session.id}`)}
          >
            {t('common.edit')}
          </button>
          <button type="button" className="btn btn-danger spacer" onClick={() => setConfirmOpen(true)}>
            {t('common.delete')}
          </button>
        </div>
      </div>
      <ConfirmSheet
        open={confirmOpen}
        title={t('history.delete.title')}
        message={t('history.delete.message')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={doDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
