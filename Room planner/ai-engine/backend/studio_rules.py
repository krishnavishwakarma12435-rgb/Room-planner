"""Validate typed Studio requests while retaining the general planner API."""
ROOMS = {
    "Living Room": (10, {"Sofa", "Chair", "Table", "TV Unit", "Bookshelf", "Cabinet", "Plant"}),
    "Bedroom": (10, {"Bed", "Wardrobe", "Chair", "Table", "TV Unit", "Cabinet", "Bookshelf", "Plant", "Sofa"}),
    "Kids Room": (10, {"Bed", "Wardrobe", "Chair", "Table", "Cabinet", "Bookshelf", "Plant"}),
    "Home Office": (10, {"Chair", "Table", "Bookshelf", "Sofa", "Cabinet", "Plant"}),
    "Study Room": (10, {"Chair", "Table", "Bookshelf", "Cabinet", "Plant"}),
    "Dining Room": (10, {"Chair", "Table", "Cabinet", "Plant"}),
    "Kitchen": (10, {"Sink", "Stove", "Fridge", "Cabinet", "Table", "Chair", "Plant"}),
    "Bathroom": (6, {"Bath", "Sink", "Cabinet", "Plant"}),
    "Balcony": (6, {"Chair", "Table", "Plant", "Cabinet"}),
}


def validate_studio(room, pieces):
    kind = room.get("type")
    if kind is None:
        return
    if not isinstance(kind, str) or kind not in ROOMS:
        raise ValueError("Choose a supported room type.")
    maximum, allowed = ROOMS[kind]
    if not isinstance(pieces, list) or not 1 <= len(pieces) <= maximum:
        raise ValueError(f"{kind} allows 1 to {maximum} items.")
    for item in pieces:
        name = item.get("name") if isinstance(item, dict) else None
        if not isinstance(name, str) or name not in allowed:
            raise ValueError(f"Check the furniture types for {kind}.")

