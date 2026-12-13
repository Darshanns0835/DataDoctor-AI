# Known limitations

- Local Apple Silicon development studio. No hardened multi-host deployment, TLS termination or password recovery. Keep services on loopback and restrict filesystem access.
- One original per project. The global upload default is 250 MB, configurable to 500 MB. Legacy XLS has its own 20 MB maximum because xlrd can materialize a whole sheet. A 19,998,827-byte BIFF2 worksheet passed. This does not verify every legacy Excel variant.
- CSV and TSV use a record iterator. JSON is decoded one object at a time with a two-million-character record limit. JSON Lines supports .jsonl and .ndjson. Inputs must be flat scalar records. New columns first appearing after the retained prefix may be absent from the working schema. Spreadsheet dates are normalized to ISO strings.
- XLSX uses read-only iteration and cached formula values. A workbook can be rejected below the byte cap if it has over 1,000 archive entries, more than 1 GB uncompressed content, unusually high expansion, encrypted members or over 24 MB of non-sheet metadata including shared strings. Parquet accepts flat scalar data in batches of 512 with limits on metadata, 10,000 groups, 128 MB per decoded row group and 16 MB per batch. These admission checks do not impose a hard process RSS ceiling. Use trusted local files.
- No guarantee of causal relationships, fair outcomes or future accuracy. Inspect missingness and labels. At least 20 labeled rows, sufficient groups and class coverage are required. Classification supports up to 30 classes. Time fields must sort chronologically. Missing free text may need source preparation.
- Working-table descriptive exploration can influence human decisions. Repeated experiments may reuse test rows. Use genuinely new data for independent confirmation. The scaling check changes one choice only.
- Forecast is a last-value baseline. XGBoost, LightGBM, CatBoost, Optuna and SHAP are unavailable optional integrations and have no selectable controls.
- The local model receives the question, aggregate counts and optionally training and test scores plus bounded confusion counts. It lacks row-level context. Advice can be wrong. The offline guide gives facts and a suggested next step. No automatic edits.
- Job scheduling is in memory. A restart can interrupt jobs. RSS enforcement depends on process visibility. MongoDB writes and private file operations are not a single atomic transaction. A failed finalization can leave an experiment locked. Run a copy if necessary.
- An export contains private data. Keep it local. Run code and load serialized models only from trusted sources. Python direct requirements are pinned but transitive dependencies and system libraries can vary.
- Current warnings include Playwright loader registration and Starlette TestClient use of HTTPX. The main bundle and chart now load separately. Mongoose uses returnDocument after.
- See [testing](TESTING.md) for the difference between host and runner coverage. No fresh reinstall was performed.

## Independent build boundaries

- An exact 250 MB CSV passed. The other large fixtures and the untested 500 MB configuration ceiling are documented in TESTING.md. The row budget is 20,000 or lower. Working bytes may stop retention earlier. Prefix sampling can distort target distributions and time splits. Training and exports of cleaned rows cover only that working set.
- Storage accounting checks the private directory during upload. Temporary files, model writes and ZIP generation can require additional space. Cancellation aborts the browser request. After a detected disconnect the scanner checks between blocks. Workbook setup, an in-flight parser call or the final database write may still finish. Interrupted processes can leave temporary files. Processing is local and assumes a trusted machine.
- Excel preview sends the workbook when a sheet is selected. XLS and XLSX preview and upload passed over HTTP. Prediction batches currently use JSON records. Training objectives remain accuracy or MAE with bounded built-in search grids. There is no SHAP panel or configurable objective menu.
- Action completion, last stage and mode are browser-local. Completion records a request to download the ZIP, without checking the browser's final save. The sidebar keeps advanced tools accessible in both modes. The landing page also offers sample selection. Cancelled workbook selection or a failed first upload can leave an empty project.
- Page and experiment lists use local sorting and pagination after retrieval. Large collections may be slow. A single upload slot is shared by the API. The private supervisor socket assumes a local checkout. A refused same-owner socket is checked during startup. Orphan listeners still require owner inspection.
- Browser tests use synthetic projects and real test accounts in the local database. The large-file check deletes only the temporary projects it creates. No database reset or general account cleanup is performed. Security checks cover selected controls and do not constitute a full security or accessibility audit.

## Submission boundaries

The existing arm64 macOS environment was verified. A clean installation, Windows, Linux, external hosting, multiuser load and comprehensive accessibility testing remain unverified. The setup dry runs validate manifests and the current environment. Offline answers and local generation can differ. A feature effect is an association. The synthetic results are unsuitable as guarantees about customer churn.

Project search covers project and file names. There is no rename endpoint. Each project holds one original. Create another project for a replacement after inspection. Descriptive repairs never refit a saved pipeline. An edited training configuration requires a new experiment. Check the selected run before exporting.

CodeZero recorded 15/15 tasks complete. Publication and external assessment acceptance remain separate decisions.
