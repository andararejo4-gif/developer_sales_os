"""Assemble ordered local visuals and WAV narration into a portrait ad.

Each subtitle is timed to its complete WAV, not to individual words. Remaining
target time becomes short holds weighted by each scene's planned duration, so
the pace follows the story instead of splitting silence equally. Photos use a
slow 2D camera move (push-in, pull-out, pan, or drift); audio is narration only.
"""
from dataclasses import dataclass
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import wave

from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT, FPS = 1080, 1920, 30
FONT = Path(__file__).resolve().parent / 'fonts' / 'PlayfairDisplay[wght].ttf'
IMAGE_EXTENSIONS = {'.png', '.jpg', '.jpeg', '.webp', '.bmp'}
VIDEO_EXTENSIONS = {'.mp4', '.mov', '.mkv', '.webm'}
MOTIONS = ('push_in', 'zoom_out', 'pan_left', 'pan_right', 'drift_up')


@dataclass(frozen=True)
class AdScene:
    visual_path: str | Path
    audio_path: str | Path
    subtitle: str
    motion: str = 'push_in'
    duration: float | None = None


def _input_file(value):
    if not isinstance(value, (str, Path)) or not str(value) or '://' in str(value):
        raise ValueError('Input harus berupa path file lokal.')
    try:
        path = Path(value).resolve(strict=True)
    except (OSError, RuntimeError) as exc:
        raise ValueError(f'File input tidak ditemukan: {value}') from exc
    if not path.is_file():
        raise ValueError(f'Input bukan file: {value}')
    return path


def _wav_duration(path):
    try:
        with wave.open(str(path), 'rb') as wav:
            frames, rate = wav.getnframes(), wav.getframerate()
            if not frames or not rate or not wav.getnchannels() or wav.getcomptype() != 'NONE':
                raise ValueError('WAV harus berisi audio PCM.')
            remaining = frames
            while remaining:
                count = min(remaining, 65536)
                if len(wav.readframes(count)) != count * wav.getnchannels() * wav.getsampwidth():
                    raise ValueError('Data WAV terpotong.')
                remaining -= count
            return frames / rate
    except (wave.Error, EOFError, OSError) as exc:
        raise ValueError(f'WAV tidak valid: {path}') from exc


def _visual_info(path):
    if path.suffix.lower() not in IMAGE_EXTENSIONS | VIDEO_EXTENSIONS:
        raise ValueError(f'Format visual tidak didukung: {path}')
    try:
        result = subprocess.run(
            ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
             'stream=width,height,duration:format=duration', '-of', 'json', str(path)],
            capture_output=True, text=True, check=True,
        )
        info = json.loads(result.stdout)
        stream = info['streams'][0]
        width, height = int(stream['width']), int(stream['height'])
        if width <= 0 or height <= 0:
            raise ValueError('Dimensi visual tidak valid.')
        if path.suffix.lower() in IMAGE_EXTENSIONS:
            return width, height, None
        duration = float(stream.get('duration') or info.get('format', {}).get('duration'))
        if not math.isfinite(duration) or duration <= 0:
            raise ValueError('Durasi video tidak valid.')
        return width, height, duration
    except (subprocess.CalledProcessError, KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError) as exc:
        raise ValueError(f'Visual tidak valid: {path}') from exc
    except FileNotFoundError as exc:
        raise RuntimeError('ffprobe tidak tersedia di PATH.') from exc


def _subtitle_image(text, path):
    if not isinstance(text, str) or not text.strip() or any(c in text for c in '\r\n\x00'):
        raise ValueError('Subtitle harus berupa satu paragraf tidak kosong.')
    font = ImageFont.truetype(str(FONT), 48)
    words = text.split()
    lines = []
    current = ''
    for word in words:
        candidate = f'{current} {word}'.strip()
        if font.getlength(candidate) <= WIDTH - 200:
            current = candidate
        else:
            if not current or font.getlength(word) > WIDTH - 200:
                raise ValueError('Kata subtitle terlalu panjang untuk area aman.')
            lines.append(current)
            current = word
    lines.append(current)
    if len(lines) > 2:
        raise ValueError('Subtitle terlalu panjang untuk maksimal dua baris.')
    image = Image.new('RGBA', (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    line_height = 65
    y = HEIGHT - 250 - line_height * len(lines)
    for line in lines:
        draw.text((WIDTH / 2, y), line, font=font, fill='white', anchor='mt')
        y += line_height
    image.save(path)
    return '\n'.join(lines)


def _timestamp(seconds):
    milliseconds = round(seconds * 1000)
    hours, milliseconds = divmod(milliseconds, 3600000)
    minutes, milliseconds = divmod(milliseconds, 60000)
    seconds, milliseconds = divmod(milliseconds, 1000)
    return f'{hours:02}:{minutes:02}:{seconds:02},{milliseconds:03}'


def _motion_expr(motion, frames):
    progress = f'min(on,{frames})/{frames}'
    if motion == 'push_in':
        return f"z='1+0.06*{progress}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
    if motion == 'zoom_out':
        return f"z='1.06-0.06*{progress}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
    if motion == 'pan_left':
        return f"z='1.06':x='(iw-iw/zoom)*(1-{progress})':y='ih/2-(ih/zoom/2)'"
    if motion == 'pan_right':
        return f"z='1.06':x='(iw-iw/zoom)*{progress}':y='ih/2-(ih/zoom/2)'"
    if motion == 'drift_up':
        return f"z='1.05':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(1-{progress})'"
    raise ValueError(f'Gerak kamera tidak dikenali: {motion}')


def compose_ad(scenes, output_dir, *, target_duration=60.0):
    """Write ad.mp4 and ad.srt in an existing directory without overwriting files.

    scenes is an ordered sequence of AdScene objects. target_duration may be
    specified explicitly. Remaining time is split into short holds weighted by
    each scene's planned duration; short video clips hold their final frame.
    """
    if not scenes:
        raise ValueError('Setidaknya satu adegan diperlukan.')
    if not isinstance(target_duration, (int, float)) or isinstance(target_duration, bool) or not math.isfinite(target_duration) or target_duration <= 0:
        raise ValueError('Target durasi harus positif dan terbatas.')
    directory = Path(output_dir).resolve(strict=True)
    if not directory.is_dir():
        raise ValueError('Direktori output tidak valid.')
    movie, subtitles = directory / 'ad.mp4', directory / 'ad.srt'
    if movie.exists() or movie.is_symlink() or subtitles.exists() or subtitles.is_symlink():
        raise FileExistsError('Output ad.mp4 atau ad.srt sudah ada.')
    prepared = []
    for scene in scenes:
        if not isinstance(scene, AdScene):
            raise ValueError('Setiap adegan harus berupa AdScene.')
        if scene.motion not in MOTIONS:
            raise ValueError(f'Gerak kamera tidak dikenali: {scene.motion}')
        if scene.duration is not None:
            if isinstance(scene.duration, bool) or not isinstance(scene.duration, (int, float)) or not math.isfinite(scene.duration) or scene.duration <= 0:
                raise ValueError('Durasi rencana adegan harus positif.')
        visual, audio = _input_file(scene.visual_path), _input_file(scene.audio_path)
        duration = _wav_duration(audio)
        width, height, clip_duration = _visual_info(visual)
        prepared.append((scene, visual, audio, duration, width, height, clip_duration))
    total = sum(item[3] for item in prepared)
    if total > target_duration:
        raise ValueError(f'Total WAV {total:.3f} detik melebihi target {target_duration:.3f} detik; sesuaikan naskah atau target secara eksplisit.')
    remaining = target_duration - total
    weights = []
    for scene, _visual, _audio, duration, _w, _h, _clip in prepared:
        weights.append(max(scene.duration - duration, 0.1) if scene.duration is not None else 1.0)
    weight_sum = sum(weights)
    holds = [remaining * weight / weight_sum for weight in weights]

    with tempfile.TemporaryDirectory(prefix='.ad-compose-', dir=directory) as tmp:
        tmp = Path(tmp)
        command = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-n']
        filters, video_labels, audio_labels, cues = [], [], [], []
        elapsed = 0.0
        for index, (scene, visual, audio, duration, width, height, clip_duration) in enumerate(prepared):
            overlay = tmp / f'subtitle-{index}.png'
            subtitle_text = _subtitle_image(scene.subtitle, overlay)
            hold = holds[index]
            scene_duration = duration + hold
            fade = min(0.25, scene_duration / 3)
            if visual.suffix.lower() in IMAGE_EXTENSIONS:
                command += ['-loop', '1', '-framerate', str(FPS)]
            command += ['-i', str(visual), '-i', str(audio), '-loop', '1', '-framerate', str(FPS), '-i', str(overlay)]
            v, a, s = index * 3, index * 3 + 1, index * 3 + 2
            portrait = abs((width / height) - (WIDTH / HEIGHT)) <= 0.15
            if visual.suffix.lower() in IMAGE_EXTENSIONS and portrait:
                frames = max(1, round(scene_duration * FPS))
                motion = _motion_expr(scene.motion, frames)
                filters.append(
                    f'[{v}:v]scale={WIDTH * 2}:{HEIGHT * 2}:force_original_aspect_ratio=increase,'
                    f'crop={WIDTH * 2}:{HEIGHT * 2},setsar=1,'
                    f'zoompan={motion}:d=1:s={WIDTH}x{HEIGHT}:fps={FPS},'
                    f'tpad=stop_mode=clone:stop_duration={scene_duration:.9f},'
                    f'trim=duration={scene_duration:.9f},setpts=PTS-STARTPTS,'
                    f'fade=t=in:st=0:d={fade:.9f},fade=t=out:st={scene_duration - fade:.9f}:d={fade:.9f}[base{index}]'
                )
            else:
                filters.append(f'[{v}:v]split=2[bgsrc{index}][fgsrc{index}]')
                filters.append(f'[bgsrc{index}]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},boxblur=25:5,setsar=1[bg{index}]')
                filters.append(f'[fgsrc{index}]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=decrease,setsar=1[fg{index}]')
                filters.append(f'[bg{index}][fg{index}]overlay=(W-w)/2:(H-h)/2,fps={FPS},tpad=stop_mode=clone:stop_duration={scene_duration:.9f},trim=duration={scene_duration:.9f},setpts=PTS-STARTPTS,fade=t=in:st=0:d={fade:.9f},fade=t=out:st={scene_duration - fade:.9f}:d={fade:.9f}[base{index}]')
            filters.append(f'[{s}:v]format=rgba,trim=duration={duration:.9f},setpts=PTS-STARTPTS,fade=t=in:st=0:d={min(0.25, duration / 3):.9f}:alpha=1,fade=t=out:st={duration - min(0.25, duration / 3):.9f}:d={min(0.25, duration / 3):.9f}:alpha=1[sub{index}]')
            filters.append(f'[base{index}][sub{index}]overlay=eof_action=pass:format=auto,format=yuv420p[v{index}]')
            filters.append(f'[{a}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=pad_dur={hold:.9f},asetpts=PTS-STARTPTS[a{index}]')
            video_labels.append(f'[v{index}]')
            audio_labels.append(f'[a{index}]')
            cues.append(f'{index + 1}\n{_timestamp(elapsed)} --> {_timestamp(elapsed + duration)}\n{subtitle_text}\n')
            elapsed += scene_duration
        filters.append(''.join(video_labels) + f'concat=n={len(prepared)}:v=1:a=0[outv]')
        filters.append(''.join(audio_labels) + f'concat=n={len(prepared)}:v=0:a=1[outa]')
        temp_movie, temp_srt = tmp / 'ad.mp4', tmp / 'ad.srt'
        command += ['-filter_complex', ';'.join(filters), '-map', '[outv]', '-map', '[outa]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', str(temp_movie)]
        temp_srt.write_text('\n'.join(cues), encoding='utf-8')
        try:
            subprocess.run(command, check=True, capture_output=True, text=True)
        except subprocess.CalledProcessError as exc:
            raise RuntimeError(f'Perakitan video gagal: {exc.stderr.strip()}') from exc
        except FileNotFoundError as exc:
            raise RuntimeError('ffmpeg tidak tersedia di PATH.') from exc
        os.link(temp_movie, movie)
        try:
            os.link(temp_srt, subtitles)
        except BaseException:
            movie.unlink()
            raise
    return {'video_path': str(movie), 'subtitle_path': str(subtitles), 'duration': target_duration,
            'narration_duration': total, 'pause_per_scene': remaining / len(prepared), 'scene_holds': holds}


def _main():
    try:
        raw = sys.stdin.buffer.read(65537)
        if len(raw) > 65536:
            raise ValueError('Input JSON terlalu besar.')
        request = json.loads(raw)
        if not isinstance(request, dict) or not isinstance(request.get('scenes'), list):
            raise ValueError('Input harus berisi daftar scenes.')
        scenes = [AdScene(**scene) for scene in request['scenes']]
        kwargs = {}
        if 'target_duration' in request:
            kwargs['target_duration'] = request['target_duration']
        result = compose_ad(scenes, request['output_dir'], **kwargs)
        print(json.dumps({'ok': True, 'result': result}, ensure_ascii=False))
    except (ValueError, TypeError, KeyError, OSError, RuntimeError) as exc:
        print(json.dumps({'ok': False, 'error': str(exc)}, ensure_ascii=False))
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(_main())
