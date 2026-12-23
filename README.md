# Room-planner
An AI-powered web application that optimizes furniture arrangements using CSP and Hill Climbing algorithms. It offers interactive 2D/3D room visualization, personalized interior design suggestions, AI chatbot assistance, room image analysis, voice interaction, and optional Vastu recommendations to create functional and aesthetic living spaces.

## Run Roomly from the repository root

Use Python 3.10+ in PowerShell.

```powershell
Set-Location "Room planner\ai-engine"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s ai-engine
.\.venv\Scripts\python.exe -m unittest discover -s tests
.\.venv\Scripts\python.exe -m flask --app backend.app run --port 5062
```

Open http://127.0.0.1:5062/ and select Create New Room. Flask serves both pages and POST /api/optimize. The ai_engine.py bridge loads ai-engine/main.py without renaming the team folder. The dashboard retains up to six successful sets of inputs in the browser tab. Reopening a plan runs the optimizer again. Three.js loads from jsDelivr on demand and requires WebGL. Use the 2D plan offline.

For a quick check, use a 6 × 4 m room with the default bedroom furniture and add a chair. Confirm four pieces appear in both views. Change both dimensions to 2 m and submit again. The previous plan should disappear and a message should explain that the furniture cannot fit.

## Roomly Studio

The 3D Studio accepts up to 10 pieces per room, or 6 for a bathroom or balcony.
The available floor space may reduce that number. Bath is a bathroom fixture.
Stoves and fridges belong in kitchens. Review detected pieces before generating a layout.

Use **Manage → Save design**, then **Menu → My projects** to reopen designs.
Stay on the same browser, host and port. Studio designs are stored separately by
account on this browser. This is local storage, not encrypted cloud storage.
Old shared designs remain in the original browser storage and are not automatically
assigned to an account. Export edited photos as PNG before leaving.

Run both JavaScript suites from the same directory as the Flask command.

```powershell
node tests/room-tour.test.mjs
node tests/studio-rules.test.mjs
```

The homepage is `Room planner/ai-engine/frontend/index.html`. Opening it with VS Code Live Server displays the interface and photo studio. For accounts, saved room settings and the Python layout API, run the Flask command above and open its URL. The account database is stored at `~/.roomly/accounts.sqlite3`. Set `ROOMLY_ACCOUNT_DB` to use a different location.

Google sign-in is optional. Set `ROOMLY_GOOGLE_CLIENT_ID` and install `google-auth` and `requests` in the Python environment to enable it. Configure the Flask origin in the Google OAuth client settings.
