# Safisha: clean a messy spreadsheet (demo app)

Drop in a CSV and get a clean one back. Everything runs in the browser and nothing is uploaded.

**Live:** https://danny3929.github.io/safisha-csv/

- Names get proper capitals, emails go lower case, Kenyan phone numbers become +254..., day-first dates become YYYY-MM-DD (31/02 is flagged, not guessed), and amounts drop the "KES", "Ksh" and commas.
- Empty rows and duplicate rows are removed. Cells it cannot fix are flagged "check by hand" instead of being changed.
- Reads quoted fields, commas and line breaks inside cells, and semicolon files from Excel.
- Tests: `node --test` runs 7 checks in `clean.test.mjs`.

Sample data is made up. Demo by Dan M.
