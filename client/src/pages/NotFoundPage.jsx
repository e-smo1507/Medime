import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Logo from '../components/Logo.jsx';

export default function NotFoundPage() {
  return (
    <div className="notfound-page">
      <Logo size={40} />
      <div className="notfound-card">
        <span className="notfound-icon">
          <Compass size={28} aria-hidden="true" />
        </span>
        <p className="notfound-code">404</p>
        <h1>This page has wandered off.</h1>
        <p>The link may be old, or the page may have moved. Your health timeline is safe.</p>
        <div className="notfound-actions">
          <Link to="/" className="btn btn-primary">
            Back to home
          </Link>
          <Link to="/app" className="btn btn-secondary">
            Open dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
