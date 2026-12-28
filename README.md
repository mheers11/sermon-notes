# Sermon notes for The Church Gathering

A plain website: no server, no accounts, no build step. Upload this whole folder to any web host.
The plain address always opens the latest sermon whose Sunday has arrived.

## Each week
1. Add `sermons/<name>.json` (points, verses, notes boxes).
2. Add one line for it at the top of `sermons/index.json`.
A sermon can be uploaded early. It becomes the main page on its date. `"draft": true` keeps it from ever becoming the main page.

Blanks are written `[[b-value:value|worth]]`: a short id, the answer shown, then other accepted answers.
Never change an id after a page is live. People's saved notes are filed under it.

## Each series
Add `themes/<name>.json` (colors, fonts, artwork) and its files in `art/` and `fonts/`.
Fonts need both .woff2 (screen) and .ttf (PDF).
