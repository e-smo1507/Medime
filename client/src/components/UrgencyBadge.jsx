import { Siren, Clock3, CalendarDays, Leaf } from 'lucide-react';
import { URGENCY_META } from '../config.js';

const ICONS = {
  emergency: Siren,
  urgent: Clock3,
  routine: CalendarDays,
  self_care: Leaf,
};

export default function UrgencyBadge({ urgency = 'routine', size = 'md' }) {
  const meta = URGENCY_META[urgency] || URGENCY_META.routine;
  const Icon = ICONS[urgency] || CalendarDays;
  return (
    <span className={`urgency-badge urgency-${urgency} urgency-${size}`}>
      <Icon size={size === 'sm' ? 13 : 15} strokeWidth={2.2} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
