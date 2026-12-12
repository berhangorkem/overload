# Overload

Kişisel antrenman takibi için telefona kurulabilen web uygulaması (PWA). / A personal workout tracker you can install on your phone (PWA).

- Haftalık program (düzenlenebilir) / editable weekly program
- Set / kilo / tekrar girişi, son seferki değerler hazır gelir / last-time values prefilled
- Egzersiz bazında ilerleme grafikleri ve kişisel rekorlar / progress charts and PRs
- Veriler telefonda saklanır (IndexedDB), JSON yedekleme / data lives on the device, JSON backup
- Türkçe (varsayılan) ve English

Teknik detaylar: [SPEC.md](SPEC.md)

## Development

Node 22 LTS.

```sh
npm install
npm run dev          # http://localhost:5173
npm test -- --run    # unit tests
npm run typecheck
npm run build        # tsc + vite build -> dist/ (manifest, service worker, icons)
npm run preview      # serve dist/
```

Preview under the production base path:

```sh
BASE_PATH=/overload/ npm run build && BASE_PATH=/overload/ npm run preview
# open http://localhost:4173/overload/
```

Icons are generated from `public/icon.svg` (`npm run icons`) and the PNG/ICO outputs are committed.
`VITE_REPO=memory npm run dev` runs with an in-memory repository (no IndexedDB).

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` tests, builds with `BASE_PATH=/overload/` and deploys on every push to `main`.

One-time setup on GitHub: **Settings -> Pages -> Build and deployment -> Source: GitHub Actions**.
The app is then served at `https://<username>.github.io/overload/`.

If the repository is renamed, change `BASE_PATH` in the workflow (the only place).
IndexedDB is stored per origin: pick the final URL once and keep it. Moving to another host starts with an empty database; use export/import to move data.

## Backups

All data lives in the browser on the device. Export a JSON backup from Settings regularly (the app reminds you after 7 days).
On iPhone, install the app to the home screen **before** logging real workouts: Safari and the home screen app have separate storage.
