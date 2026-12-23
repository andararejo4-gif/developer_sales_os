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


def audio_payload(mime='audio/wav', data=None):
    if data is None:
        data = base64.b64encode(WAV_HEADER).decode('ascii')
    return {'candidates': [{'content': {'parts': [{'inlineData': {'mimeType': mime, 'data': data}}]}}]}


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

    def test_transient_rate_limit_retries_same_model_instead_of_quota_error(self):
        calls = []
        sleeps = []
        rpm_body = json.dumps({'error': {
            'message': 'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests',
            'details': [{'@type': 'type.googleapis.com/google.rpc.RetryInfo', 'retryDelay': '7s'}],
        }}).encode('utf-8')
        def flaky(request, timeout=90):
            calls.append(request.full_url)
            if len(calls) == 1:
                raise urllib.error.HTTPError(request.full_url, 429, 'Too Many Requests', {}, io.BytesIO(rpm_body))
            return FakeResponse(audio_payload())
        with patch.object(voice.urllib.request, 'urlopen', side_effect=flaky), \
             patch.object(voice.time, 'sleep', side_effect=sleeps.append):
            result = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.8-flash-lite-tts'))
        self.assertEqual(len(calls), 2)
        self.assertEqual(result['model'], 'gemini-3.8-flash-lite-tts')
        self.assertFalse(result['cached'])
        self.assertEqual(sleeps, [7.0])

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

    def test_preview_model_allowed_and_profiled(self):
        calls = []
        def ok(request, timeout=90):
            calls.append((request.full_url, json.loads(request.data.decode('utf-8'))))
            return FakeResponse(audio_payload())
        with patch.object(voice.urllib.request, 'urlopen', side_effect=ok):
            result = asyncio.run(voice.generate_narration(
                'Pulang terasa tenang.', model='gemini-3.1-flash-tts-preview'))
        self.assertEqual(len(calls), 1)
        self.assertIn('gemini-3.1-flash-tts-preview', calls[0][0])
        self.assertNotIn('speech_metadata', calls[0][1]['contents'][0]['parts'][0])
        self.assertEqual(result['model'], 'gemini-3.1-flash-tts-preview')
        meta = json.loads((Path(result['audio_path']).parent / 'meta.json').read_text(encoding='utf-8'))
        self.assertEqual(meta['model'], 'gemini-3.1-flash-tts-preview')

    def test_pcm_response_converted_to_wav(self):
        pcm = base64.b64encode(b'\x00\x01' * 100).decode('ascii')
        def fake_run(command, **kwargs):
            Path(command[-1]).write_bytes(WAV_HEADER + b'data')
            return type('Result', (), {'returncode': 0, 'stdout': b''})()
        with patch.object(voice.urllib.request, 'urlopen',
                          return_value=FakeResponse(audio_payload('audio/L16;codec=pcm;rate=24000', pcm))), \
             patch.object(voice.subprocess, 'run', side_effect=fake_run) as run:
            result = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='gemini-3.1-flash-tts-preview'))
        self.assertEqual(result['model'], 'gemini-3.1-flash-tts-preview')
        command = run.call_args.args[0]
        self.assertIn('24000', command)
        self.assertIn('pipe:0', command)
        self.assertEqual(command[command.index('pipe:0') - 1], '-i')
        self.assertTrue(Path(result['audio_path']).read_bytes().startswith(b'RIFF'))

    def test_edge_tts_free_model_uses_own_voice_and_cache(self):
        commands = []
        def fake_run(command, **kwargs):
            commands.append(command)
            if 'edge_tts' in command:
                Path(command[command.index('--write-media') + 1]).write_bytes(b'ID3fake')
            else:
                Path(command[-1]).write_bytes(WAV_HEADER + b'data')
            return type('Result', (), {'returncode': 0, 'stdout': b''})()
        with patch.object(voice.subprocess, 'run', side_effect=fake_run):
            first = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='edge-tts'))
            again = asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='edge-tts'))
        self.assertEqual(first['model'], 'edge-tts')
        self.assertEqual(first['voice'], 'id-ID-GadisNeural')
        self.assertFalse(first['cached'])
        self.assertTrue(again['cached'])
        self.assertEqual(len(commands), 2)
        self.assertIn('--voice', commands[0])
        self.assertIn('id-ID-GadisNeural', commands[0])
        self.assertIn('--rate=-8%', commands[0])
        with self.assertRaises(ValueError):
            asyncio.run(voice.generate_narration('Pulang terasa tenang.', model='edge-tts', voice='Aoede'))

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
