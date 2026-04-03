# AI-Powered Support Ticket Triage

A full-stack application that classifies support tickets using local NLP heuristics — no external AI APIs.

---

## Quick Start (Docker)

```bash
docker-compose up --build
```

| Service  | URL                        |
|----------|---------------------------|
| Frontend | http://localhost:3000      |
| Backend  | http://localhost:3001      |
| Health   | http://localhost:3001/health |

Ticket data is persisted in a named Docker volume (`sqlite_data`) so it survives container restarts.

---

## Local Development (without Docker)

### Backend

```bash
cd backend
npm install
npm run dev      # ts-node, starts on :3001
```

### Frontend

```bash
cd frontend
npm install
npm run dev      # Vite, starts on :3000 (proxies /tickets → :3001)
```

### Run Tests

```bash
cd backend
npm test         # Jest + ts-jest, with coverage
```

---

## API Reference

### `POST /tickets/analyze`

Accepts a ticket message, runs NLP analysis, persists to DB, and returns the full result.

**Request body:**
```json
{ "message": "I was charged twice and need a refund urgently." }
```

**Response (201):**
```json
{
  "id": 1,
  "message": "I was charged twice and need a refund urgently.",
  "category": "Billing",
  "priority": "P1",
  "isUrgent": true,
  "confidence": 0.89,
  "keywords": ["charged", "refund", "urgent"],
  "signals": ["urgency_detected", "medium_keyword_density", "category_boost_billing"],
  "createdAt": "2026-04-03T10:00:00.000Z"
}
```

### `GET /tickets`

Returns all previously analyzed tickets, latest first.

---

## Architecture

```
ticket/
├── backend/
│   ├── src/
│   │   ├── config/keywords.ts          # All NLP keyword rules (config-driven)
│   │   ├── analyzers/ticketAnalyzer.ts # Pure NLP logic — no I/O, fully testable
│   │   ├── services/ticketService.ts   # Calls analyzer + DB
│   │   ├── controllers/ticketController.ts # HTTP validation + response shaping
│   │   ├── routes/tickets.ts           # Express route wiring
│   │   ├── db/index.ts                 # sql.js SQLite layer
│   │   └── app.ts                      # Express entry point
│   └── tests/
│       └── ticketAnalyzer.test.ts      # 22 Jest unit tests
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── TicketForm.tsx          # Textarea + submit, loading state
│   │   │   ├── ResultPanel.tsx         # Displays analysis result with visuals
│   │   │   └── TicketTable.tsx         # Paginated ticket history table
│   │   ├── App.tsx                     # Top-level state management
│   │   └── api.ts                      # fetch() wrappers
│   └── nginx.conf                      # Reverse-proxies /tickets to backend
├── docker-compose.yml
└── README.md
```

### Request Flow

```
Browser
  └─► POST /tickets/analyze
        └─► ticketController  (validates input)
              └─► ticketService  (orchestrates)
                    ├─► ticketAnalyzer  (pure NLP — returns result)
                    └─► db/index.ts     (persists to SQLite via sql.js)
```

---

## NLP Classifier Logic

Classification is entirely **keyword-based and config-driven** — all rules live in `backend/src/config/keywords.ts` and can be edited without touching business logic.

### Category Detection

Each category (`Billing`, `Technical`, `Account`, `Feature Request`, `Other`) has a list of weighted keyword phrases. For each category, the analyzer sums the weights of all matching phrases in the normalized message text. The category with the highest total score wins (ties fall to `Other`).

### Priority Scoring

| Signal                         | Priority |
|-------------------------------|----------|
| Security keyword detected      | **P0** (custom rule, see below) |
| Urgency + score ≥ 5            | **P0**   |
| Urgency + score ≥ 1            | **P1**   |
| Non-urgent + score ≥ 6         | **P1**   |
| Non-urgent + score ≥ 3         | **P2**   |
| Non-urgent + score < 3         | **P3**   |

`Billing` and `Technical` categories receive a +1 score boost because they are inherently higher-impact than feature requests.

### Urgency Detection

A predefined list of urgency phrases (`urgent`, `asap`, `immediately`, `down`, `outage`, `critical`, `production`, `data loss`, etc.) is checked against the normalized message. Any match sets `isUrgent = true`.

### Confidence Score

```
confidence = topCategoryScore / sum(allCategoryScores)
```

A message that strongly matches one category returns a confidence close to 1.0. An ambiguous message with spread signals returns a lower score.

---

## Custom Rule: Security Auto-Escalation (P0)

**Any ticket containing a security-related term is automatically assigned P0**, regardless of all other signals.

**Trigger keywords** include: `hack`, `hacked`, `breach`, `data breach`, `vulnerability`, `security`, `unauthorized`, `phishing`, `stolen`, `compromised`, `exploit`, `malware`, `ransomware`, `suspicious login`, `account takeover`, `leaked`, and more.

**Why this rule exists:**

Security incidents (account compromises, data breaches, phishing campaigns) carry outsized risk — reputational, legal, and financial. A 15-minute delay because a ticket was scored as P2 could mean thousands of additional users affected. This rule ensures security reports bypass the standard priority queue entirely and reach a human immediately, regardless of how the rest of the message is phrased.

The affected ticket surfaces a `security_escalation` signal in both the API response and the UI, making it visually distinct from other P0 tickets.

**Demo:** Submit a ticket with text like:  
> *"I think my account was hacked and my credentials may have been compromised."*  
The result will be `P0` with `security_escalation` signal visible in the result panel.

---

## Test Results

```
PASS tests/ticketAnalyzer.test.ts (22 tests)

  ticketAnalyzer – category classification     5/5  ✓
  ticketAnalyzer – urgency detection           3/3  ✓
  ticketAnalyzer – custom security rule        5/5  ✓
  ticketAnalyzer – priority scoring            2/2  ✓
  ticketAnalyzer – confidence score            2/2  ✓
  ticketAnalyzer – edge cases                  5/5  ✓

Coverage:
  analyzers/ticketAnalyzer.ts   98.9% stmts  100% branch  100% funcs
  config/keywords.ts            100%  stmts  100% branch  100% funcs
```

---

## Design Decisions & Trade-offs

### Why sql.js instead of better-sqlite3?

`better-sqlite3` compiles a native Node addon and requires a C++ toolchain. `sql.js` compiles SQLite to WebAssembly — zero native dependencies, works everywhere Node runs, including Alpine Docker images without build tools. The trade-off is slightly higher memory usage (the entire DB is loaded into a WASM heap) and async initialization, but for this scale it is negligible.

### Why a single `tickets` table?

The data model is intentionally flat. Keywords and signals are stored as JSON strings because they are always read/written together with the ticket row — there's no use case that requires querying individual keyword values. A relational `keywords` table would add joins without benefit at this scale.

### Why config-driven keyword rules?

All classification logic is expressed as data (`config/keywords.ts`), not code. Adding a new category, changing keyword weights, or extending urgency phrases requires no changes to the analyzer or service layers. This makes the system easy to tune without risk of breaking tests.

### Why no external NLP library (e.g., natural, compromise)?

The assignment requires no external AI APIs and the classification task is well-defined. A simple weighted-keyword scan is faster, more determinable, easier to unit-test, and fully self-contained. A library like `natural` would add TF-IDF or stemming, which would improve recall slightly but at the cost of opacity and additional dependencies.

---

## Reflection

### What went well

- Separation of concerns worked cleanly — the analyzer has zero I/O dependencies, making it trivially testable. All 22 unit tests run in under 3 seconds.
- The config-driven approach means adding a new category or rule is a one-line data change.
- `sql.js` eliminated the native-compilation problem entirely while keeping a real SQLite interface.

### Limitations

- **Keyword matching is order-agnostic**: "not working" is treated the same as "working not". Phrase-aware matching (n-gram windows) would improve accuracy.
- **No stemming or lemmatization**: "payment", "paid", and "paying" are treated as different tokens. Adding a stemmer would increase recall for billing-related tickets.
- **Confidence score is crude**: It's the fraction of total keyword weight attributable to the winning category. It doesn't account for message length or keyword co-occurrence.
- **Single-label classification**: A ticket about a billing error causing a technical outage is forced into one category. Multi-label scoring would be more realistic.
- **sql.js persistence**: The entire DB is loaded into memory on startup and written to disk on every write. For high write throughput this would be a bottleneck; switching to `better-sqlite3` (with a proper build environment) or PostgreSQL would be the right move.

### What I would improve with more time

1. **Stemming / lemmatization** via the `natural` library to improve keyword recall without growing the keyword lists.
2. **Weighted phrase proximity**: Score higher when urgency words appear near category words in the same sentence.
3. **Pagination** on the `GET /tickets` endpoint and the frontend table.
4. **Multi-label output**: Return secondary category matches above a threshold.
5. **Audit log / soft delete**: Tickets should be immutable; re-analysis should create a new version.
6. **Authentication**: In a real system, ticket submission would be gated behind a user session.
