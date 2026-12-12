import { Outlet } from 'react-router-dom';
import { ToastHost } from '../components/ui/ToastHost';
import { BackupReminder } from './BackupReminder';
import { BottomNav } from './BottomNav';
import { InstallHint } from './InstallHint';
import { UpdatePrompt } from './UpdatePrompt';
import styles from './AppLayout.module.css';

export function AppLayout(): React.JSX.Element {
  return (
    <>
      <main>
        <BackupReminder />
        <Outlet />
      </main>
      <div className={styles.floating}>
        <UpdatePrompt />
        <InstallHint />
      </div>
      <BottomNav />
      <ToastHost />
    </>
  );
}
