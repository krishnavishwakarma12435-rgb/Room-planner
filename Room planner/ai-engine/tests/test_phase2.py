import unittest
from ai_engine.main import recommend_layout
from ai_engine.furniture import Furniture as F
from ai_engine.room import Room
from ai_engine.routes import walking_access
from ai_engine.scoring import score_layout
from ai_engine.hill_climbing import _neighbors
from ai_engine.constraints import is_valid_layout


class PhaseTwoTests(unittest.TestCase):
    def setUp(self):
        self.room = Room.from_dict(dict(length=5,width=4,
            door=dict(wall='west',position=1.5,width=1)))
        self.desk = F('d','Desk',1,.6,4,1.5)

    def test_exact_fit(self):
        result = recommend_layout(dict(room=dict(length=2.4,width=2),
            furniture=[dict(name='Cabinet',width=.8,depth=2) for _ in range(3)]))
        self.assertTrue(result['success'])
        self.assertEqual(sorted(round(i['x'],2) for i in result['furniture']),[0,.8,1.6])

    def test_access(self):
        self.assertIsNotNone(walking_access(self.room,[self.desk])['d'])
        wall = F('b','Divider',.25,4,2,0)
        self.assertIsNone(walking_access(self.room,[wall,self.desk])['d'])

    def test_detour(self):
        wall = F('b','Divider',.25,3,2,0)
        direct = walking_access(self.room,[self.desk])['d']
        self.assertGreater(walking_access(self.room,[wall,self.desk])['d'],direct)

    def test_unknown(self):
        self.assertIsNone(walking_access(Room(5,4),[self.desk]))

    def test_score_range(self):
        self.assertEqual(score_layout(Room(5,4),[F('a','Bed',2,1,0,0)]),100)
        self.assertEqual(score_layout(Room(5,4),[]),0)

    def test_dining(self):
        table = F('t','Table',1.4,.8,1.8,1.6)
        chair = F('c','Chair',.5,.5,1.15,1.7)
        self.assertGreater(score_layout(self.room,[table,chair]),
                           score_layout(self.room,[table,chair.placed(0,0)]))

    def test_moves(self):
        room = Room(5,4)
        pieces = [F('a','Bed',2,1),F('b','Desk',1,.5,3,0)]
        moves = list(_neighbors(room,pieces,0,.25))
        self.assertTrue(any(m[0].rotated for m in moves))
        self.assertTrue(any(m[0].x==3 and m[1].x==0 for m in moves))
        self.assertTrue(all(is_valid_layout(room,m) for m in moves))

    def test_repeatable(self):
        payload = dict(room=dict(length=5,width=4),furniture=[dict(name='Desk',width=1,depth=.6)])
        first = recommend_layout(payload)
        self.assertEqual(first,recommend_layout(payload))
        self.assertIsNone(first['walking_distances_m'])
        self.assertNotIn('door_access',first['score_breakdown'])
