# Room-planner
An AI-powered web application that optimizes furniture arrangements using CSP and Hill Climbing algorithms. It offers interactive 2D/3D room visualization, personalized interior design suggestions, AI chatbot assistance, room image analysis, voice interaction, and optional Vastu recommendations to create functional and aesthetic living spaces.

## Run Roomwise from the repository root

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
