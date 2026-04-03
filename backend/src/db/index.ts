import path from 'path';
import fs from 'fs';
import initSqlJs, { Database } from 'sql.js';

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/tickets.db');

let db: Database | null = null;
let sqlJs: Awaited<ReturnType<typeof initSqlJs>> | null = null;

function ensureDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function saveDb(): void {
  if (!db) return;
  ensureDir(DB_PATH);
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

export async function getDb(): Promise<Database> {
  if (db) return db;

  if (!sqlJs) {
    sqlJs = await initSqlJs();
  }

  ensureDir(DB_PATH);

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new sqlJs.Database(fileBuffer);
  } else {
    db = new sqlJs.Database();
  }

  return db;
}

export async function initDb(): Promise<void> {
  const database = await getDb();

  database.run(`
    CREATE TABLE IF NOT EXISTS tickets (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      message     TEXT    NOT NULL,
      category    TEXT    NOT NULL,
      priority    TEXT    NOT NULL,
      is_urgent   INTEGER NOT NULL DEFAULT 0,
      confidence  REAL    NOT NULL,
      keywords    TEXT    NOT NULL DEFAULT '[]',
      signals     TEXT    NOT NULL DEFAULT '[]',
      created_at  TEXT    NOT NULL
    );
  `);

  saveDb();
  console.log('Database initialized at', DB_PATH);
}

export interface TicketRow {
  id: number;
  message: string;
  category: string;
  priority: string;
  is_urgent: number;
  confidence: number;
  keywords: string;
  signals: string;
  created_at: string;
}

function rowsFromResult(
  result: ReturnType<Database['exec']>,
): Record<string, unknown>[] {
  if (!result || result.length === 0) return [];
  const { columns, values } = result[0];
  return values.map((row) => {
    const obj: Record<string, unknown> = {};
    columns.forEach((col, i) => {
      obj[col] = row[i];
    });
    return obj;
  });
}

export async function dbInsert(
  message: string,
  category: string,
  priority: string,
  isUrgent: number,
  confidence: number,
  keywords: string,
  signals: string,
  createdAt: string,
): Promise<number> {
  const database = await getDb();

  database.run(
    `INSERT INTO tickets (message, category, priority, is_urgent, confidence, keywords, signals, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [message, category, priority, isUrgent, confidence, keywords, signals, createdAt],
  );

  const result = database.exec('SELECT last_insert_rowid() as id');
  saveDb();

  const rows = rowsFromResult(result);
  return rows[0]?.id as number;
}

export async function dbSelectAll(): Promise<TicketRow[]> {
  const database = await getDb();
  const result = database.exec('SELECT * FROM tickets ORDER BY created_at DESC');
  return rowsFromResult(result) as unknown as TicketRow[];
}
