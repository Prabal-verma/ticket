import { dbInsert, dbSelectAll, TicketRow } from '../db';
import { analyze, AnalysisResult } from '../analyzers/ticketAnalyzer';

export interface Ticket {
  id: number;
  message: string;
  category: string;
  priority: string;
  isUrgent: boolean;
  confidence: number;
  keywords: string[];
  signals: string[];
  createdAt: string;
}

function rowToTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    message: row.message,
    category: row.category,
    priority: row.priority,
    isUrgent: row.is_urgent === 1,
    confidence: row.confidence,
    keywords: JSON.parse(row.keywords) as string[],
    signals: JSON.parse(row.signals) as string[],
    createdAt: row.created_at,
  };
}

export async function analyzeAndPersist(message: string): Promise<Ticket> {
  const result: AnalysisResult = analyze(message);
  const createdAt = new Date().toISOString();

  const id = await dbInsert(
    message,
    result.category,
    result.priority,
    result.isUrgent ? 1 : 0,
    result.confidence,
    JSON.stringify(result.keywords),
    JSON.stringify(result.signals),
    createdAt,
  );

  return {
    id,
    message,
    ...result,
    createdAt,
  };
}

export async function listTickets(): Promise<Ticket[]> {
  const rows = await dbSelectAll();
  return rows.map(rowToTicket);
}
