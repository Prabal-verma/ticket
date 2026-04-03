import { Ticket, PRIORITY_LABELS } from '../types';
import styles from './ResultPanel.module.css';

interface Props {
  ticket: Ticket;
}

const CATEGORY_ICONS: Record<string, string> = {
  Billing: '💳',
  Technical: '⚙️',
  Account: '👤',
  'Feature Request': '✨',
  Other: '📋',
};

export default function ResultPanel({ ticket }: Props) {
  const pClass = styles[`priority${ticket.priority}`];

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>Analysis Result</h2>
        <span className={styles.ticketId}>#{ticket.id}</span>
      </div>

      <div className={styles.grid}>
        <Stat
          label="Category"
          value={`${CATEGORY_ICONS[ticket.category] ?? '📋'} ${ticket.category}`}
          className={styles[`cat${ticket.category.replace(/\s+/g, '')}`]}
        />
        <Stat
          label="Priority"
          value={`${ticket.priority} — ${PRIORITY_LABELS[ticket.priority]}`}
          className={pClass}
        />
        <Stat
          label="Urgency"
          value={ticket.isUrgent ? '🔴 Urgent' : '🟢 Normal'}
          className={ticket.isUrgent ? styles.urgent : styles.normal}
        />
        <Stat
          label="Confidence"
          value={`${Math.round(ticket.confidence * 100)}%`}
          className={styles.confidence}
        >
          <div className={styles.confidenceBar}>
            <div
              className={styles.confidenceFill}
              style={{ width: `${Math.round(ticket.confidence * 100)}%` }}
            />
          </div>
        </Stat>
      </div>

      {ticket.keywords.length > 0 && (
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Matched Keywords</h3>
          <div className={styles.tags}>
            {ticket.keywords.map((kw) => (
              <span key={kw} className={styles.tag}>
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}

      {ticket.signals.length > 0 && (
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Signals</h3>
          <div className={styles.tags}>
            {ticket.signals.map((s) => (
              <span
                key={s}
                className={`${styles.tag} ${s === 'security_escalation' ? styles.securityTag : styles.signalTag}`}
              >
                {s.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  className,
  children,
}: {
  label: string;
  value: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={`${styles.statValue} ${className ?? ''}`}>{value}</span>
      {children}
    </div>
  );
}
