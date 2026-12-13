import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { OapProvider } from './context/OapContext';
import { useOap } from './context/useOap';
import PublicLayout from './components/PublicLayout';
import PublicHome from './pages/public/PublicHome';
import PublicAbout from './pages/public/PublicAbout';
import PublicApply from './pages/public/PublicApply';
import PublicConfirmation from './pages/public/PublicConfirmation';
import LoginPage from './pages/auth/LoginPage';
import DormerLayout from './components/DormerLayout';
import DormerDashboard from './pages/dormer/DormerDashboard';
import DormerProfile from './pages/dormer/DormerProfile';
import DormerRoom from './pages/dormer/DormerRoom';
import DormerAttendance from './pages/dormer/DormerAttendance';
import DormerPassSlip from './pages/dormer/DormerPassSlip';
import DormerRenewal from './pages/dormer/DormerRenewal';
import DormerNotifications from './pages/dormer/DormerNotifications';
import DormerActivity from './pages/dormer/DormerActivity';
import DormerAssistance from './pages/dormer/DormerAssistance';
import AdminLayout from './components/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import StudentManagement from './pages/admin/StudentManagement';
import ApplicantManagement from './pages/admin/ApplicantManagement';
import ReviewApplication from './pages/admin/ReviewApplication';
import RoomBedManagement from './pages/admin/RoomBedManagement';
import OccupancyMonitoring from './pages/admin/OccupancyMonitoring';
import AttendanceMonitoring from './pages/admin/AttendanceMonitoring';
import PassSlipManagement from './pages/admin/PassSlipManagement';
import ResidentMonitoring from './pages/admin/ResidentMonitoring';
import RenewalManagement from './pages/admin/RenewalManagement';
import AnalyticsReports from './pages/admin/AnalyticsReports';
import UserManagement from './pages/admin/UserManagement';

function AdminOnlyRoute({ children }: { children: ReactNode }) {
  const { currentUser } = useOap();
  const isAdministrator =
    currentUser?.role === 'administrator' ||
    (currentUser?.role as string) === 'management';
  if (!isAdministrator) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <OapProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<PublicHome />} />
            <Route path="/about" element={<PublicAbout />} />
            <Route path="/apply" element={<PublicApply />} />
            <Route path="/apply/confirmation" element={<PublicConfirmation />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dormer" element={<DormerLayout />}>
            <Route index element={<Navigate to="/dormer/dashboard" replace />} />
            <Route path="dashboard" element={<DormerDashboard />} />
            <Route path="profile" element={<DormerProfile />} />
            <Route path="room" element={<DormerRoom />} />
            <Route path="attendance" element={<DormerAttendance />} />
            <Route path="pass-slips" element={<DormerPassSlip />} />
            <Route path="renewal" element={<DormerRenewal />} />
            <Route path="notifications" element={<DormerNotifications />} />
            <Route path="activity" element={<DormerActivity />} />
            <Route path="assistance" element={<DormerAssistance />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="students" element={<StudentManagement />} />
            <Route path="applicants" element={<ApplicantManagement />} />
            <Route path="applicants/:id" element={<ReviewApplication />} />
            <Route path="rooms" element={<RoomBedManagement />} />
            <Route path="occupancy" element={<OccupancyMonitoring />} />
            <Route path="attendance" element={<AttendanceMonitoring />} />
            <Route path="pass-slips" element={<PassSlipManagement />} />
            <Route path="monitoring" element={<ResidentMonitoring />} />
            <Route path="resident-monitoring" element={<Navigate to="/admin/monitoring" replace />} />
<Route path="renewals" element={<RenewalManagement />} />
            <Route path="analytics" element={<AnalyticsReports />} />
            <Route
              path="users"
              element={
                <AdminOnlyRoute>
                  <UserManagement />
                </AdminOnlyRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </OapProvider>
  );
}
