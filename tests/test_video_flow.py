import base64
import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import video_flow as flow


TARGET = {'id': 'video-tab', 'url': 'https://flow.google.com/project/test',
          'webSocketDebuggerUrl': 'ws://127.0.0.1:9223/test'}


def snapshot(text='', media=None):
    return {'editors': 1, 'editorText': text, 'media': media or [], 'progress': 0, 'alerts': []}


class FakeCDP:
    def __init__(self, target):
        self.events = []
        self.text = ''
        self.clicked = False

    def close(self):
        pass

    def evaluate(self, expression, await_promise=False):
        if 'document.querySelectorAll' in expression and 'const visible' in expression:
            return snapshot(self.text)
        if 'document.activeElement' in expression:
            return True
        if 'Mulai pembuatan' in expression:
            return {'x': 100, 'y': 100}
        raise AssertionError('unexpected browser expression')

    def call(self, method, params):
        self.events.append((method, params))
        if method == 'Input.insertText':
            self.text = params['text']
        elif method == 'Input.dispatchMouseEvent' and params['type'] == 'mouseReleased':
            self.clicked = True


class FlowVideoTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        base = patch.object(flow, 'BASE', Path(self.temp.name))
        base.start()
        self.addCleanup(base.stop)

    def test_confirmation_is_required_before_browser_access(self):
        with patch.object(flow, '_target', side_effect=AssertionError('browser accessed')):
            for consent in (False, None, 1, 'true'):
                with self.subTest(consent=consent), self.assertRaises(ValueError):
                    flow._submit_prompt('prompt', consent)

    def test_confirmed_submit_inserts_then_clicks_without_real_browser(self):
        fake = FakeCDP(TARGET)
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP', return_value=fake):
            job = flow._submit_prompt('contoh prompt', True)
        self.assertTrue(fake.clicked)
        self.assertEqual(job['state'], 'submitted')
        self.assertEqual([event[0] for event in fake.events], ['Input.insertText', 'Input.dispatchMouseEvent', 'Input.dispatchMouseEvent', 'Input.dispatchMouseEvent'])
        self.assertNotIn('contoh prompt', (Path(self.temp.name) / (job['id'] + '.json')).read_text())

    def test_multiline_prompt_with_editor_spacing_is_submitted(self):
        class MultilineCDP(FakeCDP):
            def call(self, method, params):
                super().call(method, params)
                if method == 'Input.insertText':
                    self.text = params['text'].replace('\n', '\n\n\n')

        fake = MultilineCDP(TARGET)
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP', return_value=fake):
            job = flow._submit_prompt('Adegan satu\n\nAdegan dua', True)
        self.assertTrue(fake.clicked)
        self.assertEqual(job['state'], 'submitted')

    def test_existing_editor_content_is_not_overwritten(self):
        fake = FakeCDP(TARGET)
        fake.text = 'existing'
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP', return_value=fake):
            with self.assertRaises(RuntimeError):
                flow._submit_prompt('new', True)
        self.assertEqual(fake.text, 'existing')
        self.assertFalse(fake.events)

    def test_new_video_is_only_a_candidate_and_multiple_are_ambiguous(self):
        job = {'id': 'a' * 32, 'created_at': 1, 'target_id': TARGET['id'],
               'project_url': TARGET['url'], 'baseline': [flow._fingerprint('https://example/old')],
               'state': 'submitted', 'message': '', 'output': {}, 'progress_visible': False, 'alerts': []}
        flow._save(job)
        image = lambda src: {'src': src, 'kind': 'image'}
        video = lambda src: {'src': src, 'kind': 'video'}
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP') as cdp, patch.object(flow, '_snapshot') as read:
            cdp.return_value.close.return_value = None
            read.return_value = snapshot(media=[video('https://example/old'), image('https://example/new')])
            result = flow._get_job(job['id'])
            self.assertEqual(result['state'], 'output_candidate')
            self.assertEqual(result['output']['kind'], 'image')
            read.return_value = snapshot(media=[image('https://example/new'), video('https://example/other')])
            self.assertEqual(flow._get_job(job['id'])['state'], 'ambiguous')

    def test_original_download_is_bound_and_detects_changes(self):
        job_id = 'b' * 32
        path = Path(self.temp.name) / (job_id + '-original.jpg')
        path.write_bytes(b'original image')
        job = {'id': job_id, 'state': 'submitted', 'prompt_hash': flow._fingerprint('prompt'),
               'original_sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
        flow._save(job)
        result = flow._download_output(job_id)
        self.assertEqual(result['quality'], 'original')
        self.assertEqual(Path(result['path']).read_bytes(), b'original image')
        path.write_bytes(b'changed')
        with self.assertRaises(RuntimeError):
            flow._download_output(job_id)

    def test_download_refuses_unrelated_prompt_or_incomplete_response(self):
        job_id = 'c' * 32
        job = {'id': job_id, 'state': 'submitted', 'prompt_hash': flow._fingerprint('prompt'),
               'target_id': TARGET['id'], 'project_url': TARGET['url'], 'baseline': []}
        flow._save(job)
        image = {'src': 'https://flow.google.com/asb/image', 'width': 288, 'height': 512}
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP'), patch.object(flow, '_conversation') as conv:
            conv.return_value = [{'prompt': 'unrelated', 'completed': True, 'images': [image]}]
            with self.assertRaises(RuntimeError):
                flow._download_output(job_id)
            conv.return_value = [{'prompt': 'prompt', 'completed': False, 'images': [image]}]
            with self.assertRaises(RuntimeError):
                flow._download_output(job_id)

    def test_bound_image_download_is_labeled_preview(self):
        job_id = 'd' * 32
        job = {'id': job_id, 'state': 'submitted', 'prompt_hash': flow._fingerprint('prompt'),
               'target_id': TARGET['id'], 'project_url': TARGET['url'], 'baseline': []}
        flow._save(job)
        image = {'src': 'https://flow.google.com/asb/image', 'width': 288, 'height': 512}
        data = b'\x89PNG\r\n\x1a\npreview'
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP') as cdp, patch.object(flow, '_conversation') as conv:
            conv.return_value = [{'prompt': 'prompt', 'completed': True, 'images': [image]}]
            cdp.return_value.evaluate.return_value = {'type': 'image/png', 'data': base64.b64encode(data).decode()}
            result = flow._download_output(job_id)
        self.assertEqual(result['quality'], 'preview')
        self.assertEqual(Path(result['path']).read_bytes(), data)

    def test_batch_requires_matching_index_and_alt_token(self):
        job_id = 'e' * 32
        job = {'id': job_id, 'state': 'submitted', 'prompt_hash': flow._fingerprint('prompt'),
               'target_id': TARGET['id'], 'project_url': TARGET['url'], 'baseline': []}
        flow._save(job)
        images = [
            {'src': 'https://flow.google.com/asb/scene', 'alt': 'Scene', 'width': 1344, 'height': 756},
            {'src': 'https://flow.google.com/asb/family', 'alt': 'Family', 'width': 1344, 'height': 756},
        ]
        data = b'\x89PNG\r\n\x1a\npreview'
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP') as cdp, patch.object(flow, '_conversation') as conv:
            conv.return_value = [{'prompt': 'prompt', 'completed': True, 'images': images}]
            cdp.return_value.evaluate.return_value = {'type': 'image/png', 'data': base64.b64encode(data).decode()}
            outputs = flow._list_outputs(job_id)
            self.assertEqual([item['alt'] for item in outputs], ['Scene', 'Family'])
            with self.assertRaises(ValueError):
                flow._download_output(job_id)
            with self.assertRaises(ValueError):
                flow._download_output(job_id, 0, outputs[1]['token'])
            result = flow._download_output(job_id, 1, outputs[1]['token'])
            self.assertEqual(result['alt'], 'Family')
            self.assertEqual(Path(result['path']).read_bytes(), data)
            images[1]['alt'] = 'Changed'
            with self.assertRaises(ValueError):
                flow._download_output(job_id, 1, outputs[1]['token'])

    def test_rejects_invalid_job_id(self):
        with self.assertRaises(ValueError):
            flow._get_job('../other')

    def test_reference_names_are_validated_before_browser_access(self):
        with patch.object(flow, '_target', side_effect=AssertionError('browser accessed')):
            for refs in (['../evil.jpg'], ['rv2-N06.exe'], ['rv2-N06.jpg', 'rv2-N07.jpg', 'rv2-N10.jpg']):
                with self.subTest(refs=refs), self.assertRaises(ValueError):
                    flow._submit_prompt('prompt', True, refs)
        self.assertEqual(flow._validate_references(['rv2-N06.jpg', 'rv2-N06.jpg', 'rv2-N10.jpg']), ['rv2-N06.jpg', 'rv2-N10.jpg'])
        self.assertEqual(flow._validate_references(['rv2-N06.jpg', 'gen-0123456789abcdef01234567.jpg']),
                         ['rv2-N06.jpg', 'gen-0123456789abcdef01234567.jpg'])
        self.assertIsNone(flow._validate_references(None))

    def test_local_reference_lookup_stays_inside_allowed_directory(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'rv2-N06.jpg'
            path.write_bytes(b'image')
            generated = Path(directory) / 'gen-0123456789abcdef01234567.jpg'
            generated.write_bytes(b'image')
            with patch.object(flow, 'REF_DIRS', (Path(directory),)):
                self.assertEqual(flow._find_local_ref_file('rv2-N06.jpg'), path.resolve())
                self.assertEqual(flow._find_local_ref_file('gen-0123456789abcdef01234567.jpg'), generated.resolve())
                self.assertIsNone(flow._find_local_ref_file('evil.jpg'))
                self.assertIsNone(flow._find_local_ref_file('rv2-N06.png'))
                self.assertIsNone(flow._find_local_ref_file('../rv2-N06.jpg'))

    def test_clear_and_attach_reference_update_command_box(self):
        class ReferenceCDP(FakeCDP):
            def __init__(self, target):
                super().__init__(target)
                self.count = 0
                self.popover = False
                self.pending = None

            def evaluate(self, expression, await_promise=False):
                if 'const visible' in expression:
                    return snapshot(self.text)
                if 'contenteditable=true' in expression and 'Mulai pembuatan' in expression:
                    return self.count
                if 'const el =' in expression:
                    if 'Hapus perintah' in expression:
                        if self.count:
                            self.pending = 'clear'
                            return {'x': 100, 'y': 100}
                        return {'err': 'NOEL'}
                    if 'Tambahkan bahan' in expression:
                        self.popover = True
                        return {'x': 100, 'y': 100}
                    if 'Tambahkan ke perintah' in expression:
                        if self.popover:
                            self.pending = 'add'
                            return {'x': 100, 'y': 100}
                        return {'err': 'NOEL'}
                    if 'rv2-N06.jpg' in expression and 'Gambar' in expression:
                        if self.popover:
                            self.pending = 'item'
                            return {'x': 100, 'y': 100}
                        return {'err': 'NOEL'}
                    return {'err': 'NOEL'}
                if expression.startswith('!!'):
                    return self.popover and 'rv2-N06.jpg' in expression
                if 'Telusuri aset' in expression:
                    return 1
                raise AssertionError('unexpected browser expression')

            def call(self, method, params):
                super().call(method, params)
                if method == 'Input.dispatchMouseEvent' and params['type'] == 'mouseReleased':
                    if self.pending == 'clear':
                        self.count = 0
                    elif self.pending == 'add':
                        self.count += 1
                        self.popover = False
                    elif self.pending == 'item':
                        self.count += 1
                        self.popover = False
                    self.pending = None

        fake = ReferenceCDP(TARGET)
        fake.count = 2
        with patch.object(flow.time, 'sleep'):
            flow._clear_references(fake)
            self.assertEqual(fake.count, 0)
            flow._attach_reference(fake, 'rv2-N06.jpg')
            self.assertEqual(fake.count, 1)
            self.assertEqual(flow._reference_count(fake), 1)

    def test_existing_downloaded_output_is_reused_for_same_prompt(self):
        job_id = '1' * 32
        image = Path(self.temp.name) / (job_id + '-abc123.jpg')
        image.write_bytes(b'\xff\xd8\xffjpeg')
        job = {'id': job_id, 'created_at': 5, 'target_id': TARGET['id'],
               'project_url': TARGET['url'], 'prompt_hash': flow._fingerprint('prompt'),
               'references': ['rv2-N06.jpg'],
               'downloaded': True, 'output': {'available': True, 'kind': 'image', 'downloaded': True, 'quality': 'original'}}
        flow._save(job)
        with patch.object(flow, '_target', return_value=TARGET):
            result = flow._find_reusable('prompt')
            self.assertIsNone(flow._find_reusable('other'))
            self.assertIsNotNone(flow._find_reusable('prompt', ['rv2-N06.jpg']))
            self.assertIsNone(flow._find_reusable('prompt', ['rv2-N10.jpg']))
        self.assertEqual(result['path'], str(image))
        self.assertEqual(result['quality'], 'original')
        self.assertEqual(flow._load(job_id)['downloaded_sha256'], hashlib.sha256(b'\xff\xd8\xffjpeg').hexdigest())
        image.write_bytes(b'changed')
        with patch.object(flow, '_target', return_value=TARGET):
            self.assertIsNone(flow._find_reusable('prompt'))

    def test_submit_with_references_clears_and_attaches_before_prompt(self):
        fake = FakeCDP(TARGET)
        calls = []
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP', return_value=fake), \
             patch.object(flow, '_clear_references', side_effect=lambda cdp: calls.append(('clear',))), \
             patch.object(flow, '_attach_reference', side_effect=lambda cdp, name: calls.append(('attach', name))), \
             patch.object(flow, '_reference_count', return_value=1):
            job = flow._submit_prompt('prompt dengan referensi', True, ['rv2-N06.jpg'])
        self.assertEqual(calls, [('clear',), ('attach', 'rv2-N06.jpg')])
        self.assertEqual(job['references'], ['rv2-N06.jpg'])
        self.assertEqual(job['state'], 'submitted')
        self.assertTrue(fake.clicked)

    def test_full_resolution_download_is_labeled_original(self):
        job_id = 'f' * 32
        job = {'id': job_id, 'state': 'submitted', 'prompt_hash': flow._fingerprint('prompt'),
               'target_id': TARGET['id'], 'project_url': TARGET['url'], 'baseline': []}
        flow._save(job)
        image = {'src': 'https://flow.google.com/asb/image=s512', 'width': 288, 'height': 512}
        data = b'\x89PNG\r\n\x1a\noriginal'
        with patch.object(flow, '_target', return_value=TARGET), patch.object(flow, '_CDP') as cdp, patch.object(flow, '_conversation') as conv:
            conv.return_value = [{'prompt': 'prompt', 'completed': True, 'images': [image]}]
            cdp.return_value.evaluate.return_value = {'type': 'image/png', 'data': base64.b64encode(data).decode(), 'full': True}
            result = flow._download_output(job_id)
        self.assertEqual(result['quality'], 'original')
        self.assertEqual(Path(result['path']).read_bytes(), data)


if __name__ == '__main__':
    unittest.main()
