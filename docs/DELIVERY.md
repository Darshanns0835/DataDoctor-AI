# DataDoctor AI — submission-readiness report

**13 December 2026 · Local technical assessment passed. CodeZero recorded 15/15 complete. Publication and external assessment remain separate.**

[Acceptance matrix](SUBMISSION_CHECKLIST.md) · [Test procedures and measurements](TESTING.md) · [Screenshots](VISUAL_REVIEW.md) · [Demo package](DEMO_GUIDE.md)

## Application

DataDoctor AI takes one table through upload, understanding, cleaning, exploration, model selection, training and evaluation, prediction and export. It supports protected accounts, project and file search, library and experiment history, Guided and Advanced modes, themes, reversible descriptive cleaning, feature preview, background training, explainability, local assistance and private downloads.

React, Vite, React Router, Lucide and Recharts call Express on Node through a same-origin proxy. Mongoose stores sessions, projects and experiment metadata in MongoDB. Generated private file identifiers point to local disk. Express authenticates internal JSON calls to FastAPI. A separate Python worker trains candidates using pandas, NumPy, SciPy and scikit-learn. Ollama provides optional llama3.2:3b responses. See the [architecture diagrams](ARCHITECTURE.md) and [REST contract](API.md).

The supervised inventory includes logistic regression, Ridge, classification and regression trees, random forests, gradient boosting, nearest neighbors, LinearSVC and LinearSVR. Rule-based recommendations precede bounded grid or random search with dummy baselines. Exploration includes IQR, Z-score, MAD, Isolation Forest, LOF, One-Class SVM, DBSCAN, K-Means and a last-observation forecast. [Algorithm notes](ALGORITHMS.md) explain transformations, weighting, validation and metric scope.

## Final changes

| Finding | Correction and files |
|---|---|
| A refused socket prevented startup after an earlier interruption. | scripts/dev.mjs checks socket type, owner, refusal and unchanged file identity before removing a stale socket. scripts/signal-check.mjs exercises shutdown. |
| Setup could regenerate a lockfile. | scripts/setup.mjs uses a dry-run consistency check before npm ci. |
| A lost session left the private screen mounted. An abort during preparation could precede XHR listener registration. | client/src/api.js and main.jsx handle protected 401s and already-aborted transfers. Vitest and browser coverage exercise both cases. |
| There was no dashboard name search. | client/src/Projects.jsx filters by file or project and reports an empty match. |
| Service labels were pale on cream. Chart ticks lacked themed colors. | client/src/clinic.css and Distribution.jsx use theme-aware foregrounds and wider count margins. |
| Minority class performance needed a summary. | ml-engine/app/training.py and client/src/Analytics.jsx calculate and display balanced accuracy, checked against confusion counts. |
| Feature questions lacked recorded effects. | server/src/guide.js uses the latest report directly for feature questions. Untrusted feature names stay out of generation prompts. |
| Dependency findings and an untracked verification log | Updated exact workspace and Python pins, package-lock.json, .gitignore and scripts/audit-env.py. Private logs and historical screenshot sets remain local. |
| Missing submission evidence | Added scripts/churn-check.py, scripts/notebook-check.py and focused client, Node, pytest and Playwright assertions. Updated the README and documentation package. |

## Evidence

The final readiness and verification commands both returned 0. Python 3.12.16 arm64 matched 15 requirements, MongoDB responded, Ollama listed the selected model and Vite built successfully. **49 tests passed** across 2 Vitest, 7 Node, 36 pytest and 4 Playwright cases. The browser tests ran alignment, checkup, Renewals and Sales in Chrome using 1920, 1440, 1280, 1024, 768 and 390 px. Both theme variants were tested for upload and preview. The [comparison](checkup/comparison.png) shows the four reference sections aligned at 1440 px. Typography, original SVG artwork, conditional file controls and signed-in links differ. [Mobile view](checkup/home-390.png) · [running job](checkup/Renewals-progress-1440.png) · [assistant](checkup/Renewals-assistant-1440.png) · [history](checkup/Renewals-history-1440.png).

The modern default is 250 decimal MB. The final HTTP matrix accepted a 250,000,000-byte CSV with 2.5 million records in 1.944 seconds including the page and original-length checks. Adding one byte returned 413. TSV, JSON, JSON Lines, Parquet, XLSX and legacy XLS also passed the [measured fixtures](TESTING.md#format-verification). The entire original stays available. Up to 20,000 leading records are used for analysis and training, subject to a byte budget. Legacy XLS has a 20 MB safety cap. The configurable 500 MB ceiling remains untested.

| Synthetic dataset | Selected model | Validation | Locked evaluation |
|---|---|---:|---:|
| Renewals · 1 | Depth-3 random forest | 89.07% accuracy | 75.00% accuracy |
| Sales · 2 | Depth-3 random forest | 9.4954 MAE | 9.8528 MAE |
| Supplied churn | Logistic regression, C=3 | 71.79% accuracy | 69.69% accuracy |

The external synthetic churn test excluded customer_id, verified repairs and EDA, compared the original bytes, predicted one and two records and validated the ZIP. It recorded 68.31% balanced accuracy. This CSV is outside the repository. The two generated examples can be reproduced without it. Model choice used validation. The application records repeated test access within a project. Recreating the same dataset in another project can still repeat the holdout.

Replay tests executed the generated training and prediction scripts in temporary folders with exact metric and prediction comparisons. Two separately generated notebooks passed schema validation and both cells executed. Test scores matched within 1e-8. The notebooks used the existing base Jupyter environment. Never run untrusted exports or load unknown joblib models.

## Security and service operation

Checked bcrypt cost 12, JWT expiry, revocable sessions, HttpOnly SameSite cookies, origin and CSRF checks, Zod validation, owner-scoped queries, private UUID paths, HTML escaping and formula protection for cleaned CSV. Account endpoints share a 15-request per minute rate limit. The browser suite confirmed another account could not download a private project ZIP. The unchanged original can contain unsafe formulas. Local loopback HTTP, no production TLS and partial concurrency safeguards limit deployment. This review is scoped to local behavior and selected controls.

npm audit fell from 12 findings to zero. The uv scan reported 26 advisory records before remediation, then zero across 41 resolved Python packages. pip check passed. Advisory databases and available wheels can change. A direct local assistant probe used the generated Renewals summary and returned a labeled llama3.2:3b suggestion. Tests separately verify the offline guide. The model receives a user question and limited facts. It has no general access to raw rows.

Starting the installed Homebrew MongoDB service resolved an initial refused connection. The default supervisor completed two large-file lifecycle runs and restarted for demonstration. The second launch failed safely while the original remained ready. Both signal checks passed on dedicated test ports. The supervisor stops only its child groups. MongoDB and Ollama remain independent.

## Run locally

For a new checkout see [installation](../README.md#install-and-run). With this installation, check status first. When already running, open [the app](http://127.0.0.1:5174) directly. From the repository root when stopped run

```sh
npm run check:ready
npm run dev
```

From a second terminal at the repository root use

```sh
npm run status
npm run verify
npm run stop
```

The final status check showed listeners on 5174, 3001 and 8001 and a successful readiness response. Browser tests use 15174, 13001 and 18001. Do not run the signal-check script concurrently with Playwright.

## Git and approval

The local branch is code0/datadoctor-ai-studio. Origin is https://github.com/Darshanns0835/DataDoctor-AI.git. Local history contains one initial commit (603fde0), whose only file is README.md. The tracked README has changed. The application, safe environment template, ignore rules, manifests, lockfile, tests, supervisor scripts, screenshot set and documentation are untracked. There are no staged changes. A diff of tracked files alone misses the implementation.

The candidate inventory and available history were checked for common credential patterns. No matches were found. Private files, .env, log output, caches, model files and browser artifacts are excluded. Local Markdown file references were checked against the candidate list. After approval, inspect the staged content before committing, especially screenshots and reference sharing permissions.

**Proposed commands after explicit approval only.** Run from the checkout and pause to review the staged file list and patch.

```sh
git switch code0/datadoctor-ai-studio
git status --short --branch
git add -- .env.example .gitignore README.md client docs ml-engine package.json package-lock.json playwright.config.js scripts server tests
git diff --cached --stat
git diff --cached --check
git diff --cached
```

After approval of the reviewed content and publication, use

```sh
git commit -m "Complete DataDoctor AI local AutoML workflow and verification package"
git push -u origin code0/datadoctor-ai-studio
```

Open a reviewed pull request with base main and head code0/datadoctor-ai-studio. Obtain explicit merge approval and follow assessment rules. After the approved merge, verify the default branch contains the application.

```sh
git fetch origin
git ls-tree -r --name-only origin/main -- client/src/main.jsx server/src/index.js ml-engine/app/main.py package-lock.json tests/e2e/studio.spec.js
```

Check a new clone before sharing the main URL. No commit, merge, push or external submission occurred.

## Demonstration and formal status

Use [the five-minute script](DEMO_GUIDE.md#five-minutes) for the checkup, sign-in, private project, preview and approval, exploration, training, interpretation, prediction and export. Identify any previously trained fallback run. The same document includes recruiter, technical, résumé and GitHub material. The [interview guide](INTERVIEW_GUIDE.md) contains 70 questions and answers.

CodeZero returned done for work 6b1d53f764032c3550530d0b with all 15 tasks checked. The [CodeZero record](CODEZERO_USAGE.md) distinguishes assistance from independent verification. Consult the [checkpoint](CHECKPOINT.md), [limitations](KNOWN_LIMITATIONS.md) and [checklist](SUBMISSION_CHECKLIST.md) for remaining boundaries, including prefix bias, CPU limits, interrupted jobs and unverified clean-clone or cross-platform installation.
