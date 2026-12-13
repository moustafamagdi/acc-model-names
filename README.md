# ACC Model Names

A browser bookmarklet for Autodesk Model Coordination. Drag **ACC Model Names** from the installation page to your bookmarks bar, open the ACC Clashes page, and click the bookmark.

Automatically removes `SAAD-PL1-DCID-200-MIS-DDE` and text after `.rvt` (keeping the extension) from model labels in the clash matrix and model dropdown. Optional display aliases are stored in browser local storage. Hover labels to view their available original names.

Runs locally in the current page without external libraries or API requests. Does not rename models on Autodesk servers. Re-run after a page reload. ACC page structure changes may require updates. Not affiliated with Autodesk.

## Build

Requires Node.js. Run `node build.cjs` to regenerate `index.html`, `Install.html`, and the bookmarklet URL from `model-names.js`.

GitHub Pages serves `index.html` from the root of `main`.
