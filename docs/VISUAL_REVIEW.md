# Visual review

## DataDoctor checkup

Compare the [PDF render](checkup/reference.png) with the [signed-in page](checkup/signed-1440.png) in the [side-by-side capture](checkup/comparison.png). The original site opened on [sign-in](checkup/before-home.png) with a separate [upload screen](checkup/before-upload.png). The new [guest page](checkup/home-1440.png) includes an interactive [treated chart](checkup/treated-1440.png). The chart uses illustrative records. Actual inspection opens a private project.

The source is a single tall page rendered at 2880 × 5456 and compared at 1440 × 2728. At 1440 px wide, the final browser measurements place the blue section at y=1020, cream at y=1583 and footer at y=2502. These match the rendered reference boundaries. The patient chart is 1248 × 486 at y=459. The treated chart loses one 56 px row when the duplicate is removed. The palette uses #ff5935, #2c35d8, #fff9ee and #14122a with yellow, mint and pink accents. The mascot expressions are hand-drawn SVGs. Font metrics and linework differ slightly. Sign-in state changes the top action and signed-in users get a project shortcut. The file card starts empty. Its controls and height adapt to actual selections, upload limits, workbook sheets and errors.

### Responsive captures

[1920](checkup/home-1920.png) · [1440](checkup/home-1440.png) · [1280](checkup/home-1280.png) · [1024](checkup/home-1024.png) · [768](checkup/home-768.png) · [390](checkup/home-390.png)

The mobile layout keeps the chart horizontally scrollable inside its frame and stacks intake and treatment cards. The [desktop preview](alignment/preview-light-1440.png) and [mobile preview](alignment/preview-dark-390.png) show the approval controls. The browser checks compare button heights, positions, scroll bounds and document widths.

### Verification on 13 December 2026

`npm run check:ready` and `npm run verify` each exited 0 with host loopback access. The build and 49 tests passed (2 client, 7 server, 36 Python and 4 Playwright). The previous journeys remain in the suite. The new browser journey covers the chart, navigation, drag and drop, authentication, samples and treatment routing. Both classification and regression journeys passed through prediction and ZIP download. The assistant assertion accepts either the local model or its evidence fallback. Chrome width checks passed at all six listed widths. The alignment journey also checked both themes.

### Application screens

[Sign in](checkup/sign-in-1440.png) · [Dashboard](checkup/Renewals-overview-1440.png) · [Intake](alignment/upload-light-1440.png) · [Data health](checkup/Renewals-understand-1440.png) · [Ask DataDoctor](checkup/Renewals-assistant-1440.png) · [Explore](checkup/Renewals-explore-1440.png) · [Model selection](checkup/Renewals-models-1440.png) · [Training](checkup/Renewals-train-1440.png) · [Prediction](checkup/Renewals-predict-1440.png) · [Export](checkup/Renewals-export-1440.png)

### Preserved workflow

- Session authentication, project isolation, library, experiment history, guided and advanced modes, local assistant with evidence and fallback.
- Large uploads, sheet discovery, profiling, cleaning choices, paginated preview, approval, rejection, undo and version restoration.
- Exploration, statistics, features, recommendations, classification, regression, clustering, anomaly detection, existing forecasting, parameter search and explainability.
- Individual and batch inference, original and cleaned data, scripts, notebooks, models, project ZIPs and supervised startup and shutdown.

The default modern file limit is 250 decimal MB. Legacy XLS has a 20 MB ceiling. Large inputs use a bounded prefix of up to 20,000 rows for analysis. The optional 500 MB setting has no full-size verification here. Preparing a workbook or failing an upload can leave an empty project. See [technical limits](KNOWN_LIMITATIONS.md).

### Final inspection

Reviewed the [running worker](checkup/Renewals-progress-1440.png), [feature weights](checkup/Renewals-explain-1440.png), [history](checkup/Renewals-history-1440.png), [dark dashboard](checkup/Renewals-dark-1440.png), [settings](alignment/settings.png), [approval footer](alignment/footer-light-1440.png) and [mobile prediction](checkup/Renewals-predict-390.png). The worker capture shows startup before the first completed fold. The settings indicators were pale on cream and now inherit the panel foreground. Distribution axes, labels and tooltips use theme colors. The table scrolls inside the preview and mobile actions stack. The landing illustration and auth screens retain the fixed brand palette.

Chrome checks cover six viewport widths and two themes on intake and cleaning. Representative screens were inspected manually. This does not certify all devices, browsers or assistive technology. The comparison uses a rendered PDF page alongside live React output. The reference artwork is included for review only. Confirm sharing rights before making reference images public.

### Original design implementation files

- In `client/src`, the redesign adds `Landing.jsx`, `Mascot.jsx` and `clinic.css`, and updates `main.jsx`, `Shell.jsx`, `Projects.jsx`, `Upload.jsx`, `Analytics.jsx`, `Distribution.jsx`, `Stage.jsx` and `Guide.jsx`.
- In `server/src`, `app.js` and `uploads.js` share upload configuration with the public page.
- In `tests/e2e`, `checkup.spec.js` covers the landing journey. `alignment.spec.js` and `studio.spec.js` use the updated routes and labels.
- Documentation includes `README.md`, `docs/API.md`, this review and screenshots under `docs/checkup` and `docs/alignment`.
