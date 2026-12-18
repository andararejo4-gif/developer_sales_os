import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
import auth
import video_ad_routes as routes


class ProductionRoutesTest(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(routes.router)
        self.client = TestClient(app)
        self.app = app

    def test_auth_required(self):
        self.assertIn(self.client.post('/api/video-ad/production', json={'plan': {}, 'confirm_paid': True}).status_code, (401, 403))

    def test_pause_reported_without_production(self):
        self.app.dependency_overrides[auth.require_auth] = lambda: 'test'
        with patch.object(routes.video_ad_production, 'start', new=AsyncMock(side_effect=RuntimeError('Produksi media sedang dijeda.'))) as start:
            response = self.client.post('/api/video-ad/production', json={'plan': {}, 'confirm_paid': True})
        self.assertEqual(response.status_code, 503)
        self.assertIn('dijeda', response.json()['detail'])
        start.assert_awaited_once_with({}, True)

    def test_file_cannot_be_selected_by_user_path(self):
        self.app.dependency_overrides[auth.require_auth] = lambda: 'test'
        response = self.client.get('/api/video-ad/production/job/elsewhere')
        self.assertEqual(response.status_code, 422)


if __name__ == '__main__':
    unittest.main()
