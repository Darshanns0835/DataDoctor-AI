# Presenting DataDoctor AI

## Thirty seconds

I built DataDoctor AI to help someone move from a messy spreadsheet to a prediction they can explain. Users preview repairs, compare models on the same examples and test a selected model on reserved data. A local assistant explains results. Downloadable code makes it possible to repeat the experiment outside the interface.

## Two minutes

Use the [spoken introduction](INTERVIEW_GUIDE.md#two-minute-introduction). Emphasize that cleaning is reversible and that the training pipeline learns its own preprocessing inside each fold. A useful question to invite is why the validation score can exceed the final test result.

## Five minutes

Before the session run the [startup checks](../README.md#install-and-run). Prepare a separate Renewals experiment with a tested model under your demo account. Use synthetic data only. Avoid showing passwords, local secrets or personal project lists.

| Clock | Demonstration |
|---|---|
| 0:00–0:35 | Toggle Before and After on the homepage. Sign in and show the dashboard. |
| 0:35–1:10 | Create a project, select Renewals · 1 and open Understand. Identify one missing visit count and one duplicate. |
| 1:10–1:50 | Preview a median repair. Show original and proposed values. Approve, then undo. Explain that the original remains available. |
| 1:50–2:25 | Inspect a distribution and a correlation. Ask why median fill can help. Read the assistant source label, including fallback if used. |
| 2:25–3:05 | Select renewed for classification. Show feature preparation and recommended candidates. Start training and point out actual completed folds. |
| 3:05–4:00 | Review validation, lock the chosen row, inspect the reserved score and feature effects. If still waiting, say “I’m switching to a previously trained experiment” and open the prepared run. |
| 4:00–5:00 | Predict one record and a batch. Download the project ZIP. Show the configuration, notebook and scripts and explain safe local replay. |

## Ten-minute technical walkthrough

- Minutes 0–2. Trace React route, state, mode, error and loading handling. Show the browser request to Express using the architecture diagram. Keep headers hidden.
- Minutes 2–4. Explain bcrypt, JWT session revocation, CSRF, MongoDB ownership and private file IDs. Show how Excel preview and a bounded working copy are produced.
- Minutes 4–6. Trace preview, approval, revision conflict and restore. Explain duplicate-aware grouping, feature exclusions, folds and the Python worker.
- Minutes 6–8. Show the locked report and compare validation to holdout. Explain permutation effects, batch inference and the two generated scripts.
- Minutes 8–10. Show the test matrix, signal handling and port checks. Discuss prefix bias, optional Ollama, durable scheduling and the limits of a local deployment.

## Résumé

**DataDoctor AI — Intelligent Data Science and AI-Assisted Automated Machine Learning Platform**

A local application for inspecting, cleaning and modeling tabular data with replayable experiments.

- Built a React and Express workflow for private dataset analysis, versioned cleaning and single or batch predictions.
- Implemented disk-backed ingestion and validated a 250 MB CSV containing 2.5 million records with a bounded 20,000-row analysis window.
- Integrated Python model comparison, fold-specific preprocessing, explainability and tested Python and notebook exports.

Stack includes React, Vite, Node.js, Express, MongoDB, FastAPI, pandas, scikit-learn, Ollama and Playwright.

## GitHub

Suggested description — Local data quality and AutoML workbench with reversible cleaning, cross-validated model comparison, private inference and reproducible Python exports.

Topics — react, nodejs, express, mongodb, fastapi, scikit-learn, automl, data-quality, ollama, playwright.
