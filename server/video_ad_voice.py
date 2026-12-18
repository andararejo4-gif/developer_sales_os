"""Gemini TTS narration for Hermes property-video ads.

Audio and subtitle files stay in private per-job directories on the server.
One TTS model is locked for a whole video job: a daily-quota failure never
switches models between scenes, so voice character and tempo stay consistent.
The cache is profiled by model, voice, style and text, and legacy entries
without a profile are ignored.
"""
import asyncio
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import urllib.error
import urllib.request
import uuid

ROOT = Path('/opt/hermes-dashboard/data/video-ad-voice')
MODEL = 'gemini-3.8-flash-tts'
ALLOWED_MODELS = (MODEL, 'gemini-3.8-flash-lite-tts')
VOICE = 'Aoede'
STYLE = (
    'An elegant, warm adult woman speaking natural Indonesian. Refined premium property '
    'advertisement, graceful and sincere, gentle reassuring tone, clear diction, '
    'medium-slow natural pace, not overly theatrical.'
)
STYLE_SHA256 = hashlib.sha256(STYLE.encode('utf-8')).hexdigest()


class VoiceQuotaError(RuntimeError):
    """Kuota harian model TTS habis; model tidak boleh diganti di tengah video."""


def _validate(text, voice, model):
    if not isinstance(text, str) or not text.strip() or len(text) > 5000:
        raise ValueError('Naskah harus berisi 1–5000 karakter.')
    if voice != VOICE:
        raise ValueError('Suara narasi utama adalah Aoede.')
    if model not in ALLOWED_MODELS:
        raise ValueError('Model narasi tidak dikenali.')


async def generate_narration(text, *, voice=VOICE, model=MODEL, use_cache=True):
    _validate(text, voice, model)
    return await asyncio.to_thread(_synthesize, text, voice, model, use_cache)


async def generate_batch(texts, *, voice=VOICE, model=MODEL):
    """Buat semua narasi satu video dengan model dan suara yang sama."""
    if not isinstance(texts, (list, tuple)) or not texts:
        raise ValueError('Daftar naskah narasi tidak boleh kosong.')
    for text in texts:
        _validate(text, voice, model)
    results = []
    for text in texts:
        results.append(await asyncio.to_thread(_synthesize, text, voice, model, True))
    return results


def _timestamp(milliseconds):
    hours, rest = divmod(milliseconds, 3600000)
    minutes, rest = divmod(rest, 60000)
    seconds, millis = divmod(rest, 1000)
    return f'{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}'


def _probe_duration(audio):
    probe = subprocess.run(
        ['/usr/bin/ffprobe', '-v', 'error', '-show_entries', 'format=duration',
         '-of', 'default=noprint_wrappers=1:nokey=1', str(audio)],
        capture_output=True, text=True, timeout=15,
    )
    if probe.returncode:
        raise RuntimeError('Durasi audio Gemini tidak dapat dibaca.')
    duration = float(probe.stdout.strip())
    if duration <= 0:
        raise RuntimeError('Audio Gemini memiliki durasi tidak valid.')
    return duration


def _loudness(audio):
    """Ukur mean/max volume (dB) untuk validasi audio; None bila ffmpeg gagal."""
    try:
        probe = subprocess.run(
            ['ffmpeg', '-hide_banner', '-nostats', '-i', str(audio), '-af', 'volumedetect', '-f', 'null', '-'],
            capture_output=True, text=True, timeout=30,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if probe.returncode:
        return None
    mean = maximum = None
    for line in probe.stderr.splitlines():
        if 'mean_volume:' in line:
            try:
                mean = float(line.split('mean_volume:', 1)[1].split('dB', 1)[0].strip())
            except ValueError:
                return None
        if 'max_volume:' in line:
            try:
                maximum = float(line.split('max_volume:', 1)[1].split('dB', 1)[0].strip())
            except ValueError:
                return None
    if mean is None or maximum is None:
        return None
    return {'mean_db': mean, 'max_db': maximum}


def _cached(text, voice, model):
    try:
        entries = sorted(ROOT.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True)
    except OSError:
        return None
    wanted = text.strip()
    for directory in entries:
        if not directory.is_dir():
            continue
        srt, wav, meta_path = directory / 'narration.srt', directory / 'narration.wav', directory / 'meta.json'
        if not srt.is_file() or not wav.is_file() or not meta_path.is_file():
            continue
        try:
            meta = json.loads(meta_path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            continue
        if not isinstance(meta, dict):
            continue
        if (meta.get('text') != wanted or meta.get('voice') != voice or
                meta.get('model') != model or meta.get('style_sha256') != STYLE_SHA256):
            continue
        try:
            duration = _probe_duration(wav)
        except (RuntimeError, OSError, ValueError):
            continue
        return {'id': directory.name, 'audio_path': str(wav), 'subtitle_path': str(srt),
                'duration_seconds': duration, 'voice': voice, 'model': model,
                'loudness': meta.get('loudness'), 'cached': True}
    return None


def _synthesize(text, voice, model, use_cache=True):
    _validate(text, voice, model)
    if use_cache:
        cached = _cached(text, voice, model)
        if cached is not None:
            return cached
    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        raise RuntimeError('GEMINI_API_KEY belum diatur pada env Hermes.')
    request_body = {
        'contents': [{
            'role': 'user',
            'parts': [{
                'text': text,
                'speech_metadata': {'style': STYLE},
            }],
        }],
        'generationConfig': {
            'responseModalities': ['AUDIO'],
            'speechConfig': {'voiceConfig': {'voice': voice}},
        },
    }
    request = urllib.request.Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
        data=json.dumps(request_body, ensure_ascii=False).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'x-goog-api-key': api_key},
        method='POST',
    )
    result = None
    last_code = None
    quota = False
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                result = json.loads(response.read())
            break
        except urllib.error.HTTPError as exc:
            last_code = exc.code
            try:
                body = exc.read().decode('utf-8', 'replace')
            except Exception:
                body = ''
            lowered = body.lower()
            if exc.code == 429 and any(marker in lowered for marker in ('per day', 'free_tier', 'daily')):
                quota = True
                break
            if exc.code in (400, 404):
                break
            if exc.code in (429, 503) and attempt < 3:
                retry_after = exc.headers.get('Retry-After') if exc.headers else None
                try:
                    delay = float(retry_after)
                except (TypeError, ValueError):
                    delay = 15.0 * (attempt + 1)
                time.sleep(min(max(delay, 5.0), 90.0))
                continue
            break
        except (urllib.error.URLError, TimeoutError):
            raise RuntimeError('Gemini TTS tidak dapat dijangkau atau melewati batas waktu.') from None
    if quota:
        raise VoiceQuotaError(
            f'Kuota model narasi {model} habis; model tidak diganti di tengah video. '
            'Pilih satu model narasi lain untuk seluruh video atau coba lagi setelah kuota pulih.')
    if result is None:
        raise RuntimeError(f'Gemini TTS gagal (HTTP {last_code or 429}) untuk model {model}.')

    try:
        part = next(
            item['inlineData']
            for item in result['candidates'][0]['content']['parts']
            if 'inlineData' in item
        )
        audio_data = base64.b64decode(part['data'], validate=True)
    except (KeyError, IndexError, StopIteration, TypeError, ValueError):
        raise RuntimeError('Respons Gemini TTS tidak berisi audio yang valid.') from None
    if part.get('mimeType') != 'audio/wav' or not audio_data.startswith(b'RIFF') or audio_data[8:12] != b'WAVE':
        raise RuntimeError('Gemini TTS mengembalikan format audio yang tidak didukung.')

    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    job_id = str(uuid.uuid4())
    directory = ROOT / job_id
    directory.mkdir(mode=0o700)
    audio = directory / 'narration.wav'
    subtitle = directory / 'narration.srt'
    meta_path = directory / 'meta.json'
    try:
        with audio.open('xb') as output:
            os.chmod(audio, 0o600)
            output.write(audio_data)
        duration = _probe_duration(audio)
        loudness = _loudness(audio)
        if loudness is not None and loudness['max_db'] < -50:
            raise RuntimeError('Audio narasi Gemini TTS senyap atau rusak.')
        with subtitle.open('x', encoding='utf-8') as output:
            os.chmod(subtitle, 0o600)
            output.write(f'1\n00:00:00,000 --> {_timestamp(round(duration * 1000))}\n{text.strip()}\n\n')
        meta = {
            'text': text.strip(), 'voice': voice, 'model': model, 'style_sha256': STYLE_SHA256,
            'duration_seconds': duration, 'loudness': loudness, 'created_at': int(time.time()),
        }
        with meta_path.open('x', encoding='utf-8') as output:
            os.chmod(meta_path, 0o600)
            json.dump(meta, output, ensure_ascii=False)
        return {
            'id': job_id,
            'audio_path': str(audio),
            'subtitle_path': str(subtitle),
            'duration_seconds': duration,
            'voice': voice,
            'model': model,
            'loudness': loudness,
            'cached': False,
        }
    except BaseException:
        shutil.rmtree(directory, ignore_errors=True)
        raise
