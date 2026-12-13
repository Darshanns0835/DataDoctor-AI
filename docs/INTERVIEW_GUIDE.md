# Interview guide

## Two-minute introduction

Imagine a small team with a spreadsheet of customer visits and renewals. They want to know which customers might renew, but the table has blanks, repeated rows and an unusually high visit count. DataDoctor AI guides them from that spreadsheet to a prediction they can inspect and repeat.

The first step is understanding the data. The studio shows missing values, repeated rows and distributions. Before changing the table, the user sees how many rows a repair affects. They can approve it or undo it. The original stays private and unchanged.

There is an important distinction between describing a dataset and testing a predictive model. If I filled every gap using an average computed from the entire table, the model would have indirect information about the test examples. Instead, the training pipeline starts from the original rows, reserves a test partition and learns preprocessing again inside each validation fold.

The user chooses a target and compares suggested candidates with a simple baseline. On the generated renewals example, a random forest reached about 89 percent validation accuracy and 75 percent accuracy on the held-out rows. That gap is worth discussing. The smaller test set and differences between partitions can affect performance. I would collect more examples before relying on it.

React handles the guided interface. Express enforces account and project access. MongoDB stores history. Python performs analysis and training. A local Ollama model can explain concepts, and the user remains responsible for edits.

Finally, the user can predict a single case or a batch and download the original data, configuration, notebook and scripts. The replay tests check whether generated code reproduces the recorded score and prediction. That gives someone else a way to examine the work.

[Five-minute demonstration script](../README.md#five-minute-demonstration)

## Technical questions and answers

1. **Why separate React, Express and Python?** React manages interaction, Express checks access and Python supplies dataframe and modeling libraries. The browser never needs an ML secret.
2. **Where is the data?** MongoDB holds metadata and experiment records. Original bytes and trained artifacts are private local files.
3. **How is a password verified?** bcrypt compares the submitted password with a salted hash. Input is limited to 72 bytes to avoid silent truncation.
4. **How does logout invalidate a JWT?** The token refers to a database session. Deleting the session makes the signed token unusable for later requests.
5. **Why is CSRF protection needed?** Browsers can send cookies automatically. The API checks the origin and a token tied to the session before authenticated changes.
6. **Can another account guess a download link?** The API checks the project owner and scopes both experiment and artifact queries to that project. The browser test expects 404 for another account.
7. **Which file types are accepted?** CSV, TSV, JSON arrays, JSON Lines, XLS, XLSX and Parquet. Excel imports select one worksheet.
8. **What does quality measure?** It multiplies completeness by the proportion of unique rows. A complete column with wrong values can still score highly.
9. **Why prefer median for skewed values?** An extreme observation can pull the mean far from typical observations. The median depends on ordering.
10. **Why can imputation cause bias?** Replacing gaps with a single value reduces variability and may hide why the data is absent.
11. **How is a cleaning decision reversed?** Remove the last active operation and replay the remaining list on the original, recording the new version.
12. **What is the interquartile range?** The difference between the 75th and 25th percentiles. The standard screen extends each end by 1.5 times that distance.
13. **How does LOF differ from Isolation Forest?** LOF compares local densities. Isolation Forest uses the length of random paths needed to isolate observations.
14. **Why avoid deleting flagged rows automatically?** A rare but valid event may be precisely the pattern a model must learn.
15. **What is leakage?** Information unavailable at prediction time influences fitting or evaluation. A future payment status used to predict renewal is an example.
16. **How do duplicate rows affect a split?** Putting identical inputs on both sides can inflate performance. The splitter groups by hashes or rejects crossings.
17. **When should you choose group splitting?** When several records belong to one person or device and evaluation should represent unseen entities.
18. **Why use forward validation?** When time matters, each validation period must come after the data used for training.
19. **Why drop missing targets?** Filling labels would create invented outcomes for supervised learning.
20. **Where are categories encoded?** The training fold fits a mode imputer and a one-hot encoder that ignores previously unseen categories.
21. **What does TF-IDF do?** It weights terms by their frequency in an example and rarity across the training corpus.
22. **How are recommendations generated?** Rules use training row count and feature count. The suggestions are initial candidates. Their measured ranking comes later.
23. **Why train a dummy model?** It quantifies what can be achieved by always predicting a common category or average value.
24. **What is the difference between a forest and boosting?** A forest combines randomized trees. Boosting adds learners sequentially to correct earlier errors.
25. **Why use scaling?** Large numeric units can dominate distances and change regularization effects. The studio compares the opposite scaling choice on the same folds.
26. **How do grid and random search differ?** Grid evaluates all three configured settings. Random samples two without replacement per candidate.
27. **What does fold spread mean?** The standard deviation of validation scores indicates sensitivity to which examples were used.
28. **When does accuracy mislead?** In a rare-event problem, always predicting the common class can look strong. Check minority-class recall, precision and confusion counts.
29. **How do MAE and RMSE differ?** MAE averages absolute errors. RMSE squares errors first and gives more influence to large misses.
30. **Why lock a candidate?** Changing the choice after inspecting reserved scores turns the holdout into another tuning set.
31. **How does permutation importance work?** Shuffle one input repeatedly on validation rows and measure the score loss. Related inputs can conceal each other's effects.
32. **How is training cancelled?** A queued item is removed or the active child process is terminated. The job record tracks cancellation.
33. **What does the assistant know?** It receives the question, summary counts and an optional final score. The application displays recorded facts separately and falls back when generation fails.
34. **How do you verify an export?** Refit from the exported original and configuration, compare the test metric, then compare predictions on the same inputs.
35. **What would you change for a shared deployment?** Add durable job scheduling, isolated parsing and training, secure transport, operational monitoring, retention controls and recovery tests.

## Large-table demonstration

Use a delimited file with over 20,000 rows. Compare its original count to the retained count and point out the sampling warning. Explain how order can bias a prefix. Search the working rows, preview a repair and undo it. Switch to Advanced to review grouped validation and the time budget. Contrast descriptive cleaning with fold-specific preprocessing. Open Copilot and identify the response source. Finish with the ZIP and point out the full original and the working file used for replay.

## Engineering questions

36. **What does a React component own?** A component groups markup and behavior. Upload owns the selected file and worksheet. Its parent supplies the destination and the callback that advances the project.
37. **Why use state and refs together?** State changes redraw the interface. A ref holds a mutable AbortController or file input across renders without triggering another render.
38. **What belongs in an effect?** Synchronizing with a service or browser event. The app restores the session on mount and removes its session-expired listener during cleanup.
39. **How does React Router support resume?** A project URL includes the project ID and stage number. The client remembers a recent stage locally, then asks Express for the current project.
40. **Why keep the initial chart separate?** It illustrates problems before any upload. It toggles local records and never writes a real revision.
41. **How do responsive tables work?** The container scrolls when columns need more room. Browser tests compare document width to viewport width so the page itself stays aligned.
42. **How is bundle size managed?** React lazy-loads the workflow and chart code. Suspense shows progress while a module loads.
43. **What does the Node process coordinate?** It validates requests, calls MongoDB, handles private files and dispatches computation. CPU-heavy training runs in another process. Some synchronous child management still costs event-loop time.
44. **What is Express middleware?** A function in the request chain. Helmet, cookie parsing, JSON parsing and session checks run before the protected handlers that need them.
45. **Why different HTTP verbs?** GET reads projects, POST submits a preview or job and DELETE removes a confirmed resource. Preview uses POST to carry structured choices.
46. **How do errors guide recovery?** A 401 asks for sign-in. A 409 on approval means reload the revision. A 413 means reduce bytes. A 422 calls for checking data and options.
47. **What does Mongoose add?** The schemas define typed fields, timestamps and indexes. Flexible nested data still needs validation at the boundary.
48. **Which indexes matter?** Unique email prevents duplicate registrations. Owner and project indexes narrow lookups. A TTL index eventually clears expired sessions. Queries check expiry immediately.
49. **Why is the session revocable?** The signed JWT carries a session ID. Every protected request also needs a live record, so logout invalidates subsequent requests.
50. **What is the CORS strategy?** Vite proxies the API under the page origin. There is no broad cross-origin grant. The API separately verifies the exact write origin.
51. **How do you limit query injection?** Parse the email as a string and IDs as hex before constructing queries. Zod rejects objects where strings are expected.
52. **How do you render untrusted content?** Use React text nodes for values and escape report JSON before embedding it in HTML. Cleaned CSV neutralizes formula-like text. Handle the unchanged original cautiously.
53. **What does an upload progress bar mean?** XHR measures transferred bytes. The parser still needs to validate the table after transfer reaches 100 percent.
54. **Where does streaming help?** Multer writes to disk. Iterators and Parquet batches count records without retaining the entire file in the browser. Individual compressed blocks still consume memory.
55. **Why use a prefix?** It bounds working rows and preserves order. If records are sorted by outcome, a prefix can give a misleading distribution.
56. **How are double approvals prevented?** The client guards pending actions and the server matches the expected revision during the update. Only one writer can advance that version.
57. **How does FastAPI trust Node?** The internal endpoints compare a shared header with the configured secret. Node checks the human account and project before making the internal request.
58. **Why separate training from API calls?** Each job may take many CPU seconds. Express queues the work, starts one child and consumes progress messages from stdout.
59. **What happens after a restart?** Persisted experiments survive. The in-memory queue cannot resume automatically. Inspect interrupted jobs before retrying.
60. **What does balanced accuracy add?** It averages recall over observed classes. A dominant majority can raise ordinary accuracy while rare cases are missed.
61. **Why can a prediction lack confidence?** Probability output requires predict_proba. A linear SVM may provide ranking scores usable for ROC without calibrated probabilities.
62. **Why distinguish weights and permutation effects?** Weights refer to transformed features of the final fitted estimator. Permutation effects measure changes on the last validation fold with a separate fit.
63. **Why use a recorded assistant response?** Model availability and generation quality vary. The server can show verified counts and deterministic guidance even when generation fails.
64. **How is prompt exposure limited?** The local prompt contains a question and aggregate facts. Feature names stay in the deterministic response. Users should avoid entering private text into the question.
65. **What do unit tests miss?** A valid function can still be connected to the wrong route. Playwright drives Chrome through authentication, approval, model training, download and account isolation.
66. **How do you verify a ZIP?** Check archive CRCs, compare original bytes, inspect the manifest, then replay only trusted generated code in a private directory.
67. **What is the lockfile for?** It records resolved Node packages. npm ci checks the manifests against it. A separate Python requirements file pins the application libraries.
68. **Why inspect untracked files?** git diff describes tracked changes. In this checkout most of the implementation starts untracked and must be reviewed explicitly before publication.
69. **How should a reviewer receive the project?** Publish the approved feature branch and provide a pull request to main. Check a new clone contains manifests, sources and tests before submitting its URL.
70. **What is the most important evaluation caveat?** Choosing a new configuration after seeing test scores uses the holdout indirectly. Record repeated access and evaluate a final choice on fresh examples.
