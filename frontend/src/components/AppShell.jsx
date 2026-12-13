import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDemoAdmin } from '../context/DemoAdminContext';

const studentLinks = [
  ['/dashboard', 'grid-1x2', 'Dashboard'],
  ['/profile', 'person-vcard', 'My Profile'],
  ['/records', 'journal-bookmark', 'Academic Records'],
  ['/attendance', 'calendar2-check', 'Attendance'],
  ['/notifications', 'bell', 'Notifications'],
  ['/registration-status', 'person-check', 'Registration Status'],
  ['/timetable', 'calendar-week', 'Timetable'],
  ['/settings', 'gear', 'Settings']
];
const adminLinks = [
  ['/admin/dashboard', 'grid-1x2', 'Overview'],
  ['/admin/students', 'people', 'Student directory'],
  ['/admin/approvals', 'person-check', 'Approvals'],
  ['/admin/academics', 'mortarboard', 'Academic records'],
  ['/admin/reports', 'graph-up-arrow', 'Reports & notices']
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const { demoAdmin, isDemoAdmin, endDemoSession } = useDemoAdmin();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const activeUser = isDemoAdmin ? demoAdmin : user;
  const isAdmin = isDemoAdmin || user?.role === 'admin';
  const links = isAdmin ? adminLinks : studentLinks;
  const logout = async () => {
    if (isDemoAdmin) {
      endDemoSession();
      navigate('/admin/login', { replace: true });
      return;
    }
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="portal-layout">
      {open && <button className="sidebar-backdrop" onClick={() => setOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <NavLink to={isAdmin ? '/admin/dashboard' : '/dashboard'} className="brand-lockup" onClick={() => setOpen(false)}>
          <span className="brand-icon"><i className="bi bi-mortarboard-fill" /></span>
          <span><small>{isAdmin ? 'ADMIN PORTAL' : 'STUDENT PORTAL'}</small></span>
        </NavLink>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {links.map(([to, icon, label]) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
              <i className={`bi bi-${icon}`} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon"><i className="bi bi-headset" /></span><strong>Need a hand?</strong><small>Contact the student services team.</small><a href="mailto:studentservices@example.edu">Get support <i className="bi bi-arrow-up-right" /></a></div>
          <button className="side-link logout-link" onClick={logout}><i className="bi bi-box-arrow-left" /><span>Logout</span></button>
        </div>
      </aside>
      <section className="main-column">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setOpen(true)} aria-label="Open navigation"><i className="bi bi-list" /></button>
          <div className="breadcrumb-label">Student services <span>/</span> <strong>{isAdmin ? 'Administration' : 'My workspace'}</strong></div>
          <div className="topbar-user">
            <div className="topbar-avatar">{(activeUser?.name || (isAdmin ? 'Admin' : activeUser?.email) || 'S').slice(0, 1).toUpperCase()}</div>
            <div className="topbar-user-copy"><strong>{activeUser?.name || (isAdmin ? 'Administrator' : activeUser?.email)}</strong><small>{isAdmin ? 'Portal administrator' : 'Student account'}</small></div>
            <i className="bi bi-chevron-down user-chevron" />
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
        <footer className="page-footer"><span>© {new Date().getFullYear()} SRKR Engineering College</span><span>Student services <b>·</b> Privacy <b>·</b> Help center</span></footer>
      </section>
    </div>
  );
}
