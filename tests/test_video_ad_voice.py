import asyncio
import base64
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
import urllib.error
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
import video_ad_voice as voice


WAV_HEADER = b'RIFF\x24\x00\x00\x00WAVEfmt '


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload

    def read(self):
        return json.dumps(self.payload).encode('utf-8')

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def audio_payload():
    data = base64.b64encode(WAV_HEADER).decode('ascii')
    return {'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': 'audio/wav', 'data': data}}]}}]}


class VoiceTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = patch.object(voice, 'ROOT', Path(self.temp.name) / 'voice')
        root.start()
        self.addCleanup(root.stop)
        env = patch.dict(voice.os.environ, {'GEMINI_API_KEY': 'test-key'})
        env.start()
        self.addCleanup(env.stop)
        probe = patch.object(voice, '_probe_duration', return_value=4.5)
        probe.start()
        self.addCleanup(probe.stop)
        loud = patch.object(voice, '_loudness', return_value={'mean_db': -20.0, 'max_db': -3.0})
        loud.start()
        self.addCleanup(loud.stop)

    def test_daily_quota_raises_without_switching_model(self):
        requests = []
        def fail(request, timeout=90):
            requests.append(request.full_url)
            body = io.BytesIO(b'RESOURCE_EXHAUSTED: quota per day limit exceeded on Free Tier')
            raise urllib.error.HTTPError(request.full_url, 429, 'Too Many Requests', {}, body)
        with patch.object(voice.urllib.request, 'urlopen', side_effect=fail), \
             patch.object(voice.time, 'sleep'):
            with self.assertRaises(voice.VoiceQuotaError):
                asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.8-flash-tts'))
        self.assertEqual(len(requests), 1)
        self.assertIn('gemini-3.8-flash-tts', requests[0])
        self.assertNotIn('lite', requests[0])

    def test_cache_is_profiled_by_model_voice_style_and_ignores_legacy(self):
        calls = []
        def ok(request, timeout=90):
            calls.append(request.full_url)
            return FakeResponse(audio_payload())
        with patch.object(voice.urllib.request, 'urlopen', side_effect=ok):
            first = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.8-flash-tts'))
            again = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.8-flash-tts'))
            other = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.8-flash-lite-tts'))
        self.assertEqual(len(calls), 2)
        self.assertFalse(first['cached'])
        self.assertTrue(again['cached'])
        self.assertEqual(again['id'], first['id'])
        self.assertNotEqual(other['id'], first['id'])
        self.assertEqual(other['model'], 'gemini-3.8-flash-lite-tts')
        meta = json.loads((Path(other['audio_path']).parent / 'meta.json').read_text(encoding='utf-8'))
        self.assertEqual(meta['model'], 'gemini-3.8-flash-lite-tts')
        self.assertEqual(meta['style_sha256'], voice.STYLE_SHA256)

        # cache lama tanpa meta.json (model tidak diketahui) tidak dipakai ulang
        legacy = voice.ROOT / 'legacy'
        legacy.mkdir(parents=True)
        (legacy / 'narration.wav').write_bytes(WAV_HEADER)
        (legacy / 'narration.srt').write_text('1\n00:00:00,000 --> 00:00:04,500\nTeks lama\n\n', encoding='utf-8')
        self.assertIsNone(voice._cached('Teks lama', voice.VOICE, voice.MODEL))

    def test_generate_batch_uses_one_model_for_all_scenes(self):
        calls = []
        def ok(request, timeout=90):
            calls.append(request.full_url)
            return FakeResponse(audio_payload())
        with patch.object(voice.urllib.request, 'urlopen', side_effect=ok):
            results = asyncio.run(voice.generate_batch(
                ['Satu kalimat pertama.', 'Dua kalimat berikutnya.'],
                model='gemini-3.8-flash-lite-tts'))
        self.assertEqual(len(results), 2)
        self.assertEqual({item['model'] for item in results}, {'gemini-3.8-flash-lite-tts'})
        self.assertEqual(len(calls), 2)
        self.assertTrue(all('gemini-3.8-flash-lite-tts' in url for url in calls))
        for item in results:
            meta = json.loads((Path(item['audio_path']).parent / 'meta.json').read_text(encoding='utf-8'))
            self.assertEqual(meta['model'], 'gemini-3.8-flash-lite-tts')
            self.assertEqual(meta['voice'], 'Aoede')

    def test_silent_audio_and_unknown_model_rejected(self):
        with patch.object(voice, '_loudness', return_value={'mean_db': -91.0, 'max_db': -91.0}), \
             patch.object(voice.urllib.request, 'urlopen', return_value=FakeResponse(audio_payload())):
            with self.assertRaisesRegex(RuntimeError, 'senyap'):
                asyncio.run(voice.generate_narration('Narasi singkat.'))
        self.assertFalse(voice.ROOT.exists() and any(voice.ROOT.iterdir()))
        with self.assertRaises(ValueError):
            asyncio.run(voice.generate_narration('Narasi singkat.', model='model-lain'))


if __name__ == '__main__':
    unittest.main()
