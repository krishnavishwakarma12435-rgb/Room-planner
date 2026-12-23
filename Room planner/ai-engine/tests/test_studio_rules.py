import unittest
from backend.studio_rules import ROOMS, validate_studio


class StudioRulesTests(unittest.TestCase):
    def test_bath_is_bathroom_only(self):
        for room in ROOMS:
            if room == "Bathroom":
                validate_studio({"type": room}, [{"name": "Bath"}])
            else:
                with self.assertRaises(ValueError):
                    validate_studio({"type": room}, [{"name": "Bath"}])

    def test_capacity_and_missing_items(self):
        for room, (maximum, _) in ROOMS.items():
            items = [{"name": "Plant"}] * maximum
            validate_studio({"type": room}, items)
            for bad in ([], items + items[:1], [None]):
                with self.assertRaises(ValueError):
                    validate_studio({"type": room}, bad)

    def test_untyped_planner_keeps_custom_names(self):
        validate_studio({}, [{"name": "Desk"}])

