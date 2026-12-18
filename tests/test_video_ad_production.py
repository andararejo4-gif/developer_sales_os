import asyncio
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
import video_ad_production as production


def plan(count=2):
    return {'title': 'Rumah', 'characterReferences': [{'name': 'A', 'imagePrompt': 'Person'}],
            'scenes': [{'hook': 'Hook', 'imagePrompt': f'Room {i}', 'videoPrompt': 'Slow pan',
                        'narration': f'Narasi {i}', 'subtitle': f'Narasi {i}',
                        'shotType': 'FACADE_HERO', 'light': 'BLUE_HOUR', 'motion': 'push_in',
                        'durationSec': 5, 'referenceKey': f'N0{6 + i}', 'referenceFile': f'rv2-N0{6 + i}.jpg'}
                       for i in range(count)]}


def story_plan():
    base = plan(2)
    base['ttsModel'] = 'gemini-3.8-flash-lite-tts'
    base['continuity'] = {
        'character': 'Rina, wanita 30-an, blus krem.',
        'route': 'Gerbang, jalan paving, fasad rumah.',
        'lightRule': 'EDU blue hour, marketing golden hour.',
        'cameraRule': 'Kamera mengikuti pelan tanpa lompatan POV.',
    }
    roles = ['EDU', 'CTA']
    for scene, role in zip(base['scenes'], roles):
        scene['sceneRole'] = role
        scene['educationPoint'] = 'Lingkungan tenang adalah kriteria pertama.' if role == 'EDU' else ''
        scene['referenceArchitecture'] = 'Japandi two-storey townhouse with mono-pitch roof and ivory stucco facade.'
    return base


class ProductionTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.root_patch = patch.object(production, 'ROOT', root / 'jobs')
        self.root_patch.start()
        self.addCleanup(self.root_patch.stop)
        self.refs_patch = patch.object(production, 'FLOW_REF_DIR', root / 'flow-refs')
        self.refs_patch.start()
        self.addCleanup(self.refs_patch.stop)
        self.env_patch = patch.object(production, 'MEDIA_ENV', root / 'media.env')
        self.env_patch.start()
        self.addCleanup(self.env_patch.stop)
        production.MEDIA_ENV.write_text('HERMES_MEDIA_PAUSED=false\n')
        self.process_env = patch.dict(production.os.environ, {'HERMES_MEDIA_PAUSED': 'false'})
        self.process_env.start()
        self.addCleanup(self.process_env.stop)
        self.subtitles = patch.object(production.composer, '_subtitle_image', return_value='ok')
        self.subtitles.start()
        self.addCleanup(self.subtitles.stop)

    def job(self, state='queued', value=None):
        production.ROOT.mkdir(mode=0o700, exist_ok=True)
        job_id = 'a' * 32
        production._directory(job_id).mkdir(mode=0o700)
        job = {'id': job_id, 'state': state, 'message': '', 'plan': value or plan(),
               'scenes': [{'index': i + 1, 'state': 'queued', 'message': ''} for i in range(len((value or plan())['scenes']))]}
        production._save(job)
        return job

    async def test_order_and_verified_output(self):
        job = self.job()
        events = []
        async def synth(text, **kwargs):
            events.append(('voice', text, kwargs.get('model')))
            return {'audio_path': text}
        async def submit(prompt, confirm_paid=False, references=None):
            events.append(('submit', prompt, confirm_paid, references))
            return {'id': str(len([e for e in events if e[0] == 'submit']))}
        async def download(job_id, index, token):
            events.append(('download', job_id, index, token))
            return {'path': 'image' + job_id, 'quality': 'original'}
        def compose(scenes, directory, target_duration):
            events.append(('compose', [(str(s.visual_path), str(s.audio_path), s.subtitle) for s in scenes], target_duration))
            (directory / 'ad.mp4').write_bytes(b'video')
            (directory / 'ad.srt').write_text('subtitle')
        with patch.object(production.voice, 'generate_narration', side_effect=synth), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.composer, 'compose_ad', side_effect=compose), \
             patch.object(production.flow, 'find_reusable', new=AsyncMock(return_value=None)), \
             patch.object(production.flow, 'submit_prompt', side_effect=submit), \
             patch.object(production.flow, 'get_job', new=AsyncMock(return_value={'state': 'ambiguous'})), \
             patch.object(production.flow, 'list_outputs', new=AsyncMock(side_effect=[
                 RuntimeError('Pernyataan bahwa gambar selesai belum terdeteksi; periksa VNC.'),
                 [{'index': 0, 'token': 'bound'}, {'index': 1, 'token': 'other'}],
                 RuntimeError('Hasil gambar baru belum tersedia.'),
                 [{'index': 0, 'token': 'bound'}, {'index': 1, 'token': 'other'}],
             ])), \
             patch.object(production.asyncio, 'sleep', new=AsyncMock()), \
             patch.object(production.flow, 'download_output', side_effect=download):
            await production._run(job)
        self.assertEqual([e[0] for e in events], ['voice', 'voice', 'submit', 'download', 'submit', 'download', 'compose'])
        self.assertEqual({e[2] for e in events if e[0] == 'voice'}, {production.voice.MODEL})
        self.assertTrue(all(e[2] is True and '9:16' in e[1] for e in events if e[0] == 'submit'))
        self.assertTrue(all('attached reference image' in e[1] for e in events if e[0] == 'submit'))
        self.assertEqual([e[3] for e in events if e[0] == 'submit'], [['rv2-N06.jpg'], ['rv2-N07.jpg']])
        self.assertEqual(events[-1][1], [('image1', 'Narasi 0', 'Narasi 0'), ('image2', 'Narasi 1', 'Narasi 1')])
        self.assertEqual(events[-1][2], 60.0)
        status = await production.get(job['id'])
        self.assertEqual(status['state'], 'completed')
        self.assertEqual(status['tts'], {'model': production.voice.MODEL, 'voice': 'Aoede'})
        self.assertTrue(all(s['quality'] == 'original' for s in status['scenes']))
        self.assertNotIn(str(production.ROOT), json.dumps(status))
        self.assertEqual((await production.file(job['id'], 'video')).name, 'ad.mp4')

    async def test_single_tts_model_continuity_prompt_and_second_reference(self):
        job = self.job(value=story_plan())
        first = Path(self.temp.name) / 'first.jpg'
        second = Path(self.temp.name) / 'second.jpg'
        first.write_bytes(b'\xff\xd8\xff-first')
        second.write_bytes(b'\xff\xd8\xff-second')
        paths = iter([first, second])
        reusable = AsyncMock(return_value=None)
        async def submit(prompt, confirm_paid=False, references=None):
            return {'id': 'flow-' + str(len(references))}
        submit_mock = AsyncMock(side_effect=submit)
        async def download(job_id, index, token):
            return {'path': str(next(paths)), 'quality': 'original'}
        def compose(scenes, directory, target_duration):
            (directory / 'ad.mp4').write_bytes(b'video')
            (directory / 'ad.srt').write_text('subtitle')
        with patch.object(production.voice, 'generate_narration', new=AsyncMock(return_value={'audio_path': 'audio'})) as synth, \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.composer, 'compose_ad', side_effect=compose), \
             patch.object(production.flow, 'find_reusable', new=reusable), \
             patch.object(production.flow, 'submit_prompt', new=submit_mock), \
             patch.object(production.flow, 'get_job', new=AsyncMock(return_value={'state': 'output_candidate'})), \
             patch.object(production.flow, 'list_outputs', new=AsyncMock(return_value=[{'index': 0, 'token': 'bound'}])), \
             patch.object(production.flow, 'download_output', side_effect=download):
            await production._run(job)
        self.assertEqual([call.kwargs.get('model') for call in synth.await_args_list], ['gemini-3.8-flash-lite-tts'] * 2)
        submitted = submit_mock.await_args_list
        self.assertEqual(submitted[0].kwargs['references'], ['rv2-N06.jpg'])
        self.assertNotIn('previous scene frame', submitted[0].args[0])
        second_refs = submitted[1].kwargs['references']
        self.assertEqual(second_refs[0], 'rv2-N07.jpg')
        self.assertRegex(second_refs[1], r'^gen-[0-9a-f]{24}\.jpg$')
        self.assertTrue((production.FLOW_REF_DIR / second_refs[1]).is_file())
        self.assertIn('previous scene frame', submitted[1].args[0])
        self.assertIn('Architecture fidelity: Japandi two-storey townhouse', submitted[1].args[0])
        self.assertIn('Continuity (keep identical across every scene): Rina, wanita 30-an', submitted[1].args[0])
        self.assertEqual(reusable.await_args_list[1].kwargs['references'], second_refs)
        saved = production._load(job['id'])
        self.assertEqual(saved['tts']['model'], 'gemini-3.8-flash-lite-tts')
        self.assertEqual(saved['scenes'][1]['continuity_ref'], second_refs[1])
        self.assertEqual(saved['scenes'][0]['tts_model'], 'gemini-3.8-flash-lite-tts')

    async def test_quota_error_stops_before_flow(self):
        job = self.job(value=story_plan())
        calls = []
        async def synth(text, **kwargs):
            calls.append(text)
            if len(calls) == 2:
                raise production.voice.VoiceQuotaError('Kuota model narasi habis.')
            return {'audio_path': 'audio'}
        submit = AsyncMock()
        with patch.object(production.voice, 'generate_narration', side_effect=synth), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.flow, 'submit_prompt', submit):
            with self.assertRaisesRegex(production.voice.VoiceQuotaError, 'Kuota'):
                await production._run(job)
        submit.assert_not_awaited()

    async def test_uncertain_submission_is_not_retried_and_restart_fails(self):
        job = self.job()
        submit = AsyncMock(side_effect=RuntimeError('input uncertain'))
        with patch.object(production.voice, 'generate_narration', new=AsyncMock(return_value={'audio_path': 'audio'})), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.flow, 'find_reusable', new=AsyncMock(return_value=None)), \
             patch.object(production.flow, 'submit_prompt', submit):
            with self.assertRaisesRegex(RuntimeError, 'uncertain'):
                await production._run(job)
        self.assertEqual(submit.await_count, 1)
        status = await production.get(job['id'])
        self.assertEqual(status['state'], 'failed')
        self.assertIn('tidak dijalankan ulang', status['scenes'][0]['message'])
        self.assertEqual(submit.await_count, 1)

    async def test_too_long_audio_fails_before_flow(self):
        long_plan = plan(8)
        for index, scene in enumerate(long_plan['scenes']):
            scene['narration'] = scene['subtitle'] = f'Ini narasi adegan nomor {index + 1} untuk keluarga'
        job = self.job(value=long_plan)
        submit = AsyncMock()
        with patch.object(production.voice, 'generate_narration', new=AsyncMock(return_value={'audio_path': 'audio'})), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=8.5), \
             patch.object(production.flow, 'submit_prompt', submit):
            with self.assertRaisesRegex(ValueError, '60 detik'):
                await production._run(job)
        submit.assert_not_awaited()

    async def test_narration_anomaly_regenerates_with_same_model_then_fails_before_flow(self):
        job = self.job()
        calls = []
        async def synth(text, **kwargs):
            calls.append(kwargs)
            return {'audio_path': 'audio'}
        submit = AsyncMock()
        with patch.object(production.voice, 'generate_narration', side_effect=synth), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=20), \
             patch.object(production.flow, 'submit_prompt', submit):
            with self.assertRaisesRegex(ValueError, 'terlalu cepat atau lambat'):
                await production._run(job)
        self.assertEqual([call.get('model') for call in calls], [production.voice.MODEL] * 2)
        self.assertTrue(calls[1].get('use_cache') is False)
        submit.assert_not_awaited()

    async def test_flow_uncertain_status_and_timeout_do_not_resubmit(self):
        for status, timeout in [({'state': 'start_uncertain', 'message': 'mulai tidak pasti'}, 600),
                                ({'state': 'unobserved'}, 0)]:
            with self.subTest(status=status):
                job = self.job() if not production.ROOT.exists() else production._load('a' * 32)
                submit = AsyncMock(return_value={'id': 'flow-job'})
                with patch.object(production.voice, 'generate_narration', new=AsyncMock(return_value={'audio_path': 'audio'})), \
                     patch.object(production.composer, '_input_file', side_effect=Path), \
                     patch.object(production.composer, '_wav_duration', return_value=5), \
                     patch.object(production.flow, 'find_reusable', new=AsyncMock(return_value=None)), \
                     patch.object(production.flow, 'submit_prompt', submit), \
                     patch.object(production.flow, 'get_job', new=AsyncMock(return_value=status)), \
                     patch.object(production, 'FLOW_TIMEOUT', timeout):
                    with self.assertRaises((RuntimeError, TimeoutError)):
                        await production._run(job)
                self.assertEqual(submit.await_count, 1)

    async def test_reuses_existing_flow_output_without_paid_submit(self):
        job = self.job()
        submitted = AsyncMock()
        def compose(scenes, directory, target_duration):
            (directory / 'ad.mp4').write_bytes(b'video')
            (directory / 'ad.srt').write_text('subtitle')
        with patch.object(production.voice, 'generate_narration', new=AsyncMock(return_value={'audio_path': 'audio'})), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.composer, 'compose_ad', side_effect=compose), \
             patch.object(production.flow, 'find_reusable', new=AsyncMock(side_effect=[
                 {'job_id': 'flow-old-1', 'path': 'cached-1.jpg', 'quality': 'original'},
                 {'job_id': 'flow-old-2', 'path': 'cached-2.jpg', 'quality': 'preview'},
             ])), \
             patch.object(production.flow, 'submit_prompt', submitted):
            await production._run(job)
        submitted.assert_not_awaited()
        status = await production.get(job['id'])
        self.assertEqual(status['state'], 'completed')
        self.assertEqual([s['quality'] for s in status['scenes']], ['original', 'preview'])
        saved = production._load(job['id'])
        self.assertEqual([s['flow_id'] for s in saved['scenes']], ['flow-old-1', 'flow-old-2'])
        self.assertEqual([s['submission'] for s in saved['scenes']], ['reused', 'reused'])

    async def test_confirmation_and_pause_prevent_paid_submission(self):
        with self.assertRaisesRegex(ValueError, 'Persetujuan'):
            await production.start(plan(), False)
        job = self.job()
        submit = AsyncMock()
        async def synth(text, **kwargs):
            production.MEDIA_ENV.write_text('HERMES_MEDIA_PAUSED=true\n')
            return {'audio_path': 'audio'}
        with patch.object(production.voice, 'generate_narration', side_effect=synth), \
             patch.object(production.composer, '_input_file', side_effect=Path), \
             patch.object(production.composer, '_wav_duration', return_value=5), \
             patch.object(production.flow, 'find_reusable', new=AsyncMock(return_value=None)), \
             patch.object(production.flow, 'submit_prompt', submit):
            with self.assertRaisesRegex(RuntimeError, 'dijeda'):
                await production._run(job)
        submit.assert_not_awaited()

    async def test_pause_and_invalid_subtitle_rejected_before_job(self):
        production.MEDIA_ENV.write_text('HERMES_MEDIA_PAUSED=true\n')
        with self.assertRaisesRegex(RuntimeError, 'dijeda'):
            await production.start(plan(), True)
        production.MEDIA_ENV.unlink()
        with self.assertRaisesRegex(RuntimeError, 'tidak tersedia'):
            await production.start(plan(), True)
        production.MEDIA_ENV.write_text('HERMES_MEDIA_PAUSED=false\n')
        with patch.object(production.composer, '_subtitle_image', side_effect=ValueError('terlalu panjang')):
            with self.assertRaisesRegex(ValueError, 'Subtitle adegan 1'):
                await production.start(plan(), True)
        self.assertFalse(production.ROOT.exists())

    async def test_invalid_plan_metadata_rejected_before_job(self):
        for key, value in [('referenceFile', '../rv2-N06.jpg'), ('motion', 'whip'), ('durationSec', 20), ('sceneRole', 'PROMO')]:
            bad = plan()
            bad['scenes'][0][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                await production.start(bad, True)
        for mutate in (
            lambda p: p.update(ttsModel='unknown-model'),
            lambda p: p.update(continuity={'character': 'A'}),
            lambda p: (p['scenes'][0].update(sceneRole='CTA'), p['scenes'][1].update(sceneRole='EDU')),
        ):
            bad = story_plan()
            mutate(bad)
            with self.subTest(bad=bad.get('ttsModel')), self.assertRaises(ValueError):
                await production.start(bad, True)
        self.assertFalse(production.ROOT.exists())

    async def test_file_rejects_traversal_symlink_and_unfinished(self):
        job = self.job('completed')
        with self.assertRaises(ValueError):
            await production.file('../outside', 'video')
        with self.assertRaises(ValueError):
            await production.file(job['id'], '../video')
        outside = Path(self.temp.name) / 'outside'
        outside.write_bytes(b'private')
        try:
            (production._directory(job['id']) / 'ad.mp4').symlink_to(outside)
        except OSError:
            self.skipTest('symlink unavailable')
        with self.assertRaises(ValueError):
            await production.file(job['id'], 'video')
        job['state'] = 'running'
        production._save(job)
        with self.assertRaises(ValueError):
            await production.file(job['id'], 'subtitle')

    async def test_contact_sheet_artifact_and_qa_file(self):
        from PIL import Image
        root = Path(self.temp.name)
        reference = root / 'ref.png'
        output = root / 'out.png'
        Image.new('RGB', (90, 160), (180, 90, 40)).save(reference)
        Image.new('RGB', (90, 160), (40, 90, 180)).save(output)
        job_dir = root / 'sheet-job'
        job_dir.mkdir()
        with patch.object(production.flow, '_find_local_ref_file', return_value=reference):
            sheet = production._contact_sheet([
                {'role': 'EDU', 'reference': 'rv2-N04.jpg', 'visual': str(output)},
            ], job_dir)
        self.assertTrue(sheet.is_file())
        self.assertEqual(sheet.relative_to(job_dir).as_posix(), 'qa/contact-sheet.jpg')
        with Image.open(sheet) as image:
            self.assertGreater(image.width, 300)
        job = self.job('completed')
        qa = production._directory(job['id']) / 'qa'
        qa.mkdir(mode=0o700)
        (qa / 'contact-sheet.jpg').write_bytes(sheet.read_bytes())
        path = await production.file(job['id'], 'qa')
        self.assertEqual(path.name, 'contact-sheet.jpg')


if __name__ == '__main__':
    unittest.main()
