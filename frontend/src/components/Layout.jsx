import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext.jsx';
import ChangePasswordModal from './ChangePasswordModal.jsx';

const ROLE_LABEL = { student: 'Student', supervisor: 'Supervisor', coordinator: 'Coordinator', admin: 'Admin' };

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  return (
    <div className="app">
      <motion.header
        className="topbar"
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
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
      </motion.header>
      <AnimatePresence mode="wait">
        <motion.main
          key={location.pathname}
          className="container"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.main>
      </AnimatePresence>
      <AnimatePresence>
        {showPasswordModal && <ChangePasswordModal key="pwd-modal" onClose={() => setShowPasswordModal(false)} />}
      </AnimatePresence>
    </div>
  );
}
