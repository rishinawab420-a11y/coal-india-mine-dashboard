# Unofficial Coal India Mine Information

A plain HTML, CSS, JavaScript and JSON public-information website, designed for GitHub Pages. The first release is scoped to the requested SECL / Hasdeo area and does not invent mine-level records.

## Pages

- **Home:** daily CIL production and offtake, accident summary, and search.
- **Companies & mines:** Company → Area → Mine filters, currently scoped to SECL / Hasdeo.
- **Hasdeo profile:** mine details, reported gas, contractors, operations and incident history; unavailable values display `Public data nahi mila`.
- **Safety information:** general roof-fall, gas, inundation, fire, and dumper hazard awareness. This is not site-specific guidance.
- **Submit information:** upload a small JSON proposal in the browser, validate required Hasdeo scope/source/date fields, preview it, and download a reviewed copy to attach to a public GitHub issue. Submissions are not published automatically.

Every page identifies the site as unofficial. Figures are displayed only with a source and the source-reported publication date. There are no preloaded production, accident, fatality, mine, gas, employee, or contractor figures. No internal mine or ventilation plans are included.

## GitHub Pages

GitHub Pages is configured to publish the repository root from `main`. A push to `main` triggers GitHub's Pages build and deployment; check **Actions → pages build and deployment** for a successful run. The published URL is <https://rishinawab420-a11y.github.io/coal-india-mine-dashboard/>. If Pages settings are changed, restore **Settings → Pages → Deploy from a branch → `main` / `/(root)`**.

The Pages build completed successfully for this release. Use the local validation commands below to check JSON and scripts; the standard Pages build publishes the static files.

## Daily public-data update

`.github/workflows/update-public-data.yml` runs daily at 01:25 UTC and can also be started manually. It checks the CMPDI Coal Dashboard URL supplied for this project: <https://coaldashboard.cmpdi.co.in/dashboard.php>.

The updater changes only CIL daily production and offtake values when it can read an explicitly dated HTML table with both metrics and explicit units. It is intentionally fail-closed: a network error, changed page layout, missing date, missing unit, or unrecognized value leaves the old value and date untouched. A new accepted figure carries its source URL, reporting date, and retrieval time in `data/operations.json`. It does not update Hasdeo mine data, safety records, or other figures.

The source could not be reached from the implementation environment because external DNS resolution was unavailable. The first GitHub Actions run received HTTP 403 from the CMPDI dashboard. No access-control workaround is attempted; the updater leaves values and dates unchanged. Figures therefore remain `Public data nahi mila` until the publisher permits access or provides another public dated feed in a supported format.

## Local test

From the repository root, start a local static server because the pages fetch JSON:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Check the mobile menu, search, company/area filters, unavailable profile fields, safety cards, and source/date labels. The location panel must not show a marker until verified coordinates are added to the JSON.

Run the workflow checks locally:

```sh
python -m json.tool data/operations.json >/dev/null
python -c "import ast; ast.parse(open('scripts/update_public_data.py', encoding='utf-8').read())"
node --check assets/js/app.js
python scripts/update_public_data.py
```

The last command leaves existing values and dates unchanged if the public source is unavailable or not in the supported table format.

## Contributing public information

Use **Submit information** to upload a JSON file with a `records` array. The uploader accepts only the current Hasdeo scope, an allowlist of mine-information fields, HTTPS source links, valid `YYYY-MM-DD` publication dates, and units for numeric capacity/production/lease-area values. It validates and previews in your browser; the selected file is not sent to or stored by the website. Download the checked proposal and attach it to the public GitHub issue for maintainer review. No submission is added to the site without source verification and a reviewed repository change.

GitHub issues and attachments may be public. Never submit employee personal data, confidential or internal company information, internal mine plans, or ventilation plans.

## Sources and limitations

- [CMPDI Coal Dashboard](https://coaldashboard.cmpdi.co.in/dashboard.php) — intended public daily source; currently not verified in this environment.
- [SECL official website](https://www.secl-cil.in/) — official source to check when verifying company, area, and mine details.
- [Directorate General of Mines Safety](https://www.dgms.gov.in/) — general official safety reference.
- [OpenStreetMap](https://www.openstreetmap.org/) — map tiles are shown only after verified location coordinates are added.

The official source pages could not be fetched in the implementation environment. Hasdeo area membership, individual mine identity, location, mine type, mining method, lease area, capacity, production, gas reporting, contractors, accident history, and fatality history remain unverified and are not represented as facts. Safety copy is general awareness, not regulatory advice or a substitute for DGMS rules, mine-specific approved procedures, or qualified personnel.

Do not add personal employee information, confidential operational data, internal mine plans, or ventilation plans to this public repository.
