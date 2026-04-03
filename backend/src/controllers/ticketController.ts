import { Request, Response } from 'express';
import { analyzeAndPersist, listTickets } from '../services/ticketService';

export async function analyzeTicket(req: Request, res: Response): Promise<void> {
  const { message } = req.body as { message?: unknown };

  if (typeof message !== 'string' || message.trim().length === 0) {
    res.status(400).json({ error: 'message must be a non-empty string' });
    return;
  }

  if (message.length > 5000) {
    res.status(400).json({ error: 'message must not exceed 5000 characters' });
    return;
  }

  try {
    const ticket = await analyzeAndPersist(message.trim());
    res.status(201).json(ticket);
  } catch (err) {
    console.error('analyzeTicket error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

export async function getTickets(_req: Request, res: Response): Promise<void> {
  try {
    const tickets = await listTickets();
    res.json(tickets);
  } catch (err) {
    console.error('getTickets error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
