import { Link } from 'react-router-dom';

export function PageTitle({ eyebrow, title, description, action }) {
  return <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="title-action">{action}</div>}</div>;
}

export function Notice({ kind = 'success', children, onClose }) {
  if (!children) return null;
  return <div className={`alert portal-alert alert-${kind}`} role="alert">{children}{onClose && <button className="btn-close" onClick={onClose} aria-label="Dismiss" />}</div>;
}

export function Loading({ label = 'Loading your information…' }) {
  return <div className="loading-state"><span className="spinner-border spinner-border-sm" /> {label}</div>;
}

export function EmptyState({ icon = 'inbox', title, text, action }) {
  return <div className="empty-state"><span><i className={`bi bi-${icon}`} /></span><strong>{title}</strong><p>{text}</p>{action && <Link className="btn btn-primary" to={action.to}>{action.label}</Link>}</div>;
}

export function StatusBadge({ status }) {
  const label = status ? status[0].toUpperCase() + status.slice(1) : 'Unknown';
  return <span className={`status-badge status-${status || 'unknown'}`}><span />{label}</span>;
}

export function SectionHeading({ title, link, to }) {
  return <div className="section-heading"><h2>{title}</h2>{link && <Link to={to}>{link}<i className="bi bi-arrow-right" /></Link>}</div>;
}
