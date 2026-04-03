import { Ticket } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '';

export async function analyzeTicket(message: string): Promise<Ticket> {
  const res = await fetch(`${BASE_URL}/tickets/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }

  return res.json() as Promise<Ticket>;
}

export async function fetchTickets(): Promise<Ticket[]> {
  const res = await fetch(`${BASE_URL}/tickets`);

  if (!res.ok) {
    throw new Error(`Failed to fetch tickets: ${res.status}`);
  }

  return res.json() as Promise<Ticket[]>;
}
