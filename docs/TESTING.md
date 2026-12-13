# Verification record

## Commands

Start MongoDB and Ollama, keep browser ports 15174, 13001 and 18001 available. From the repository root run `npm run verify`. It builds the frontend, enables HOST_TESTS for the workspace and Python suites, then starts Playwright against local services. It creates local fixture accounts, projects and files. Do not reset a shared database. Test output is replaced on a new run.

| Command | Purpose |
|---|---|
| npm run check:ready | Manifest, native module, Python, MongoDB and Ollama checks |
| npm run build | Vite production bundle |
| npm test | Client, server and Python tests. One HTTP test needs HOST_TESTS=1. |
| npm run demo | Verify the five generated sample manifests |
| npm run test:e2e | Run Chrome journeys, save test-results/screens |
| conda run -n datadoctor python -m pytest ml-engine/tests/test_journey.py -q -s | Print measured sample scores from the in-process API and real worker |
| git diff --check | Whitespace in tracked changes. Check staged files separately. |

## Independent verification · 13 December 2026

Apple Silicon macOS, Python 3.12.16, real local MongoDB, FastAPI and Chrome. The initial probe found MongoDB stopped. Starting the installed local service restored connectivity. A refused stale socket prevented startup until recovery was implemented. Final check:ready and verify both exited 0. All 15 Python pins matched and pip check passed. Node loader and Starlette test-client deprecation warnings remain.

| Suite | Passed | Scope |
|---|---:|---|
| Vitest | 2 | Stage ordering and pre-transfer cancellation |
| Node | 7 | Owner keys, CSRF, password byte limits, request origin, anonymous access, aggregate prompt and deterministic guidance |
| pytest | 36 | Parsing, cleaning, grouping, leakage, actual workers, analysis and replay |
| Playwright | 4 | Alignment, checkup, Renewals classification and Sales regression |
| Total | 49 | No skipped tests in verify |

Chrome completed alignment in 7.6 seconds. The checkup took 4.9 seconds, Renewals 36.7 and Sales 32.3. The suite checks login, sign-out, lost cookies, search, navigation, both modes, suggestions, preview, approval, undo, restore, batch actions, cancellation, evaluation, feature weights, prediction, ZIP download, cross-account denial and resume. The assistant journey accepts a labeled fallback. It cannot prove every response came from Ollama.

### Model and export evidence

| Synthetic data | Validation | Reserved | Context |
|---|---:|---:|---|
| Renewals · 1 | 0.890734588409007 | 0.75 | Accuracy, depth-3 forest |
| Sales · 2 | 9.495373717140522 | 9.852768482144707 | MAE, depth-3 forest |
| Customer churn | 0.7178602532447327 | 0.6969397828232972 | Accuracy, logistic regression C=3 |

All three used three folds. Churn was supplied separately and stays outside Git. The HTTP check saw 5,050 rows, 2,133 missing cells, 50 duplicates and 96 per-column IQR flags. It previewed and approved exact deduplication and a missing-value repair, rejected stale writes, computed two tests on 4,881 age/charge pairs, recommended models, trained and finalized the validation leader. The uncleaned working values yielded 4,037 training rows and 1,013 reserved rows after excluding customer_id as an input. Balanced accuracy was 0.683061, ROC AUC 0.758540 and average precision 0.708583. Single and two-row predictions, byte equality of the original and archive CRCs passed twice. The test creates an isolated account and project.

The two pytest replay cases unpack trusted bundles under temporary directories, retrain and compare test scores and predictions exactly. The optional notebook check builds fresh synthetic bundles in datadoctor, validates nbformat, checks CRCs and runs both cells via the installed Jupyter python3 kernel in disposable directories. The linear-candidate replay fixtures reproduced accuracy 0.5 and MAE 15.046289062499998 within absolute tolerance 1e-8. These fixtures differ from the three-model benchmarks. Jupyter used the existing base installation, so exported scripts remain the pinned-environment check.

```sh
# With the default application running and the supplied synthetic CSV available
conda run -n datadoctor python scripts/churn-check.py "$HOME/Downloads/DataDoctor_Customer_Churn.csv"
# With nbclient, nbformat, a compatible python3 kernel and Conda available
python scripts/notebook-check.py
# With uv available on PATH
conda run -n datadoctor python scripts/audit-env.py
npm audit
```

### Lifecycle and dependencies

Default-port lifecycle checks started the application, inspected child PIDs, verified a duplicate startup failed with EADDRINUSE while the original remained ready, checked uploads and requested shutdown. Status reported no active supervisor. With Playwright idle, `node scripts/signal-check.mjs` verified independent SIGINT and SIGTERM exits and port release on 15174, 13001 and 18001. The final default-port restart returned ready. No existing project was deleted. The capacity script removes only its own temporary projects.

npm initially reported 12 findings, including three critical. Targeted exact direct updates and a compatible esbuild update yielded zero. An experimental uv audit with installed version pins initially returned 26 advisory records including overlapping IDs for PyArrow, pytest, python-multipart and Starlette. Compatible FastAPI, Starlette, PyArrow, pytest and multipart pins yielded zero known findings across 41 resolved packages. Advisory coverage changes over time. npm ci dry-run passed in a temporary manifests-only folder. The Python binary-wheel dry run passed in the existing environment. Neither run proves a fresh install.

## Format verification

The following tests used the existing datadoctor environment, a dedicated supervisor, temporary synthetic data and authenticated HTTP requests through Vite, Express and FastAPI. Keep the default limits. Run these sequentially while Playwright is idle.

```sh
DD_TEST=1 CLIENT_PORT=15174 PORT=13001 ML_PORT=18001 node scripts/lifecycle-check.mjs
DD_CAPACITY=1 DD_TEST=1 CLIENT_PORT=15174 PORT=13001 ML_PORT=18001 node scripts/lifecycle-check.mjs
```

| Format | Smaller fixture bytes | Largest passing bytes | Original rows in largest | Working rows |
|---|---:|---:|---:|---:|
| CSV | 50,000,009 and 100,000,009 | 250,000,000 | 2,500,000 | 20,000 |
| TSV | 22,688,899 | 227,888,899 | 1,000,000 | 20,000 |
| JSON array | 24,300,001 | 243,000,001 | 1,000,000 | 20,000 |
| JSON Lines | 24,299,999 | 242,999,999 | 1,000,000 | 20,000 |
| Parquet | 23,224,175 | 232,238,808 | 1,000,000 | 20,000 |
| XLSX | 23,760,728 | 237,569,781 | 1,000,000 | 20,000 |
| XLS | 19,998,827 | 19,998,827 | 15,999 | 15,484 |

The smaller fixtures are earlier independent measurements. The final DD_CAPACITY=1 run exited 0 and repeated the largest column. A CSV of 250,000,001 bytes returned HTTP 413. Each success checked original file length, original count, working count, sampling flag and the last 20 retained rows. Both workbook types also returned five preview records. The XLS working copy hit its normalized byte budget before its row limit. The test now computes the expected number from the generated record size. ZIP metadata can change XLSX byte counts between runs. The .ndjson alias was covered in Python. The 500 MB setting has no capacity test. These observations do not measure full-table training throughput.

### Final alignment checks

The alignment checks run as part of the current browser suite.

The alignment test uses 250 synthetic records with 101 missing incomes. It checks both themes at six viewport widths, table bounds, equal button heights and footer positioning. It visits the last affected record, tests 10/25/50 page sizes, compares server state before and after preview and rejection, clicks approval twice, verifies a single write, checks a stale revision returns 409 and confirms undo restores the original profile. Python also covers malformed and duplicate JSON keys, expansion limits, per-format size enforcement, working budgets and duplicate removal in batch previews. No automated test simulates a network disconnect during an active workbook read.
