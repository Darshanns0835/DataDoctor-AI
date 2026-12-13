# DataDoctor AI — Intelligent Data Science and AI-Assisted Automated Machine Learning Platform

**Upload. Understand. Clean. Train. Predict.**

A spreadsheet can contain repeated customers, missing charges and unusual values. A model trained against a casually edited copy can be difficult to explain or reproduce. DataDoctor AI lets an analyst inspect a private table, preview reversible treatments, compare supervised pipelines on common folds and export the selected experiment. It runs locally on CPU.

[Submission report](docs/DELIVERY.md) · [Acceptance checklist](docs/SUBMISSION_CHECKLIST.md) · [Demo and résumé](docs/DEMO_GUIDE.md)

| Data clinic | Preview a treatment | Evaluate a model |
|---|---|---|
| ![Dashboard](docs/checkup/Renewals-overview-1440.png) | ![Preview](docs/alignment/preview-light-1440.png) | ![Evaluation](docs/checkup/Renewals-train-1440.png) |

## Workflow and architecture

1. Upload a table and inspect missing cells, duplicates, data types and outliers.
2. Preview cleaning, approve selected changes and explore distributions, relationships and tests.
3. Select a target and features, compare model recommendations, train and evaluate a locked candidate.
4. Predict one case or a JSON batch, then export the original, cleaned view, fitted pipeline and replay code.

| Directory | Responsibility |
|---|---|
| `client/` | React, Vite, React Router, Lucide and Recharts provide eight workflow screens, Guided and Advanced modes and responsive themes. |
| `server/` | Node and Express validate requests, enforce owner permissions, store metadata via Mongoose in MongoDB and supervise jobs. |
| `ml-engine/` | Python 3.12, FastAPI, pandas, NumPy, SciPy and scikit-learn perform analysis and training. Private originals and models stay on local disk. |
| `scripts/` | Setup, service supervision, checks and fixture generators |
| `tests/e2e/`, `client/src/`, `server/tests/`, `ml-engine/tests/` | Playwright, Vitest, Node and pytest coverage |
| `docs/` | Architecture, API contracts, evaluation evidence and interview material |

The browser calls Express through the Vite proxy. Express checks an eight-hour HttpOnly session cookie, exact write origin, CSRF token and project ownership. Passwords use bcrypt. Separate credentials protect FastAPI. Keep the services on loopback.

**Models.** Logistic regression or Ridge, decision trees, random forests, gradient boosting, nearest neighbors and linear SVMs compete alongside a simple baseline. Choose grid or randomized search. Training starts from the retained original rows and fits preprocessing inside each fold. Descriptive approvals affect exploration and cleaned downloads. K-Means, DBSCAN, Isolation Forest, LOF, One-Class SVM and a last-value forecast are available in exploration. See the [algorithm inventory](docs/ALGORITHMS.md).

**Ask DataDoctor.** Local Ollama receives the question and aggregate evidence. The app labels generated suggestions separately from recorded answers and offline guidance. Check the actual metrics before acting on advice.

Open the checkup at `/`. Try the illustrative Before and After chart, drop a file or choose a sample. Inspection requires an account. Sign in at `/signin` and manage existing projects at `/clinic`.

## Install and run

The following instructions target Apple Silicon macOS. The repository owner must publish the implementation branch before a fresh clone can retrieve it.

```sh
git clone --branch code0/datadoctor-ai-studio https://github.com/Darshanns0835/DataDoctor-AI.git
cd DataDoctor-AI
```

Install Node and npm, an ARM64 Conda distribution, Chrome and MongoDB Community. For the Homebrew MongoDB 8.0 formula, use `brew tap mongodb/brew`, `brew install mongodb-community@8.0` and `brew services start mongodb-community@8.0` if needed. Install the optional Ollama macOS app, start it and run `ollama pull llama3.2:3b` only if absent from `ollama list`. The deterministic guide works offline.

On a **new checkout** run `npm run setup`. It creates the datadoctor Conda environment with Python 3.12 from conda-forge if absent, checks the lockfile, uses npm ci, installs pinned Python wheels and creates .env with two independent random secrets. Do not copy blank secret fields over these values. Add overrides from [.env.example](.env.example) as needed. MongoDB defaults to datadoctor_ai. Use a separate local data directory outside the client tree. Keep .env private.


Use Apple Silicon macOS with Node 22.13 or newer, npm, Conda, MongoDB on 127.0.0.1:27017 and Google Chrome for browser tests. The local assistant uses an existing Ollama service on 11434 with llama3.2:3b. Without it the guide uses recorded facts.

```sh
npm run check:ready
npm run dev
```

Open [DataDoctor](http://127.0.0.1:5174). Use this address for the browser origin check. Stop the services with Ctrl+C. The launcher leaves MongoDB and Ollama running.

Use `npm run status` to identify the supervised process IDs. Use `npm run stop` from another terminal to shut down this checkout. If another application occupies a port, the launcher exits before starting any child. Check the owning terminal and choose distinct ports in .env when necessary. Run `npm run verify` for build, unit, integration and browser tests.

### Testing and troubleshooting

```sh
npm run check:ready
npm run verify
npm run status
npm run stop
```

Verification starts a separate supervisor on 15174, 13001 and 18001. It creates synthetic local projects. If startup reports EADDRINUSE, inspect `npm run status` and check port ownership. Stop only this checkout with `npm run stop`. If MongoDB refuses a connection, check `brew services list`. A rejected write can indicate the wrong browser origin or an expired login. For dependency mismatches check `conda run -n datadoctor python -m pip check` and `npm ls --depth=0`.

## Data and resource limits

Use the following .env settings and restart the supervisor after changes. All file sizes use decimal MB.

| Setting | Default | Scope |
|---|---:|---|
| MAX_UPLOAD_MB | 250 | CSV, TSV, JSON arrays, JSON Lines (.jsonl or .ndjson), XLSX and Parquet. Configurable from 1 to 500. |
| MAX_XLS_MB | 20 | Legacy XLS only. Configurable from 1 to 20, subject to the global ceiling. |
| MAX_WORKING_ROWS | 20000 | Maximum leading records to retain for analysis and training. Configurable from 1 to 20,000. |
| MAX_STORAGE_MB | 2000 | Private storage admission check during upload. |

The scanner counts the original records and saves a bounded working prefix. The original remains available for download. CSV and TSV working files stay below 20 MB. Other readers retain under 19 MB of normalized JSON. The byte budget can stop retention before the row limit. A prefix can be biased, especially for ordered data. Training starts with uncleaned working values and fits preprocessing inside the folds. Cleaning changes only the descriptive view and cleaned export.

Use one flat table with at most 100 columns and 4,096 characters per cell. Select a named Excel sheet and check the five-row preview. JSON arrays and JSON Lines require flat objects. Read [format safeguards](docs/KNOWN_LIMITATIONS.md) and [measured HTTP capacities](docs/TESTING.md#format-verification) before choosing a deployment limit.

On Clean, preview the proposed values and estimated score. Use 10, 25 or 50 records per page. Reject leaves the revision unchanged. Approval saves a revision before showing the updated score. Undo and restoration are available from transformation history.

## Five-minute demonstration

| Time | Action |
|---|---|
| 0–1 min | Create an account and a project. Choose **Try a sample instead** and **Renewals · 1**. Explain that these are generated examples. |
| 1–2 min | Inspect the missing visit count and duplicate row. Ask DataDoctor how to treat missing values. Preview median fill, approve and undo. |
| 2–3 min | Explore visit counts and run Isolation Forest. Discuss why unusual rows deserve review. Select renewed as a category and request recommendations. |
| 3–4 min | Train the selected candidates. Check baseline and validation results. Lock the first candidate and compare final accuracy with validation. Explain the strongest input. |
| 4–5 min | Change the prediction inputs, try the example batch and download project.zip. Show the notebook and replay scripts. Repeat with Sales · 2 for numeric prediction. |

## Measured examples

| Seeded sample | Winner | Three-fold validation | Reserved test |
|---|---|---:|---:|
| Renewals · 1 | Random forest, depth 3 | 89.07% accuracy | 75.00% accuracy |
| Sales · 2 | Random forest, depth 3 | 9.4954 MAE | 9.8528 MAE |
| Supplied synthetic churn | Logistic regression, C=3 | 71.79% accuracy | 69.69% accuracy |

These are results on synthetic data. Do not extrapolate to another dataset.

## Repeat an exported experiment

Unzip a project you created into a private folder. In that folder, using an isolated Python 3.12 environment with the pinned requirements installed, run the following.

```sh
python train_model.py
python predict.py
```

For the existing Mac environment use `conda run -n datadoctor python train_model.py` and `conda run -n datadoctor python predict.py`. In a new isolated environment install dependencies with `python -m pip install -r requirements.txt`. Compare metrics.json with the report. Edit inputs.json for new predictions. Alternatively open experiment.ipynb with a compatible Jupyter kernel and run both cells in order. Treat scripts and joblib files as executable code.

## Limits

Only a leading working set is analyzed. File order may bias results. Training time and cancellation depend on local CPU, the worker and parser boundaries. Repeated experiments may reuse test rows. Keep ZIPs private and execute only trusted code and models. Fresh installation, other operating systems and cloud deployment have not been independently verified.

## How Code0 helped

These five activities trace the original [Code0 work](docs/CHECKPOINT.md) to the [independent Mac verification](docs/TESTING.md). The later redesign, expanded upload support, service recovery and dependency fixes were independent contributions.

| Activity | Code0 assistance | Independent verification and actual outcome |
|---|---|---|
| Environment setup | Scoped Conda creation to conda-forge and added a readiness check for the existing environment. | The host check exited 0. All 15 Python pins matched, MongoDB responded and Ollama listed llama3.2:3b. |
| Private downloads | Added owner checks to project and artifact lookups and a second-account browser assertion. | Chrome downloaded the owner's ZIP. A different account requesting the same URL received HTTP 404. |
| Cleaning decisions | Implemented preview, revision checks and undo by replaying approved changes against the original. | The alignment test previewed 101 missing incomes in 250 rows. Rejection preserved state, a double click wrote once, a stale write returned 409 and undo restored the profile. |
| Model evaluation | Separated fold-fitted preprocessing from descriptive cleaning and locked a candidate before testing. | The seeded Renewals forest scored 89.07% validation accuracy and 75.00% held-out accuracy. The Sales forest had validation MAE 9.4954 and test MAE 9.8528. |
| Reproducible exports | Generated training and prediction scripts, a notebook and replay tests. | Both script replays matched the recorded metrics and predictions exactly. Independent notebook runs reproduced the separate linear fixtures within 1e-8. |

### Code0 developer-experience feedback

Task IDs and evidence summaries made it easy to resume at the two remaining checks. The biggest friction was diagnosing a runner permission error while the same services worked in the Mac terminal. Showing the execution environment and exit code beside each result would make that distinction clearer. Attaching a dated screenshot set to a task would also preserve the reviewed version when Playwright replaces its output.

## More detail

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Algorithms](docs/ALGORITHMS.md) · [Testing](docs/TESTING.md) · [Limitations](docs/KNOWN_LIMITATIONS.md) · [Interview guide](docs/INTERVIEW_GUIDE.md) · [CodeZero workflow](docs/CODEZERO_USAGE.md)

[Independent delivery report](docs/DELIVERY.md) · [Before and after screenshots](docs/VISUAL_REVIEW.md)
