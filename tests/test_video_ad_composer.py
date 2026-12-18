import math
from pathlib import Path
import struct
import sys
import tempfile
import unittest
import wave

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'server'))
import video_ad_composer as composer


class ComposerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.image = self.root / 'house.png'
        Image.new('RGB', (160, 90), (30, 60, 90)).save(self.image)

    def wav(self, name, seconds):
        path = self.root / name
        rate = 8000
        samples = [int(5000 * math.sin(2 * math.pi * 440 * i / rate)) for i in range(round(rate * seconds))]
        with wave.open(str(path), 'wb') as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(rate)
            audio.writeframes(struct.pack(f'<{len(samples)}h', *samples))
        return path

    def test_renders_ordered_scenes_and_audio_timed_srt(self):
        import json
        import subprocess
        first = composer.AdScene(self.image, self.wav('first.wav', 0.4), 'Rumah pertama')
        second = composer.AdScene(self.image, self.wav('second.wav', 0.6), 'Rumah kedua')
        result = composer.compose_ad([first, second], self.root, target_duration=1.2)
        subtitle = Path(result['subtitle_path']).read_text(encoding='utf-8')
        self.assertIn('00:00:00,000 --> 00:00:00,400\nRumah pertama', subtitle)
        self.assertIn('00:00:00,500 --> 00:00:01,100\nRumah kedua', subtitle)
        info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
            'stream=codec_name,width,height,duration', '-of', 'json', result['video_path']]))
        video = next(s for s in info['streams'] if s['codec_name'] == 'h264')
        audio = next(s for s in info['streams'] if s['codec_name'] == 'aac')
        self.assertEqual((video['width'], video['height']), (1080, 1920))
        self.assertGreaterEqual(float(audio['duration']), 1.19)
        self.assertLessEqual(float(audio['duration']), 1.25)

    def test_short_video_holds_last_frame_for_narration(self):
        import json
        import subprocess
        clip = self.root / 'clip.mp4'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
                        '-i', 'color=c=blue:s=160x90:r=30:d=0.2', '-c:v', 'libx264',
                        '-pix_fmt', 'yuv420p', str(clip)], check=True)
        result = composer.compose_ad(
            [composer.AdScene(clip, self.wav('long.wav', 0.4), 'Teks')], self.root,
            target_duration=0.6)
        info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams',
            'v:0', '-show_entries', 'stream=duration', '-of', 'json', result['video_path']]))
        self.assertGreaterEqual(float(info['streams'][0]['duration']), 0.59)
        self.assertIn('00:00:00,000 --> 00:00:00,400', Path(result['subtitle_path']).read_text())

    def test_cli_reports_invalid_input_as_json(self):
        import json
        import subprocess
        result = subprocess.run(
            [sys.executable, str(Path(composer.__file__))],
            input=json.dumps({'scenes': [], 'output_dir': str(self.root)}),
            text=True, capture_output=True)
        self.assertEqual(result.returncode, 1)
        self.assertFalse(json.loads(result.stdout)['ok'])
        self.assertFalse((self.root / 'ad.mp4').exists())

    def test_truncated_wav_is_rejected(self):
        audio = self.wav('broken.wav', 0.25)
        data = audio.read_bytes()
        audio.write_bytes(data[:-100])
        with self.assertRaisesRegex(ValueError, 'terpotong'):
            composer.compose_ad([composer.AdScene(self.image, audio, 'Teks')], self.root, target_duration=1)

    def test_mismatched_target_does_not_write_outputs(self):
        scene = composer.AdScene(self.image, self.wav('voice.wav', 0.25), 'Teks')
        with self.assertRaisesRegex(ValueError, 'melebihi target'):
            composer.compose_ad([scene], self.root, target_duration=0.1)
        self.assertFalse((self.root / 'ad.mp4').exists())
        self.assertFalse((self.root / 'ad.srt').exists())

    def test_existing_output_is_never_overwritten(self):
        (self.root / 'ad.mp4').write_bytes(b'original')
        with self.assertRaises(FileExistsError):
            composer.compose_ad([composer.AdScene(self.image, self.wav('voice.wav', 0.1), 'Teks')], self.root, target_duration=0.1)
        self.assertEqual((self.root / 'ad.mp4').read_bytes(), b'original')

    def test_rejects_missing_input_and_oversized_subtitle(self):
        voice = self.wav('voice.wav', 0.1)
        with self.assertRaises(ValueError):
            composer.compose_ad([composer.AdScene(self.root / 'missing.png', voice, 'Teks')], self.root, target_duration=0.1)
        with self.assertRaisesRegex(ValueError, 'subtitle|Subtitle'):
            composer.compose_ad([composer.AdScene(self.image, voice, 'sangat ' * 100)], self.root, target_duration=0.1)
        self.assertFalse((self.root / 'ad.mp4').exists())

    def test_portrait_photo_uses_slow_camera_motion_and_duration_weights(self):
        import json
        import subprocess
        portrait = self.root / 'portrait.png'
        Image.new('RGB', (90, 160), (120, 80, 40)).save(portrait)
        first = composer.AdScene(portrait, self.wav('p1.wav', 0.4), 'Pertama', motion='push_in', duration=1.2)
        second = composer.AdScene(portrait, self.wav('p2.wav', 0.4), 'Kedua', motion='pan_left', duration=0.5)
        result = composer.compose_ad([first, second], self.root, target_duration=1.2)
        subtitle = Path(result['subtitle_path']).read_text(encoding='utf-8')
        self.assertIn('00:00:00,000 --> 00:00:00,400\nPertama', subtitle)
        # hold first = 0.4 * 0.8 / 0.9 = 0.3556 -> second starts at 0.7556 (bukan 0.6 pembagian rata)
        self.assertIn('00:00:00,756 --> 00:00:01,156\nKedua', subtitle)
        self.assertEqual(len(result['scene_holds']), 2)
        self.assertGreater(result['scene_holds'][0], result['scene_holds'][1])
        info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams',
            'v:0', '-show_entries', 'stream=width,height,duration', '-of', 'json', result['video_path']]))
        stream = info['streams'][0]
        self.assertEqual((stream['width'], stream['height']), (1080, 1920))
        self.assertGreaterEqual(float(stream['duration']), 1.19)
        self.assertLessEqual(float(stream['duration']), 1.25)

    def test_invalid_motion_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Gerak kamera'):
            composer.compose_ad([composer.AdScene(self.image, self.wav('voice.wav', 0.1), 'Teks', motion='whip')],
                                self.root, target_duration=0.1)


if __name__ == '__main__':
    unittest.main()
