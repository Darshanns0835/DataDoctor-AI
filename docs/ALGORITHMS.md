# Algorithms and interpretation

## Inspect and repair

The quality score is 100 × fraction of nonempty cells × fraction of unique rows, rounded to one decimal place. It describes completeness and repetition. It cannot detect a plausible but incorrect value. Text checks count extra whitespace and variants removed by trimming and lowercasing.

Numeric columns with outliers or absolute skew above 0.7 suggest the median. Otherwise the suggestion is the mean. Text suggests the most frequent value. Completely empty columns need review. Choices also include deleting incomplete rows, normalizing text, removing exact repeated rows and capping numbers at the quartiles extended by 1.5 interquartile ranges. Inspect affected rows before approval.

Statistical flags use those same quartile bounds, absolute Z score above 3 and absolute modified Z score above 3.5 using median absolute deviation. Zero MAD disables the latter rule.

| Explore option | What it measures |
|---|---|
| Isolation Forest | Unusual points tend to be isolated by fewer random splits. |
| LOF | A point can be sparse relative to its nearest neighbors. |
| DBSCAN | Forms dense neighborhoods and marks unassigned examples as noise. |
| One-Class SVM | Learns a boundary around typical examples. |
| KMeans | Groups observations around three centers. |
| Forecast | Repeats the last nonempty first-column numeric value. Mean absolute successive differences estimate historical one-step error. |

Exploration uses up to 2,000 rows and 25 numeric columns. Detectors use median filling and standardization. They flag rows for human review without deleting them. The forecast follows file order.

## From a question to a model

The last column is initially proposed as the target. Up to 15 distinct values suggests classification. The user must check the choice, especially for numeric codes. Recommendations use simple rules after partitioning. Under 100 training rows the order is Linear, Tree, Forest. Otherwise it is Forest, Linear, Boost. More than 30 input columns overrides either order with Linear, Margin, Forest. Validation determines performance.

| Name | Classification | Regression | Grid |
|---|---|---|---|
| Baseline | Majority class | Mean | Single reference |
| Linear | Logistic regression | Ridge | C or alpha 1, 2, 3 |
| Margin | LinearSVC | LinearSVR | C 1, 2, 3 |
| Neighbors | Neighbor vote | Neighbor average | k 1, 2, 3 |
| Tree | Decision tree | Decision tree | Maximum depth 3, 5, 8 |
| Forest | Random forest | Random forest | 40 trees, same depths |
| Boost | Gradient boosting | Gradient boosting | 40 stages, same depths |

Random search draws two distinct settings per model using the configured seed (default 42). Three selected models plus baseline in grid mode give ten settings and thirty validation fits.

## Preventing leakage

Drop rows without a target. Exclude the target, group, time and user-selected columns. Hash identical feature rows to keep them together. Reserve approximately one fifth of groups or the latest fifth of ordered time values. Reject duplicate crossings, missing split keys, insufficient training variation and unseen validation classes. Choose a group or a time field, never both.

Each of 2–5 grouped or forward validation folds fits its own numeric mean or median, categorical mode, one-hot encoder and optional scaler. Options include within-fold category resampling, quadratic features for up to twelve numeric inputs, TF-IDF up to 300 terms and univariate selection of 75% of transformed inputs. Descriptive cleaning is separate. Features that encode future information must still be excluded manually.

## Evaluation

Rank by mean classification accuracy (higher) or regression mean absolute error (lower), then lower fold standard deviation. Lock one row, refit on training rows and score the reserved data. Training scores measure fit to known examples. Validation supports selection. Only the final test estimates performance on the reserved partition. Another experiment on the same data can reuse this partition.

Classification includes per-class precision, recall, F1, support and confusion counts, plus ROC coordinates where binary labels permit them. Regression includes R², root mean square error and residuals (observed minus predicted). Permutation importance shuffles one feature three times on up to 300 last-fold validation examples. The report includes coefficient magnitudes or tree importances where supported. The scaling comparison flips the setting on identical folds. These are associations.

![Classification evaluation](checkup/Renewals-train-1440.png)

## Reading the new views

Scores of 95 or above show Healthy, 75 to below 95 show Needs attention and lower values show Critical. These are display thresholds for the completeness and uniqueness formula. They do not measure predictive power. Descriptive summaries and training refer to the same retained prefix on large inputs.

Relationships uses complete finite numeric pairs after an optional text filter. Pearson and Spearman report unadjusted exploratory p-values. Plots show at most 500 pairs. Date trends use UTC calendar days and the first 365 daily means. Binary scores include ROC area and average precision for the second ordered class where both classes occur. Regression plots show at most 400 observations. Test results never enter candidate ordering.

Feature preview fits a disposable preprocessing pipeline on the first fold's training examples, including requested resampling. It reports the dimension and up to 50 transformed names. The actual training loop fits fresh pipelines for each candidate and fold. The heatmap uses the first 15 numeric columns. The ranked table covers up to ten strongest defined correlations.

## Report interpretation

Balanced accuracy is mean per-class recall over labels present in the reserved partition. The confusion matrix is ordered by fitted classes. Precision, recall, F1 and support come from the classification report. Average precision summarizes the precision-recall curve with recall increments and should not be confused with trapezoidal integration. For regression, the interface derives MSE by squaring the unrounded RMSE. Only estimators with predict_proba produce a maximum class probability. Stored permutation scores can be negative. Coefficients are absolute magnitudes averaged over class rows, so their signs are unavailable here.

The user selects the supervised task and target. A classification problem can have up to 30 labels subject to class coverage. Clustering, anomaly detection and the one-step last-observation forecast are separate exploration operations. The trained prediction and export workflow is supervised.
