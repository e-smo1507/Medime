import { Link } from 'react-router-dom';

export default function Logo({ size = 36, light = false, to = '/', wordmark = true }) {
  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="MediMe"
      className="logo-mark"
    >
      <rect width="64" height="64" rx="18" fill={light ? '#f6f1e4' : '#0e6b5c'} />
      <path
        d="M12 34h11l5-14 7 27 6-19 4 6h7"
        fill="none"
        stroke={light ? '#0e6b5c' : '#f6f1e4'}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="17" r="5" fill="#ef6a4c" />
    </svg>
  );

  const content = (
    <>
      {mark}
      {wordmark && (
        <span className={`logo-word ${light ? 'logo-word-light' : ''}`}>
          Medi<span className="logo-me">Me</span>
        </span>
      )}
    </>
  );

  if (!to) return <span className="logo">{content}</span>;
  return (
    <Link to={to} className="logo" aria-label="MediMe home">
      {content}
    </Link>
  );
}
