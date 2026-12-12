import { useEffect, useRef, useState } from 'react';
import {
  getStorageStatus,
  requestPersistentStorage,
  useRepoQuery,
  useRepository,
} from '../../data';
import type { StorageStatus } from '../../data';
import { migrateBackup } from '../../data/backup';
import { todayLocal } from '../../domain/dates';
import { formatDate, formatKg, formatNumber, normalizeForSearch } from '../../domain/format';
import { repoErrorText, useLocale, useT } from '../../i18n';
import type { Locale } from '../../i18n';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { PageHeader } from '../../components/ui/PageHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { toast } from '../../components/ui/toast';
import { deliverBackup, readJsonFile } from './backupFile';
import styles from './settings.module.css';

const REST_MIN = 30;
const REST_MAX = 600;
const REST_STEP = 15;
const INCREMENTS = [1, 1.25, 2.5, 5] as const;

interface PendingImport {
  raw: unknown;
  exercises: number;
  sessions: number;
}

export function SettingsScreen(): React.JSX.Element {
  const { t, locale } = useT();
  const { setLocale } = useLocale();
  const repo = useRepository();
  const { data: settings } = useRepoQuery((r) => r.getSettings(), []);
  const fileRef = useRef<HTMLInputElement>(null);

  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0);
  const [wipeText, setWipeText] = useState('');

  useEffect(() => {
    let alive = true;
    getStorageStatus()
      .then((s) => alive && setStorage(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  async function onExport() {
    try {
      const file = await repo.exportAll();
      const outcome = await deliverBackup(file, t('settings.backup.shareTitle'));
      if (outcome === 'cancelled') return;
      await repo.updateSettings({ lastExportAt: new Date().toISOString() });
      toast(t('settings.backup.exported'), { kind: 'success' });
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  }

  async function onFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await readJsonFile(file);
      const parsed = migrateBackup(raw);
      setPending({
        raw,
        exercises: parsed.data.exercises.filter((x) => !x.deletedAt).length,
        sessions: parsed.data.sessions.filter((x) => !x.deletedAt).length,
      });
    } catch {
      toast(t('settings.backup.invalid'), { kind: 'error' });
    }
  }

  async function confirmImport() {
    const p = pending;
    setPending(null);
    if (!p) return;
    try {
      await repo.importAll(p.raw);
      toast(t('settings.backup.imported'), { kind: 'success' });
    } catch (e) {
      const invalid = e instanceof Error && 'code' in e && (e as { code?: string }).code === 'INVALID_BACKUP';
      toast(invalid ? t('settings.backup.invalid') : repoErrorText(t, e), { kind: 'error' });
    }
  }

  async function requestStorage() {
    await requestPersistentStorage().catch(() => false);
    setStorage(await getStorageStatus());
  }

  async function doReset() {
    setResetOpen(false);
    try {
      await repo.resetProgramToSeed();
      toast(t('settings.program.resetDone'), { kind: 'success' });
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  }

  async function doWipe() {
    setWipeStep(0);
    setWipeText('');
    try {
      await repo.wipeAll();
      toast(t('settings.danger.wipeDone'), { kind: 'success' });
    } catch (e) {
      toast(repoErrorText(t, e), { kind: 'error' });
    }
  }

  const restSeconds = settings?.restSeconds ?? 120;
  const setRest = (v: number) =>
    void repo.updateSettings({ restSeconds: Math.min(REST_MAX, Math.max(REST_MIN, v)) });

  const wipeWord = t('settings.wipeWord');
  const wipeMatches = normalizeForSearch(wipeText) === normalizeForSearch(wipeWord);

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <div className="screen stack">
        <section className={`card ${styles.section}`}>
          <h2 className={styles.sectionTitle}>{t('settings.language.title')}</h2>
          <SegmentedControl<Locale>
            ariaLabel={t('settings.language.title')}
            value={locale}
            onChange={(v) => void setLocale(v)}
            options={[
              { value: 'tr', label: t('settings.language.tr') },
              { value: 'en', label: t('settings.language.en') },
            ]}
          />
        </section>

        <section className={`card ${styles.section}`}>
          <h2 className={styles.sectionTitle}>{t('settings.backup.title')}</h2>
          {settings?.lastExportAt ? (
            <div>
              {t('settings.backup.last', {
                date: formatDate(todayLocal(new Date(settings.lastExportAt)), locale),
              })}
            </div>
          ) : settings ? (
            <div>
              <span className="badge badge-warning">{t('settings.backup.never')}</span>
            </div>
          ) : null}
          <button type="button" className="btn btn-primary btn-block" onClick={() => void onExport()}>
            {t('settings.backup.export')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => fileRef.current?.click()}
          >
            {t('settings.backup.import')}
          </button>
          <input
            ref={fileRef}
            className={styles.hidden}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void onFileChosen(e)}
          />
        </section>

        <section className={`card ${styles.section}`}>
          <h2 className={styles.sectionTitle}>{t('settings.storage.title')}</h2>
          {!storage && <div className={styles.skeleton} aria-hidden="true" />}
          {storage?.supported && (
            <div>
              {t('settings.storage.persistent', {
                state: t(storage.persisted ? 'settings.storage.on' : 'settings.storage.off'),
              })}
            </div>
          )}
          {storage && storage.usageBytes !== null && (
            <div>
              {t('settings.storage.usage', {
                value: formatNumber(storage.usageBytes / (1024 * 1024), locale, 1),
              })}
            </div>
          )}
          {storage?.supported && !storage.persisted && (
            <button type="button" className="btn btn-secondary btn-block" onClick={() => void requestStorage()}>
              {t('settings.storage.request')}
            </button>
          )}
          {storage && !storage.supported && <div>{t('settings.storage.unsupported')}</div>}
          <div className="muted small">{t('settings.storage.note')}</div>
        </section>

        <section className={`card ${styles.section}`}>
          <h2 className={styles.sectionTitle}>{t('settings.workout.title')}</h2>
          <div>{t('settings.workout.increment')}</div>
          <SegmentedControl<string>
            ariaLabel={t('settings.workout.increment')}
            value={String(settings?.weightIncrementKg ?? 2.5)}
            onChange={(v) => void repo.updateSettings({ weightIncrementKg: Number(v) })}
            options={INCREMENTS.map((v) => ({
              value: String(v),
              label: formatKg(v, locale),
            }))}
          />
          <div>{t('settings.rest.label')}</div>
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label={t('settings.rest.decrease')}
              disabled={restSeconds <= REST_MIN}
              onClick={() => setRest(restSeconds - REST_STEP)}
            >
              −
            </button>
            <div className="spacer" style={{ textAlign: 'center', fontWeight: 600 }}>
              {t('settings.rest.value', { value: formatNumber(restSeconds, locale, 0) })}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label={t('settings.rest.increase')}
              disabled={restSeconds >= REST_MAX}
              onClick={() => setRest(restSeconds + REST_STEP)}
            >
              +
            </button>
          </div>
        </section>

        <section className={`card ${styles.section}`}>
          <h2 className={styles.sectionTitle}>{t('settings.program.title')}</h2>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setResetOpen(true)}>
            {t('settings.program.reset')}
          </button>
        </section>

        <section className={`card ${styles.section} ${styles.dangerCard}`}>
          <h2 className={styles.sectionTitle}>{t('settings.danger.title')}</h2>
          <button type="button" className="btn btn-danger btn-block" onClick={() => setWipeStep(1)}>
            {t('settings.danger.wipe')}
          </button>
        </section>

        <div className={`muted small ${styles.version}`}>
          {t('settings.version', { version: __APP_VERSION__ })}
        </div>
      </div>

      <ConfirmSheet
        open={pending !== null}
        title={t('settings.backup.confirmTitle')}
        message={
          pending
            ? `${t('settings.backup.confirmMessage')} ${t('settings.backup.counts', {
                exercises: t('common.exerciseCount', { count: pending.exercises }),
                sessions: t('settings.backup.sessionCount', { count: pending.sessions }),
              })}`
            : undefined
        }
        confirmLabel={t('settings.backup.replace')}
        destructive
        onConfirm={() => void confirmImport()}
        onCancel={() => setPending(null)}
      />
      <ConfirmSheet
        open={resetOpen}
        title={t('settings.program.resetTitle')}
        message={t('settings.program.resetMessage')}
        confirmLabel={t('settings.program.resetConfirm')}
        destructive
        onConfirm={() => void doReset()}
        onCancel={() => setResetOpen(false)}
      />
      <ConfirmSheet
        open={wipeStep === 1}
        title={t('settings.danger.wipeTitle')}
        message={t('settings.danger.wipeMessage')}
        confirmLabel={t('settings.danger.wipeContinue')}
        destructive
        onConfirm={() => setWipeStep(2)}
        onCancel={() => setWipeStep(0)}
      />
      <BottomSheet
        open={wipeStep === 2}
        title={t('settings.danger.wipeFinalTitle')}
        onClose={() => {
          setWipeStep(0);
          setWipeText('');
        }}
      >
        <div className="stack">
          <div>{t('settings.danger.wipeFinalMessage', { word: wipeWord })}</div>
          <input
            className="input"
            value={wipeText}
            autoCapitalize="characters"
            autoCorrect="off"
            onChange={(e) => setWipeText(e.target.value)}
            aria-label={wipeWord}
          />
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary spacer"
              onClick={() => {
                setWipeStep(0);
                setWipeText('');
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger spacer"
              disabled={!wipeMatches}
              onClick={() => void doWipe()}
            >
              {t('settings.danger.wipeConfirm')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
