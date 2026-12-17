import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';
import SupervisorDashboard from './pages/supervisor/SupervisorDashboard.jsx';
import CoordinatorDashboard from './pages/coordinator/CoordinatorDashboard.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';

export const homeFor = (role) =>
  ({ student: '/student', supervisor: '/supervisor', coordinator: '/coordinator', admin: '/admin' }[role] || '/login');

// Only lets users with the right role open a page
function Protected({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center muted">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/student" element={<Protected role="student"><StudentDashboard /></Protected>} />
      <Route path="/supervisor" element={<Protected role="supervisor"><SupervisorDashboard /></Protected>} />
      <Route path="/coordinator" element={<Protected role="coordinator"><CoordinatorDashboard /></Protected>} />
      <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
      <Route path="*" element={<Navigate to={user ? homeFor(user.role) : '/login'} replace />} />
    </Routes>
  );
}
