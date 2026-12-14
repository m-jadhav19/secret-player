# Run Player Unknown locally

Project path (source of truth for edits):

`C:\Users\Mandar Jadhav\Documents\Projects\secret-player`

```powershell
cd "C:\Users\Mandar Jadhav\Documents\Projects\secret-player"
npm install
# Ensure DATABASE_URL is unset so PGlite is used locally
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
npm run dev
```

Open http://127.0.0.1:4173

No database setup needed for local — PGlite is used when `DATABASE_URL` is unset.

This tree is the newest dark Apple UI build with interactive motion (proximity bar, reveal heat, win celebrate/shimmer, dock keyboard polish). Further work should stay on this PC folder (not cloud).
