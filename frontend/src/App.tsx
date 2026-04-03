import { useState, useEffect, useCallback } from 'react';
import TicketForm from './components/TicketForm';
import ResultPanel from './components/ResultPanel';
import TicketTable from './components/TicketTable';
import { analyzeTicket, fetchTickets } from './api';
import { Ticket } from './types';
import styles from './App.module.css';

export default function App() {
  const [result, setResult] = useState<Ticket | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);
    setTicketsError(null);
    try {
      const data = await fetchTickets();
      setTickets(data);
    } catch (err) {
      setTicketsError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function handleSubmit(message: string) {
    setAnalyzing(true);
    setAnalyzeError(null);
    setResult(null);
    try {
      const ticket = await analyzeTicket(message);
      setResult(ticket);
      await loadTickets();
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.logo}>
            <span className={styles.logoIcon}>🎫</span>
            <div>
              <h1 className={styles.logoTitle}>Ticket Triage</h1>
              <p className={styles.logoSub}>AI-powered support ticket classification</p>
            </div>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.topSection}>
          <section className={styles.formSection}>
            <h2 className={styles.sectionHeading}>Submit a Ticket</h2>
            <TicketForm onSubmit={handleSubmit} loading={analyzing} />

            {analyzeError && (
              <div className={styles.error}>
                ⚠ {analyzeError}
              </div>
            )}
          </section>

          <section className={styles.resultSection}>
            {result ? (
              <ResultPanel ticket={result} />
            ) : (
              <div className={styles.placeholder}>
                {analyzing ? (
                  <div className={styles.analyzing}>
                    <div className={styles.analyzeSpinner} />
                    <p>Analyzing ticket…</p>
                  </div>
                ) : (
                  <div className={styles.hint}>
                    <span className={styles.hintIcon}>🤖</span>
                    <p>Submit a ticket to see the AI analysis here.</p>
                    <p className={styles.hintSub}>
                      Try mentioning billing, technical, or account issues — or use words like
                      "urgent" or "security breach" to see the custom rules fire.
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <TicketTable
          tickets={tickets}
          loading={ticketsLoading}
          error={ticketsError}
        />
      </main>
    </div>
  );
}
