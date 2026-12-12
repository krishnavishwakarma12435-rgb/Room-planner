import unittest

from ai_engine.main import recommend_layout
from ai_engine.constraints import validate_layout
from ai_engine.furniture import Furniture
from ai_engine.room import Room
from ai_engine.grouping import grouped_layout


class InteriorTests(unittest.TestCase):
    def plan(self, length, names):
        sizes = {"Bed": (2, 1.6), "Desk": (1.2, .6), "Wardrobe": (1.2, .6),
                 "Sofa": (1.8, .8), "Chair": (.5, .5), "Table": (1.4, .8)}
        room = {"length": length, "width": 4,
                "window": {"wall": "west", "position": 1.5, "width": 1.5},
                "door": {"wall": "south", "position": length-1.2, "width": .9}}
        furniture = [dict(name=name, width=sizes[name][0], depth=sizes[name][1])
                     for name in names]
        result = recommend_layout(dict(room=room, furniture=furniture,
                                       preferences={"group_furniture": True}))
        self.assertTrue(result["success"])
        self.assertCountEqual(names, [p["name"] for p in result["furniture"]])
        # API sizes are already oriented in world space.
        placed = [Furniture(**dict(p, rotated=False)) for p in result["furniture"]]
        self.assertFalse(validate_layout(Room.from_dict(room), placed))
        return placed

    def test_bedroom(self):
        bed, desk, cabinet = self.plan(5, ["Bed", "Desk", "Wardrobe"])
        self.assertGreaterEqual(bed.x - (desk.x + desk.width), .2)
        self.assertGreaterEqual(cabinet.x - (bed.x + bed.width), .2)
        self.assertLess(desk.x, bed.x)
        self.assertGreater(cabinet.x, bed.x)

    def test_dining(self):
        table, left, right, bottom, top = self.plan(4, ["Table"] + ["Chair"]*4)
        self.assertLess(left.x, table.x)
        self.assertGreater(right.x, table.x)
        self.assertLess(top.y, table.y)
        self.assertGreater(bottom.y, table.y)

    def test_living(self):
        sofa, table, left, right = self.plan(6, ["Sofa", "Table", "Chair", "Chair"])
        self.assertAlmostEqual(sofa.x + sofa.width/2, table.x + table.width/2)
        self.assertGreater(table.y, sofa.y + sofa.depth)

    def test_tight_space_keeps_valid_original(self):
        pieces = [Furniture("a","Table",1.5,1), Furniture("b","Chair",.5,.5,1.5,0)]
        room = Room(2,2)
        self.assertFalse(validate_layout(room, pieces))
        self.assertEqual(grouped_layout(room, pieces, pieces, {}), pieces)
