import io
import unittest
from unittest.mock import patch
from backend.app import app
from backend.local_render import dimensions
from backend.makeover import slot


@patch('backend.makeover.ready', return_value=True)
class RoomEditTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.path = '/api/room-makeover'

    def edit(self, **changes):
        fields = {'style':'Warm natural', 'room':'Living Room', 'mode':'subtle',
                  'image':(io.BytesIO(b'sample'),'room.jpg')}
        fields.update(changes)
        return self.client.post(self.path, headers={'X-Roomly-Edit':'local'}, data=fields)

    def test_no_cloud_fallback(self, ready):
        ready.return_value = False
        self.assertEqual(self.client.get(self.path).json, {'enabled':False, 'engine':'local'})
        self.assertEqual(self.edit().status_code,503)

    def test_localhost_required(self, ready):
        self.assertFalse(self.client.get(self.path, base_url='http://example.com').json['enabled'])
        self.assertEqual(self.client.post(self.path).status_code,403)
        self.assertEqual(self.client.post(self.path,headers={'X-Roomly-Edit':'local',
                         'Origin':'https://example.org'}).status_code,403)

    def test_invalid_options(self, ready):
        self.assertEqual(self.edit(mode='unsupported').status_code,400)
        self.assertEqual(self.edit(style='unknown').status_code,400)

    def test_no_concurrent_jobs(self, ready):
        with slot:
            self.assertEqual(self.edit().status_code,429)

    def test_render_response(self, ready):
        with patch('backend.makeover.render',return_value='local-image') as render:
            response = self.edit(mode='creative')
            render.assert_called_once_with(b'sample','Warm natural','Living Room','creative')
            self.assertEqual(response.json['image'],'local-image')
            self.assertEqual(response.headers['Cache-Control'],'no-store')

    def test_bad_input_releases_lock(self, ready):
        with patch('backend.makeover.render',side_effect=ValueError('Invalid room photo.')):
            self.assertEqual(self.edit().status_code,400)
            self.assertFalse(slot.locked())

    def test_orientation_and_scaling(self, ready):
        for width,height in [(1920,1080),(512,512),(720,1280),(1200,400)]:
            w,h=dimensions(width,height)
            self.assertEqual((w%8,h%8),(0,0))
            self.assertAlmostEqual((w/h)/(width/height),1,delta=.03)
