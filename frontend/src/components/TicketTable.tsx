import { Ticket, PRIORITY_LABELS } from '../types';
import styles from './TicketTable.module.css';

interface Props {
  tickets: Ticket[];
  loading: boolean;
  error: string | null;
}

const PRIORITY_CLASS: Record<string, string> = {
  P0: styles.p0,
  P1: styles.p1,
  P2: styles.p2,
  P3: styles.p3,
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function truncate(text: string, max = 80): string {
  return text.length > max ? text.slice(0, max) + '…' : text;
}

export default function TicketTable({ tickets, loading, error }: Props) {
  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <h2 className={styles.title}>Recent Tickets</h2>
        {loading && <span className={styles.refreshing}>Refreshing…</span>}
      </div>

      {error && (
        <div className={styles.error}>
          ⚠ Could not load tickets: {error}
        </div>
      )}

      {!error && tickets.length === 0 && !loading && (
        <div className={styles.empty}>
          No tickets yet. Submit one above to get started.
        </div>
      )}

      {tickets.length > 0 && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Message</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Urgent</th>
                <th>Confidence</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td className={styles.idCell}>{t.id}</td>
                  <td className={styles.messageCell} title={t.message}>
                    {truncate(t.message)}
                  </td>
                  <td>{t.category}</td>
                  <td>
                    <span className={`${styles.badge} ${PRIORITY_CLASS[t.priority]}`}>
                      {t.priority} {PRIORITY_LABELS[t.priority]}
                    </span>
                  </td>
                  <td className={t.isUrgent ? styles.urgentYes : styles.urgentNo}>
                    {t.isUrgent ? '🔴 Yes' : '—'}
                  </td>
                  <td>{Math.round(t.confidence * 100)}%</td>
                  <td className={styles.dateCell}>{formatDate(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
