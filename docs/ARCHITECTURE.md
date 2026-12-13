# Architecture

```mermaid
flowchart LR
  UI[React and Vite 5174] -->|/api| API[Express 3001]
  API --> DB[(MongoDB datadoctor_ai)]
  API --> Files[Private local files]
  API -->|Authenticated JSON| ML[FastAPI 8001]
  API --> Queue[Single worker queue]
  Queue --> Worker[Python subprocess]
  API -->|Question and summary| Ollama[Local Ollama 11434]
```

Startup runs the client, API and ML service together. The browser uses same-origin requests via the Vite proxy. Express connects to the dedicated database before listening. The readiness endpoint checks the database and internal service.

## Trust and ownership

Express hashes passwords with bcrypt cost 12. An eight-hour signed token in a strict SameSite HttpOnly cookie identifies a revocable MongoDB session. Mutations require a matching origin and, after login, a session CSRF token. The API checks project ownership before reading child records. Private files live in project directories under private-data with random names. The ML API checks a separate shared secret. The client only receives authorized downloads.

## Data lifecycle

1. Multer writes to a private UUID. FastAPI scans that file and builds a bounded working copy for all supported formats. Express retains the original bytes. MongoDB holds metadata, summary and an ordered list of cleaning choices.
2. Preview replays operations against unmodified working values. Approval and undo use a revision check and record new history. Undo removes the latest active operation.
3. Training reads the uncleaned working table from disk. The worker emits progress after each fitted validation fold. One active child runs at a time. The queue allows eight waiting jobs. CPU soft limit is 100 seconds. Wall limit is configurable from 10 to 120 seconds. RSS checks rely on OS access.
4. Finalization locks one candidate. The ML service refits it on the training partition and evaluates the reserved rows. The server stores compressed joblib bytes privately and associates them with the experiment.
5. Prediction loads the server-owned artifact. Export packages source data, current descriptive repairs, experiment configuration, scores, scripts and the selected artifact. Deleting a project requires its name and removes associated files and records.

See [limitations](KNOWN_LIMITATIONS.md) for failure and concurrency boundaries.

## Studio

The React shell shares navigation, theme, mode and service checks. Coral navigation, cream surfaces, ink borders and high-contrast treatment cards follow the checkup design. A 264 px sidebar collapses to 72 px or becomes a drawer. Upload guidance expands on request. Stage and Recharts bundles load on demand. Theme, mode, last stage and action checkmarks are local browser preferences. Project content stays in MongoDB and private files. Copilot chat lasts until the project unmounts or the user clears it.

The supervisor preflights all three loopback ports, launches each service in its own process group and listens on a checkout-local mode 0600 Unix socket. The stop client requests shutdown from that supervisor. Only its child groups receive SIGTERM. Playwright has separate ports and a separate control socket. External MongoDB and Ollama are never children.

## Why these boundaries work

React keeps the same interactive table, upload and navigation components across views. Express shares JavaScript request shapes with the client and concentrates account and file permissions in one process. MongoDB documents suit variable profile and experiment structures. An indexed owner field narrows project listings. Project IDs link histories, jobs and artifacts. Large byte streams stay outside the database. Python isolates pandas and scikit-learn from the browser and Node runtime.

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Express
  participant D as MongoDB
  participant F as Private disk
  participant P as FastAPI
  U->>A: Login on same origin
  A->>D: Compare hash and create session
  A-->>U: Signed cookie and CSRF value
  U->>A: File and sheet with CSRF header
  A->>D: Verify session and project owner
  A->>F: Stream temporary original
  A->>P: Internal authenticated scan by file ID
  P->>F: Read batches and write bounded working copy
  P-->>A: Counts and profile
  A->>F: Retain successful files
  A->>D: Record initial version and metadata
  A-->>U: Profile and subset warning
```

```mermaid
flowchart TD
  O[Original working rows] --> C[Replay descriptive changes]
  C --> V[Preview and versioned approval]
  V --> X[Exploration and cleaned CSV]
  O --> Q[Express queue]
  Q --> W[Python worker via stdin]
  W --> S[Reserve holdout and build folds]
  S --> T[Fit preprocessing and candidate per training fold]
  T --> B[Validation leaderboard and progress via stdout]
  B --> L[Lock candidate and refit on training partition]
  L --> H[Evaluate reserved rows and store pipeline]
  H --> I[Validate prediction fields and apply fitted pipeline]
  I --> R[Single or batch results]
  H --> Z[Authorized ZIP with original and replay code]
  X --> Z
```

Node sends JSON over loopback with an internal header. Scans use generated file identifiers. The worker reads a private path and reports completed fits as newline-delimited JSON. Validation ranks candidates before final testing. The first fold supplies the feature preview. The final report separates permutation effects on validation data from fitted-model weights. Replay reconstructs the split and checks reserved row IDs against the exported configuration. Review [limitations](KNOWN_LIMITATIONS.md) before using a repeated test score.
