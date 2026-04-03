import React, { useState } from 'react';
import styles from './TicketForm.module.css';

interface Props {
  onSubmit: (message: string) => void;
  loading: boolean;
}

export default function TicketForm({ onSubmit, loading }: Props) {
  const [message, setMessage] = useState('');
  const MAX_LEN = 5000;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || loading) return;
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <label className={styles.label} htmlFor="ticket-input">
        Describe your issue
      </label>
      <textarea
        id="ticket-input"
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="e.g. I was charged twice on my last invoice and need a refund urgently..."
        rows={6}
        maxLength={MAX_LEN}
        disabled={loading}
      />
      <div className={styles.footer}>
        <span className={styles.charCount}>
          {message.length} / {MAX_LEN}
        </span>
        <button
          type="submit"
          className={styles.button}
          disabled={loading || message.trim().length === 0}
        >
          {loading ? (
            <span className={styles.spinner} aria-label="Analyzing…" />
          ) : (
            'Analyze Ticket'
          )}
        </button>
      </div>
    </form>
  );
}
