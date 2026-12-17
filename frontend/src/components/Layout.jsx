import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ChangePasswordModal from './ChangePasswordModal.jsx';

const ROLE_LABEL = { student: 'Student', supervisor: 'Supervisor', coordinator: 'Coordinator', admin: 'Admin' };

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">FC</span>
          <span>FYP Connect</span>
        </div>
        <div className="topbar-right">
          <span className={`role-chip role-${user.role}`}>{ROLE_LABEL[user.role]}</span>
          <span className="user-name">{user.name}</span>
          <button className="btn btn-ghost" onClick={() => setShowPasswordModal(true)}>
            Change password
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="container">{children}</main>
      {showPasswordModal && <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />}
    </div>
  );
}
