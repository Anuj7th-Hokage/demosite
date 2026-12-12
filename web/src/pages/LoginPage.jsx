import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, ChevronDown, Lock, RotateCcw, User, Users } from 'lucide-react';
import seedData from '@shared/msphc-seed.json';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { normalizeUserRole } from '../config/rolePermissions';
import './LoginPage.css';

const DEMO_ROLES = {
  'Regional User': 'Regional User',
  'HQ User': 'HQ User',
};

/** One demo account per system role (Regional User + HQ User). */
const DEMO_ACCOUNTS = (() => {
  const byRole = new Map();
  for (const account of seedData.users || []) {
    const role = normalizeUserRole(account);
    if ((role === 'Regional User' || role === 'HQ User') && !byRole.has(role)) {
      byRole.set(role, account);
    }
  }
  return ['Regional User', 'HQ User'].map((role) => byRole.get(role)).filter(Boolean);
})();

export default function LoginPage() {
  const { login } = useAuth();
  const { resetToSeed } = useData();
  const navigate = useNavigate();
  const submitRef = useRef(null);

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showAccounts, setShowAccounts] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');
    const result = login(userId, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate('/', { replace: true });
  };

  const handleQuickFill = (account) => {
    setUserId(account.user_id);
    setPassword(account.password);
    setError('');
    setShowAccounts(false);
    submitRef.current?.focus();
  };

  const handleReset = () => {
    resetToSeed();
    setResetMessage('Demo data reset.');
  };

  return (
    <main className="login-page">
      <div className="login-frame">
        <header className="login-brand">
          <span className="login-brand-mark">
            <Building2 size={23} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <p className="login-brand-name">MSPHC Project Monitoring</p>
            <p className="login-brand-description">Maharashtra State Police Housing &amp; Welfare Corporation Ltd.</p>
          </div>
        </header>

        <section className="login-card" aria-labelledby="login-heading">
          <div className="login-intro">
            <h1 id="login-heading">Sign in</h1>
            <p>Enter your assigned User ID and password.</p>
          </div>

          {error && (
            <div role="alert" className="login-alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="login-user-id">User ID</label>
              <div className="login-input">
                <User size={17} strokeWidth={1.8} aria-hidden="true" />
                <input
                  id="login-user-id"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                  placeholder="e.g. regional.pune"
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-input">
                <Lock size={17} strokeWidth={1.8} aria-hidden="true" />
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter password"
                />
              </div>
            </div>

            <button type="submit" className="login-submit" ref={submitRef}>
              Sign in
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>

          <div className="login-demo">
            <button
              type="button"
              onClick={() => setShowAccounts((previous) => !previous)}
              className="login-demo-toggle"
              aria-expanded={showAccounts}
              aria-controls="login-demo-accounts"
            >
              <Users size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Demo accounts</span>
              <ChevronDown className="login-demo-chevron" size={17} aria-hidden="true" />
            </button>

            <div id="login-demo-accounts" className="login-demo-panel" hidden={!showAccounts}>
              <p className="login-demo-instruction">Choose an account to fill the sign-in form.</p>
              <ul className="login-demo-list">
                {DEMO_ACCOUNTS.map((account) => {
                  const role = normalizeUserRole(account);
                  return (
                    <li key={account.user_id}>
                      <button type="button" onClick={() => handleQuickFill(account)} className="login-demo-account">
                        <span className="login-demo-user">
                          <strong>{account.full_name}</strong>
                          <span>{account.user_id}</span>
                        </span>
                        <span className="login-demo-role">{DEMO_ROLES[role] || role}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <footer className="login-footer">
          <span>Offline demo</span>
          <button type="button" onClick={handleReset} className="login-reset">
            <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
            Reset demo data
          </button>
        </footer>
        <p className="login-reset-feedback" role="status">{resetMessage}</p>
      </div>
    </main>
  );
}
