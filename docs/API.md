# Local API

Use the browser origin http://127.0.0.1:5174. Express serves /api. Send JSON unless uploading. Registration and login return csrf and set dd_session. Send the cookie and x-csrf on subsequent writes. GET /session recovers the token after reload.

| Method and path under /api | Request and result |
|---|---|
| GET /limits | Public upload configuration used by the landing page. Uploads and project data require a session. |
| GET /ready | Database and internal API health |
| POST /register or /login | email and password. Use at least ten characters and at most 72 bytes. |
| GET /session, POST /logout | Read the current CSRF token or revoke the session |
| GET /projects, POST /projects | List owned projects or create with name |
| GET /projects/:id, DELETE /projects/:id | Read or delete with confirm matching the name |

## Project operations

Append these paths to /api/projects/:id.

| Method and suffix | Contract |
|---|---|
| POST /demo | seed 0–4 returns CSV and defect manifest |
| POST /upload | Multipart file and zero-based sheet. One original per project. |
| POST /clean | mode preview, approve or undo, revision from __v, change with column and method |
| POST /advanced | method selects an available detector, clustering or forecast |
| POST /recommend | Model configuration returns three suggestions and split sizes |
| POST /train | Same configuration and selected models return a job |
| GET /jobs, POST /cancel | Poll newest first or send job id |
| POST /finalize | Experiment id and zero-based board index lock a candidate |
| POST /guide | question up to 500 characters returns source, evidence and text from the current profile and latest finalized experiment when available |
| POST /predict | Experiment id and items array with exact feature keys |
| GET /versions, /decisions, /experiments, /artifacts | Project history with private file identifiers omitted |
| GET /download/:id/:part | Experiment ID and project.zip, cleaned.csv, report.html or model.joblib |

Example training payload for Renewals · 1

```json
{"task":"classification","target":"renewed","models":["Forest","Linear","Boost"],"exclude":[],"group":"","time":"","text":"","fill":"median","scale":true,"balance":false,"select":false,"interactions":false,"search":"grid"}
```

Expect 400 for invalid input, 401 for expired or missing sessions, 403 for failed origin or CSRF checks, 404 for inaccessible projects, 409 for stale revisions or locked selections, 422 for rejected ML requests and 429 for throttling or a full queue. Some failures return plain text. Internal GET /health and POST /run require x-internal and must stay private.

## Studio extensions

Authenticated GET /health checks database ping, engine readiness and the local model listing. GET /activity returns owner-filtered experiments and recent training jobs. Under /projects/:id the following operations are available.

| Request | Result |
|---|---|
| GET /limits | maxMB for modern formats, xlsMB for legacy XLS and workingRows for the analysis budget |
| POST /sheets | Multipart file and sheet index return names and a five-row preview |
| GET /original | Authorized original bytes |
| POST /page | Send offset, sort, desc and query for up to 20 working rows and a filtered count |
| POST /explore | Send x, y, dates and query for paired statistics or daily means |
| GET /download/:id/:part | Additional parts include config.json, train_model.py and experiment.ipynb |

Train and recommend accept folds (2–5), seed (0–1000000) and budget (10–120 seconds). HTTP 413 indicates an upload or storage limit. Concurrent uploads receive 409. Internal scan requests reference generated UUIDs. The browser cannot supply a filesystem path.

For /clean, review previews a changes array of up to 50 column and method objects, batch applies it, and restore accepts a previous version number. All use the current revision. Up to 100 transformations can be active. DELETE /experiments/:id requires the same id in confirm and removes the scoped experiment, fitted artifact and matching completed job. A lock without a report blocks deletion. Prediction includes probabilities only for pipelines supporting predict_proba.

Upload metadata includes total, retained, sampled and summary.count. The last value describes the current cleaned view. Preview and review accept offset and limit (10, 25 or 50). They return affected, examples for this page, before and after mappings by column, removal flags, methods and a proposed profile. Row IDs are one-based data record positions. Reusing an old revision for approval returns 409.

## Failure handling and report fields

Protected API requests with an expired session return 401. The client clears its CSRF value and returns to sign-in. Failed login stays in the login form. Upload progress measures transferred bytes before server inspection. Cancellation before transfer prevents XHR submission.

Finalization returns data.report. New classification reports include balanced (mean recall), matrix and scores. Binary reports can include auc and ap. Regression reports include rmse, r2 and residuals. The test field represents accuracy or MAE. The reused flag warns that another holdout evaluation was previously recorded or locked in this project. Prediction accepts 1–1,000 flat records with exactly the fitted input names. The ZIP contains prediction and replay dependencies that are absent from the standalone training script.
