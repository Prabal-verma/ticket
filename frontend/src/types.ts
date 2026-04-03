export interface Ticket {
  id: number;
  message: string;
  category: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  isUrgent: boolean;
  confidence: number;
  keywords: string[];
  signals: string[];
  createdAt: string;
}

export const PRIORITY_LABELS: Record<string, string> = {
  P0: 'Critical',
  P1: 'High',
  P2: 'Medium',
  P3: 'Low',
};
