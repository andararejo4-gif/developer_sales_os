"""Private, serial production of a portrait ad from verified Flow previews."""
import asyncio
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import threading
import time
import uuid

try:
    from . import video_ad_composer as composer, video_ad_voice as voice, video_flow as flow
except ImportError:
    import video_ad_composer as composer
    import video_ad_voice as voice
    import video_flow as flow

ROOT = Path('/opt/hermes-dashboard/data/video-ad-production')
FLOW_REF_DIR = Path('/opt/hermes-dashboard/data/video-ad-flow-refs')
MEDIA_ENV = Path('/home/Hades01/developer-sales-os-api/.env')
FLOW_TIMEOUT = 600
POLL_INTERVAL = 5
REF_PATTERN = re.compile(r'^rv2-[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$', re.IGNORECASE)
MOTIONS = ('push_in', 'zoom_out', 'pan_left', 'pan_right', 'drift_up')
ROLES = ('EDU', 'REVEAL', 'PROOF', 'CTA')
CONTINUITY_KEYS = ('character', 'route', 'lightRule', 'cameraRule')


def _enabled(value):
    return value.strip().lower() in ('true', '1', 'yes', 'on')


def _check_pause():
    if _enabled(os.environ.get('HERMES_MEDIA_PAUSED', '')):
        raise RuntimeError('Produksi media sedang dijeda (HERMES_MEDIA_PAUSED).')
    try:
        lines = MEDIA_ENV.read_text(encoding='utf-8').splitlines()
    except OSError:
        raise RuntimeError('Status jeda media tidak tersedia; produksi diblokir demi keamanan.') from None
    values = []
    for line in lines:
        match = re.match(r'^\s*(?:export\s+)?HERMES_MEDIA_PAUSED\s*=\s*(.*?)\s*$', line)
        if match:
            values.append(match.group(1).strip('"\''))
    if len(values) != 1 or values[0].lower() not in ('true', 'false', '1', '0', 'yes', 'no', 'on', 'off'):
        raise RuntimeError('Status jeda media tidak valid; produksi diblokir demi keamanan.')
    if _enabled(values[0]):
        raise RuntimeError('Produksi media sedang dijeda (HERMES_MEDIA_PAUSED).')


def _directory(job_id):
    if not isinstance(job_id, str) or not re.fullmatch(r'[0-9a-f]{32}', job_id):
        raise ValueError('ID pekerjaan tidak valid.')
    return ROOT / job_id


def _load(job_id):
    try:
        return json.loads((_directory(job_id) / 'job.json').read_text(encoding='utf-8'))
    except FileNotFoundError:
        raise ValueError('Pekerjaan tidak ditemukan.') from None


def _save(job):
    directory = _directory(job['id'])
    fd, name = tempfile.mkstemp(prefix='.job-', dir=directory)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as stream:
            json.dump(job, stream, ensure_ascii=False)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, directory / 'job.json')
    finally:
        if os.path.exists(name):
            os.unlink(name)


def _public(job):
    result = {key: job[key] for key in ('id', 'state', 'message')}
    result['scenes'] = [{key: scene[key] for key in ('index', 'state', 'message', 'quality') if key in scene}
                        for scene in job['scenes']]
    if job.get('tts'):
        result['tts'] = job['tts']
    if job['state'] == 'completed':
        prefix = '/api/video-ad/production/' + job['id']
        result.update(video_url=prefix + '/video', subtitle_url=prefix + '/subtitle')
        if job.get('qa_sheet'):
            result['qa_url'] = prefix + '/qa'
    return result


def _validate(plan):
    if not isinstance(plan, dict) or not isinstance(plan.get('title'), str) or not plan['title'].strip():
        raise ValueError('Judul rencana tidak valid.')
    characters, scenes = plan.get('characterReferences'), plan.get('scenes')
    if not isinstance(characters, list) or not characters or not isinstance(scenes, list) or not 1 <= len(scenes) <= 10:
        raise ValueError('Rencana harus memiliki referensi karakter dan 1–10 adegan.')
    def text(item, key, limit):
        value = item.get(key) if isinstance(item, dict) else None
        if not isinstance(value, str) or not value.strip() or len(value) > limit:
            raise ValueError(f'Bidang {key} tidak valid.')
        return value.strip()
    clean_characters = [{'name': text(item, 'name', 1000), 'imagePrompt': text(item, 'imagePrompt', 10000)} for item in characters]
    if len(characters) > 10:
        raise ValueError('Terlalu banyak referensi karakter.')
    clean = {'title': plan['title'].strip(), 'characterReferences': clean_characters}
    if plan.get('ttsModel') is not None:
        model = plan.get('ttsModel')
        if not isinstance(model, str) or model not in voice.ALLOWED_MODELS:
            raise ValueError('Model narasi tidak dikenali.')
        clean['ttsModel'] = model
    if plan.get('continuity') is not None:
        continuity = plan.get('continuity')
        if not isinstance(continuity, dict):
            raise ValueError('Kesinambungan rencana tidak valid.')
        clean_continuity = {}
        for key in CONTINUITY_KEYS:
            value = continuity.get(key)
            if not isinstance(value, str) or not value.strip() or len(value) > 2000:
                raise ValueError(f'Kesinambungan rencana tidak lengkap: {key}.')
            clean_continuity[key] = value.strip()
        clean['continuity'] = clean_continuity
    clean_scenes = []
    with tempfile.TemporaryDirectory() as tmp:
        for index, item in enumerate(scenes):
            scene = {key: text(item, key, 5000 if key in ('narration', 'subtitle') else 10000)
                     for key in ('hook', 'imagePrompt', 'videoPrompt', 'narration', 'subtitle')}
            if scene['subtitle'] != scene['narration']:
                raise ValueError(f'Subtitle adegan {index + 1} harus sama dengan narasi.')
            for key in ('shotType', 'light'):
                if isinstance(item, dict) and item.get(key) is not None:
                    scene[key] = text(item, key, 64)
            if isinstance(item, dict) and item.get('motion') is not None:
                motion = text(item, 'motion', 32)
                if motion not in MOTIONS:
                    raise ValueError(f'Gerak adegan {index + 1} tidak dikenali.')
                scene['motion'] = motion
            if isinstance(item, dict) and item.get('durationSec') is not None:
                duration = item.get('durationSec')
                if not isinstance(duration, (int, float)) or isinstance(duration, bool) or not 1 <= duration <= 12:
                    raise ValueError(f'Durasi adegan {index + 1} harus 1–12 detik.')
                scene['durationSec'] = float(duration)
            if isinstance(item, dict) and item.get('referenceFile') is not None:
                reference = text(item, 'referenceFile', 200)
                if not REF_PATTERN.fullmatch(reference):
                    raise ValueError(f'Referensi adegan {index + 1} tidak valid.')
                scene['referenceFile'] = reference
            if isinstance(item, dict) and item.get('referenceKey') is not None:
                scene['referenceKey'] = text(item, 'referenceKey', 32)
            if isinstance(item, dict) and item.get('sceneRole') is not None:
                role = text(item, 'sceneRole', 16)
                if role not in ROLES:
                    raise ValueError(f'Peran adegan {index + 1} tidak dikenali.')
                scene['sceneRole'] = role
            if isinstance(item, dict) and item.get('educationPoint') is not None:
                point = item.get('educationPoint')
                if not isinstance(point, str) or len(point) > 2000:
                    raise ValueError(f'Poin edukasi adegan {index + 1} tidak valid.')
                scene['educationPoint'] = point.strip()
            if isinstance(item, dict) and item.get('referenceArchitecture') is not None:
                architecture = text(item, 'referenceArchitecture', 4000)
                scene['referenceArchitecture'] = architecture
            try:
                composer._subtitle_image(scene['subtitle'], Path(tmp) / f'{index}.png')
            except ValueError as exc:
                raise ValueError(f'Subtitle adegan {index + 1}: {exc}') from None
            clean_scenes.append(scene)
    roles = [scene.get('sceneRole') for scene in clean_scenes]
    if any(roles):
        if not all(roles):
            raise ValueError('Semua adegan harus memiliki sceneRole.')
        order = {role: position for position, role in enumerate(ROLES)}
        positions = [order[role] for role in roles]
        if positions != sorted(positions) or positions.count(order['CTA']) > 1 or (order['CTA'] in positions and positions[-1] != order['CTA']):
            raise ValueError('Urutan sceneRole tidak valid; CTA harus di akhir.')
    clean['scenes'] = clean_scenes
    return clean


def _lock():
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.chmod(ROOT, 0o700)
    handle = (ROOT / '.worker.lock').open('a')
    try:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        handle.close()
        return None
    return handle


def _release(handle):
    fcntl.flock(handle, fcntl.LOCK_UN)
    handle.close()


def _fail_interrupted(job):
    if job['state'] in ('queued', 'running'):
        job['state'] = 'failed'
        job['message'] = 'Proses terhenti atau server dimulai ulang; status biaya mungkin tidak pasti. Periksa Flow sebelum membuat pekerjaan baru.'
        for scene in job['scenes']:
            if scene['state'] in ('queued', 'running'):
                scene.update(state='failed', message='Proses terhenti; tidak dijalankan ulang otomatis.')
        _save(job)
    return job


def _recover(job):
    if job['state'] in ('queued', 'running'):
        handle = _lock()
        if handle is not None:
            try:
                job = _fail_interrupted(_load(job['id']))
            finally:
                _release(handle)
    return job


def _safe_error(exc):
    message = str(exc).strip() or type(exc).__name__
    message = re.sub(r'(?<![\w:])/(?:[^\s,;:]+/)*[^\s,;:]+', '[file lokal]', message)
    return message[:1000]


def _update(job, index, state, message, **fields):
    job['scenes'][index].update(state=state, message=message, **fields)
    job['message'] = message
    _save(job)


def _narration_anomaly(text, duration):
    words = len(text.split())
    rate = words / duration if duration > 0 else 0
    return duration < 0.5 or duration > 10.0 or rate < 0.25 or rate > 4.5


def _flow_prompt(plan, scene, index, continuity_ref):
    continuity = plan.get('continuity') or {}
    lines = [
        'Create one portrait image in vertical 9:16 aspect ratio. No text, lettering, logo or watermark.',
        'Preserve the exact architecture, materials, proportions and lighting from the attached reference image (architecture reference). Do not invent or alter the building design.',
    ]
    architecture = scene.get('referenceArchitecture')
    if architecture:
        lines.append('Architecture fidelity: ' + architecture)
    if continuity:
        lines.append('Continuity (keep identical across every scene): ' +
                     ' '.join(continuity[key] for key in CONTINUITY_KEYS if continuity.get(key)))
    if continuity_ref:
        lines.append('The second attached image is the previous scene frame. Use it only to keep the same person, same outfit and consistent color grading; do not copy its location, architecture or camera angle.')
    if index > 0:
        lines.append('This scene directly continues the previous scene; keep the same character moving forward along the same walking route.')
    lines.append('Scene action: ' + scene['imagePrompt'])
    lines.append('Character descriptions (text only): ' + json.dumps(plan['characterReferences'], ensure_ascii=False))
    return '\n'.join(lines)


def _prepare_continuity_ref(source):
    path = Path(source)
    suffix = path.suffix.lower()
    if suffix not in ('.jpg', '.jpeg', '.png', '.webp') or not path.is_file():
        return None
    data = path.read_bytes()
    name = 'gen-' + hashlib.sha256(data).hexdigest()[:24] + suffix
    FLOW_REF_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    target = FLOW_REF_DIR / name
    if not target.is_file():
        fd, temp = tempfile.mkstemp(prefix='.gen-', dir=FLOW_REF_DIR)
        try:
            with os.fdopen(fd, 'wb') as stream:
                stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            os.chmod(temp, 0o600)
            os.replace(temp, target)
        finally:
            if os.path.exists(temp):
                os.unlink(temp)
    return name


def _contact_sheet(rows, directory):
    """Lembar kontak QA: setiap baris = referensi arsitektur (kiri) + hasil Flow (kanan)."""
    from PIL import Image, ImageDraw
    cell_w, cell_h, label_h = 360, 640, 28
    canvas = Image.new('RGB', (cell_w * 2 + 30, (cell_h + label_h) * len(rows) + 20), (18, 18, 18))
    draw = ImageDraw.Draw(canvas)
    for index, row in enumerate(rows):
        top = 10 + index * (cell_h + label_h)
        draw.text((12, top + 6), f'{index + 1} {row.get("role", "")} ref | hasil', fill=(235, 235, 235))
        sources = (
            flow._find_local_ref_file(row['reference']) if row.get('reference') else None,
            Path(row['visual']) if row.get('visual') else None,
        )
        for column, source in enumerate(sources):
            if source is None:
                continue
            left = 10 + column * (cell_w + 10)
            try:
                with Image.open(source) as image:
                    image = image.convert('RGB')
                    image.thumbnail((cell_w, cell_h))
                    canvas.paste(image, (left + (cell_w - image.width) // 2, top + label_h + (cell_h - image.height) // 2))
            except Exception:
                continue
    qa_dir = directory / 'qa'
    qa_dir.mkdir(mode=0o700, exist_ok=True)
    destination = qa_dir / 'contact-sheet.jpg'
    canvas.save(destination, 'JPEG', quality=85)
    os.chmod(destination, 0o600)
    return destination


async def _run(job):
    plan = job['plan']
    directory = _directory(job['id'])
    tts_model = plan.get('ttsModel') or voice.MODEL
    tts_voice = voice.voice_for(tts_model)
    job['state'] = 'running'
    job['tts'] = {'model': tts_model, 'voice': tts_voice}
    job['message'] = f'Membuat narasi {tts_voice} sebelum render Flow.'
    _save(job)
    audio = []
    total = 0
    for index, scene in enumerate(plan['scenes']):
        _check_pause()
        _update(job, index, 'running', f'Membuat narasi {tts_voice} ({tts_model}).')
        narration = await voice.generate_narration(scene['narration'], model=tts_model)
        path = composer._input_file(narration['audio_path'])
        duration = await asyncio.to_thread(composer._wav_duration, path)
        if _narration_anomaly(scene['narration'], duration):
            narration = await voice.generate_narration(scene['narration'], model=tts_model, use_cache=False)
            path = composer._input_file(narration['audio_path'])
            duration = await asyncio.to_thread(composer._wav_duration, path)
            if _narration_anomaly(scene['narration'], duration):
                raise ValueError(f'Narasi adegan {index + 1} terlalu cepat atau lambat ({duration:.2f} dtk); periksa naskah sebelum render Flow.')
        total += duration
        if total > 60:
            raise ValueError('Total durasi narasi melebihi 60 detik; pendekkan naskah sebelum render Flow.')
        audio.append(path)
        loudness = narration.get('loudness') if isinstance(narration, dict) else None
        _update(job, index, 'queued', 'Narasi siap; menunggu Flow.', tts_model=tts_model,
                narration_seconds=round(duration, 3),
                loudness_db=(loudness.get('mean_db') if isinstance(loudness, dict) else None))
    prepared = []
    qa_rows = []
    previous_ref = None
    for index, scene in enumerate(plan['scenes']):
        _check_pause()
        reference_file = scene.get('referenceFile')
        references = []
        if reference_file:
            references.append(reference_file)
        continuity_ref = None
        if previous_ref:
            continuity_ref = previous_ref
            references.append(continuity_ref)
        prompt = _flow_prompt(plan, scene, index, continuity_ref)
        if reference_file:
            job['scenes'][index]['reference'] = reference_file
        if continuity_ref:
            job['scenes'][index]['continuity_ref'] = continuity_ref
        _update(job, index, 'running', 'Memeriksa output Flow yang sudah tersedia.')
        reused = await flow.find_reusable(prompt, references=references or None)
        if reused is not None:
            job['scenes'][index]['flow_id'] = reused['job_id']
            job['scenes'][index]['submission'] = 'reused'
            _save(job)
            quality = reused.get('quality')
            if quality not in ('original', 'preview'):
                raise RuntimeError('Kualitas output Flow tidak dikenali.')
            visual = composer._input_file(reused['path'])
            prepared.append(composer.AdScene(
                visual, audio[index], scene['subtitle'],
                motion=scene.get('motion', 'push_in'), duration=scene.get('durationSec')))
            qa_rows.append({'role': scene.get('sceneRole', ''), 'reference': reference_file, 'visual': str(visual)})
            message = 'Gambar asli Flow siap (pakai ulang).' if quality == 'original' else 'Gambar preview Flow siap (pakai ulang); bukan file asli.'
            _update(job, index, 'completed', message, quality=quality)
            previous_ref = _prepare_continuity_ref(visual) if quality == 'original' else None
            continue
        _update(job, index, 'running', 'Mengirim prompt gambar vertikal ke Flow.')
        # Persist intent before the paid action; an interrupted submission is never retried.
        job['scenes'][index]['submission'] = 'in_progress'
        _save(job)
        submitted = await flow.submit_prompt(prompt, confirm_paid=True, references=references)
        job['scenes'][index]['flow_id'] = submitted['id']
        job['scenes'][index]['submission'] = 'submitted'
        _save(job)
        deadline = time.monotonic() + FLOW_TIMEOUT
        while True:
            _check_pause()
            if time.monotonic() >= deadline:
                raise TimeoutError('Flow melewati batas waktu; periksa hasil dan biaya sebelum mencoba lagi.')
            status = await flow.get_job(submitted['id'])
            state = status['state']
            if state in ('input_uncertain', 'input_in_progress', 'starting', 'start_uncertain', 'failed'):
                raise RuntimeError('Status Flow tidak aman: ' + status.get('message', state))
            if state in ('output_candidate', 'ambiguous'):
                try:
                    outputs = await flow.list_outputs(submitted['id'])
                except RuntimeError as exc:
                    if str(exc) not in ('Pernyataan bahwa gambar selesai belum terdeteksi; periksa VNC.',
                                        'Hasil gambar baru belum tersedia.'):
                        raise
                    await asyncio.sleep(POLL_INTERVAL)
                    continue
                output = outputs[0]
                result = await flow.download_output(submitted['id'], index=output['index'], token=output['token'])
                quality = result.get('quality')
                if quality not in ('original', 'preview'):
                    raise RuntimeError('Kualitas output Flow tidak dikenali.')
                visual = composer._input_file(result['path'])
                prepared.append(composer.AdScene(
                    visual, audio[index], scene['subtitle'],
                    motion=scene.get('motion', 'push_in'), duration=scene.get('durationSec')))
                qa_rows.append({'role': scene.get('sceneRole', ''), 'reference': reference_file, 'visual': str(visual)})
                message = 'Gambar asli Flow siap.' if quality == 'original' else 'Gambar preview Flow siap; bukan file asli.'
                _update(job, index, 'completed', message, quality=quality)
                previous_ref = _prepare_continuity_ref(visual) if quality == 'original' else None
                break
            await asyncio.sleep(POLL_INTERVAL)
    job['message'] = 'Menyusun lembar kontak QA dan merakit video 1080 × 1920.'
    _save(job)
    try:
        if qa_rows:
            sheet = await asyncio.to_thread(_contact_sheet, qa_rows, directory)
            job['qa_sheet'] = sheet.relative_to(directory).as_posix()
    except Exception:
        job['qa_sheet'] = None
    job['message'] = 'Merakit video 1080 × 1920 dari gambar Flow.'
    _save(job)
    await asyncio.to_thread(composer.compose_ad, prepared, directory, target_duration=60.0)
    job['state'] = 'completed'
    job['message'] = 'Video selesai dari gambar Flow; periksa kualitas visual dan kesesuaian referensi arsitektur.'
    _save(job)


def _worker(job, handle):
    try:
        asyncio.run(_run(job))
    except Exception as exc:
        job['state'] = 'failed'
        job['message'] = _safe_error(exc)
        for scene in job['scenes']:
            if scene['state'] == 'running':
                scene.update(state='failed', message=job['message'])
        _save(job)
    finally:
        _release(handle)


async def start(plan, confirm_paid):
    if confirm_paid is not True:
        raise ValueError('Persetujuan biaya render harus diberikan secara eksplisit.')
    _check_pause()
    clean = await asyncio.to_thread(_validate, plan)
    _check_pause()
    handle = _lock()
    if handle is None:
        raise RuntimeError('Produksi lain sedang berjalan; tunggu hingga selesai.')
    try:
        for path in ROOT.glob('*/job.json'):
            if re.fullmatch(r'[0-9a-f]{32}', path.parent.name):
                _fail_interrupted(_load(path.parent.name))
        job_id = uuid.uuid4().hex
        _directory(job_id).mkdir(mode=0o700)
        job = {'id': job_id, 'state': 'queued', 'message': 'Produksi dalam antrean.', 'plan': clean,
               'tts': {'model': clean.get('ttsModel') or voice.MODEL,
                       'voice': voice.voice_for(clean.get('ttsModel') or voice.MODEL)},
               'scenes': [{'index': i + 1, 'state': 'queued', 'message': 'Menunggu produksi.'} for i in range(len(clean['scenes']))]}
        _save(job)
        thread = threading.Thread(target=_worker, args=(job, handle), daemon=True)
        thread.start()
    except BaseException:
        _release(handle)
        raise
    return _public(job)


async def get(job_id):
    job = await asyncio.to_thread(_load, job_id)
    job = await asyncio.to_thread(_recover, job)
    return _public(job)


async def file(job_id, kind):
    if kind not in ('video', 'subtitle', 'qa'):
        raise ValueError('Jenis file tidak valid.')
    job = await asyncio.to_thread(_load, job_id)
    if job['state'] != 'completed':
        raise ValueError('File belum tersedia.')
    job_directory = _directory(job_id)
    if job_directory.is_symlink():
        raise ValueError('File tidak tersedia.')
    directory = job_directory.resolve(strict=True)
    if kind == 'qa':
        qa_dir = directory / 'qa'
        path = qa_dir / 'contact-sheet.jpg'
        if qa_dir.is_symlink() or path.is_symlink() or not path.is_file():
            raise ValueError('File tidak tersedia.')
        if qa_dir.resolve().parent != directory or path.resolve().parent != qa_dir.resolve():
            raise ValueError('File tidak tersedia.')
        return path
    path = directory / ('ad.mp4' if kind == 'video' else 'ad.srt')
    if path.is_symlink() or not path.is_file() or path.resolve().parent != directory:
        raise ValueError('File tidak tersedia.')
    return path
