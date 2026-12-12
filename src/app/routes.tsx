import { Navigate, Route, Routes } from 'react-router-dom';
import { ExerciseProgressScreen } from '../features/progress/ExerciseProgressScreen';
import { ProgressScreen } from '../features/progress/ProgressScreen';
import { HistoryScreen } from '../features/history/HistoryScreen';
import { SessionDetailScreen } from '../features/history/SessionDetailScreen';
import { ProgramDayScreen } from '../features/program/ProgramDayScreen';
import { ProgramScreen } from '../features/program/ProgramScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { TodayScreen } from '../features/workout/TodayScreen';
import { WorkoutScreen } from '../features/workout/WorkoutScreen';
import { AppLayout } from './AppLayout';

export function AppRoutes(): React.JSX.Element {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<TodayScreen />} />
        <Route path="/workout/:sessionId" element={<WorkoutScreen />} />
        <Route path="/program" element={<ProgramScreen />} />
        <Route path="/program/:dayKey" element={<ProgramDayScreen />} />
        <Route path="/progress" element={<ProgressScreen />} />
        <Route path="/progress/:exerciseId" element={<ExerciseProgressScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/history/:sessionId" element={<SessionDetailScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Route>
    </Routes>
  );
}
