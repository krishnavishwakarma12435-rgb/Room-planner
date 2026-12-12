# Smart Room Arrangement & Aesthetic Planner

A small, local-first room planner for the B.Tech AI & ML project. Enter a room, add furniture, and receive a suggested top-down arrangement. The planner runs a CSP-style constraint check and bounded hill climbing; it is a basic heuristic and does not guarantee a globally optimal result.

## Requirements

- Python 3.10 or newer
- pip
- No API keys or paid services
- Internet access for the optional Three.js 3D view (the existing 2D planner works without it)

## Run locally

Open a terminal in this `ai-engine` project folder, then run:

```bash
python -m venv .venv
```

Activate the environment:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install dependencies and start the web app:

```bash
pip install -r requirements.txt
python -m backend.app
```

Visit <http://127.0.0.1:5000> and click Create New Room to open the planner. Leave the terminal open while using the site.

After generating a layout, switch between **2D Plan** and **3D View**. The 3D modules are loaded from Three.js 0.187.0 on jsDelivr only when the 3D view is opened. Orbit with a mouse drag or one-finger touch, zoom with the wheel or a two-finger pinch, and pan with a right-drag, shift-scroll, or two-finger drag. Double-click or double-tap furniture to focus it. If WebGL or the CDN is unavailable, the 2D plan remains usable.

## Run tests

```bash
python -m unittest discover -s tests -v
```

## Project structure

```text
ai-engine/
├── ai_engine/            # Input validation, constraints, scoring, search
├── backend/              # Flask app and JSON API
├── frontend/             # HTML, CSS, browser JavaScript
├── tests/                # Engine and API tests
├── data/                 # Reserved for sample JSON data
├── docs/                 # Reserved for project documentation
├── visualization/3d/     # Three.js room, furniture, scene, and camera controls
├── requirements.txt
└── README.md
```

## API format

Send `POST /api/optimize` with JSON. Dimensions are in meters; optional openings use a wall (`north`, `south`, `east`, or `west`), a position along that wall, and a width.

```json
{
  "room": {
    "length": 5,
    "width": 4,
    "door": {"wall": "south", "position": 0.5, "width": 0.9},
    "window": {"wall": "north", "position": 1, "width": 1.2}
  },
  "furniture": [
    {"id": "bed", "name": "Bed", "width": 2, "depth": 1.6},
    {"id": "desk", "name": "Desk", "width": 1.2, "depth": 0.6}
  ],
  "preferences": {"prefer_walls": true, "keep_center_open": true}
}
```

The response includes the room, furniture positions (`x`, `y` from the north-west corner), dimensions, a heuristic score from 0 to 100, and a success message. A valid search result is local to the grid and search limit; it is not a proof that the best possible arrangement was found. Impossible layouts return a clear `success: false` response.
## Interior preview

Select a bedroom, living or dining template on the dashboard to load editable example measurements, including a door and a window. New custom rooms start without openings. The 3D view loads automatically when available. Choose Eye level to look inside or 2D Plan to check the measured footprint. Walls facing the exterior camera are hidden. Decorative objects, curtains and rugs are visual details and do not take part in collision checks.

The optional group_furniture preference tries related placements after CSP and hill climbing. It ranks valid grouping proposals using the existing wall and open-center score. Grouping takes priority over the ungrouped score, so a more useful seating group may have a lower score. If no group fits, the original optimized placement is retained. This is a room preview, not a construction drawing.
