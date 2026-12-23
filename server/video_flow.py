"""Isolated Flow video automation with an explicit paid-render confirmation."""
import asyncio
import base64
import fcntl
import hashlib
import json
import os
import re
import tempfile
import time
import urllib.request
import uuid
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit

import websocket

BASE = Path.home() / '.local/share/flow-video/jobs'
CDP = 'http://127.0.0.1:9223/json/list'
EDITOR = '[role="textbox"][contenteditable="true"][aria-label="Apa yang ingin Anda buat?"]'
REF_DIRS = (
    Path('/home/Hades01/developer-sales-os-api/public/brand/ref-pack-v2/rv2'),
    Path('/home/Hades01/developer-sales-os-api/public/brand/project-refs'),
    Path('/opt/hermes-dashboard/data/video-ad-flow-refs'),
)
# rv2-*: render arsitektur asli; gen-*: frame hasil Flow sebelumnya untuk kesinambungan karakter.
REF_PATTERN = re.compile(r'^(?:rv2|gen)-[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$', re.IGNORECASE)
MAX_REFERENCES = 2


@contextmanager
def _locked():
    BASE.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (BASE / '.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def _path(job_id):
    if not re.fullmatch(r'[0-9a-f]{32}', job_id or ''):
        raise ValueError('ID pekerjaan tidak valid.')
    return BASE / (job_id + '.json')


def _load(job_id):
    try:
        return json.loads(_path(job_id).read_text(encoding='utf-8'))
    except FileNotFoundError:
        raise ValueError('Pekerjaan tidak ditemukan.')


def _save(job):
    fd, name = tempfile.mkstemp(prefix='.job-', dir=BASE)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(job, f, ensure_ascii=False)
        os.replace(name, _path(job['id']))
    finally:
        if os.path.exists(name):
            os.unlink(name)


def _target(target_id=None):
    try:
        with urllib.request.urlopen(CDP, timeout=4) as response:
            pages = json.load(response)
    except (OSError, ValueError) as exc:
        raise RuntimeError('Chrome video pada port 9223 tidak tersedia.') from exc
    matches = []
    for page in pages:
        url = urlsplit(page.get('url', ''))
        if (page.get('type') == 'page' and url.scheme == 'https'
                and url.hostname == 'flow.google.com' and url.path.startswith('/project/')
                and (target_id is None or page.get('id') == target_id)):
            matches.append(page)
    if len(matches) != 1:
        raise RuntimeError('Buka tepat satu project Flow di browser video; jangan ganti tab pekerjaan.')
    return matches[0]


class _CDP:
    def __init__(self, target):
        self.ws = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=20, suppress_origin=True)
        self.seq = 0

    def close(self):
        self.ws.close()

    def call(self, method, params):
        self.seq += 1
        request_id = self.seq
        self.ws.send(json.dumps({'id': request_id, 'method': method, 'params': params}))
        while True:
            response = json.loads(self.ws.recv())
            if response.get('id') == request_id:
                if 'error' in response:
                    raise RuntimeError('Perintah browser video gagal: ' + response['error'].get('message', 'error'))
                return response.get('result', {})

    def evaluate(self, expression, await_promise=False):
        result = self.call('Runtime.evaluate', {'expression': expression, 'returnByValue': True, 'awaitPromise': await_promise})
        if result.get('exceptionDetails') or result.get('result', {}).get('subtype') == 'error':
            raise RuntimeError('Tidak dapat membaca atau mengakses halaman Flow.')
        return result.get('result', {}).get('value')


def _snapshot(cdp):
    return cdp.evaluate('''(() => {
      const visible = e => !!(e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
      const editors = [...document.querySelectorAll(%s)].filter(visible);
      const media = [...document.querySelectorAll('flow-chat-scroller img, flow-chat-scroller video')]
        .filter(e => visible(e) && !e.closest('flow-chat-empty-state') && !e.closest('.user-row') &&
          !e.closest('.chip-image') &&
          (e.tagName === 'VIDEO' || (e.naturalWidth >= 256 && e.naturalHeight >= 256)))
        .map(e => ({src:e.currentSrc || e.src || '', kind:e.tagName === 'VIDEO' ? 'video' : 'image'}))
        .filter(e => e.src);
      return {editors:editors.length, editorText:editors.length === 1 ? editors[0].innerText : null,
        media, progress: [...document.querySelectorAll('[role="progressbar"]')].filter(visible).length,
        alerts:[...document.querySelectorAll('[role="alert"]')].filter(visible).map(e => e.innerText.trim()).filter(Boolean).slice(0, 5)};
    })()''' % json.dumps(EDITOR))


def _fingerprint(src):
    return hashlib.sha256(src.encode('utf-8')).hexdigest()


def _normalize_prompt(prompt):
    return re.sub(r'\s+', ' ', prompt).strip()


def _public(job):
    result = {k: job[k] for k in ('id', 'created_at', 'state', 'message', 'output', 'progress_visible', 'alerts')}
    result['references'] = job.get('references', [])
    return result


def _validate_references(references):
    if references is None:
        return None
    if not isinstance(references, (list, tuple)):
        raise ValueError('Daftar referensi harus berupa larik nama file referensi.')
    clean = []
    for value in references:
        if not isinstance(value, str) or not REF_PATTERN.fullmatch(value.strip()):
            raise ValueError('Nama referensi tidak valid.')
        name = value.strip()
        if name not in clean:
            clean.append(name)
    if len(clean) > MAX_REFERENCES:
        raise ValueError('Terlalu banyak referensi untuk satu adegan.')
    return clean


def _find_local_ref_file(name):
    raw = str(name or '').strip()
    if not REF_PATTERN.fullmatch(raw):
        return None
    safe = os.path.basename(raw)
    for directory in REF_DIRS:
        try:
            base = Path(directory).resolve()
            candidate = (base / safe).resolve()
        except OSError:
            continue
        if candidate.parent == base and candidate.is_file():
            return candidate
    return None


def _reference_count(cdp):
    value = cdp.evaluate('''(() => {
      const t = document.querySelector(%s) || document.querySelector('[contenteditable=true]');
      if (!t) return 0;
      let b = t;
      for (let i = 0; i < 8 && b.parentElement; i++) {
        b = b.parentElement;
        if ([...b.querySelectorAll('button')].some(e => /Mulai pembuatan/i.test(e.getAttribute('aria-label') || ''))) break;
      }
      return [...b.querySelectorAll('img')].filter(i => !/gstatic\\.com\\/aitestkitchen|\\.svg($|\\?)|prompt-warning/i.test((i.src || '') + ' ' + (i.className || ''))).length;
    })()''' % json.dumps(EDITOR))
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        raise RuntimeError('Jumlah referensi di kotak perintah tidak dapat dibaca.') from None


def _real_click(cdp, element_js):
    rect_js = '''(() => {
      const el = %s;
      if (!el) return {err: 'NOEL'};
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return {err: 'HIDDEN'};
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(el === hit || el.contains(hit) || hit.contains(el))) return {err: 'COVERED'};
      return {x, y};
    })()''' % element_js
    rect = cdp.evaluate(rect_js)
    if isinstance(rect, dict) and rect.get('err') == 'COVERED':
        cdp.evaluate('(() => { const el = %s; if (el && el.scrollIntoView) el.scrollIntoView({block: "center", inline: "center"}); return 1; })()' % element_js)
        time.sleep(0.25)
        rect = cdp.evaluate(rect_js)
    if not isinstance(rect, dict) or 'err' in rect:
        return 'NOEL' if not isinstance(rect, dict) else rect.get('err', 'NOEL')
    cdp.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': rect['x'], 'y': rect['y']})
    time.sleep(0.08)
    cdp.call('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': rect['x'], 'y': rect['y'], 'button': 'left', 'clickCount': 1})
    time.sleep(0.06)
    cdp.call('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': rect['x'], 'y': rect['y'], 'button': 'left', 'clickCount': 1})
    return 'OK'


def _close_popover(cdp):
    for kind in ('rawKeyDown', 'keyUp'):
        cdp.call('Input.dispatchKeyEvent', {
            'type': kind, 'key': 'Escape', 'code': 'Escape',
            'windowsVirtualKeyCode': 27, 'nativeVirtualKeyCode': 27,
        })
    time.sleep(0.4)


def _clear_references(cdp):
    for _ in range(4):
        if _reference_count(cdp) == 0:
            return
        _real_click(cdp, "[...document.querySelectorAll('button')].find(e=>/^(Hapus perintah|Clear prompt)$/i.test((e.getAttribute('aria-label')||'').trim()))")
        time.sleep(1.0)
    raise RuntimeError('Referensi lama tidak bisa dihapus dari kotak perintah Flow video.')


def _upload_reference(cdp, local_path):
    cdp.call('Page.enable', {})
    cdp.call('DOM.enable', {})
    cdp.call('Page.setInterceptFileChooserDialog', {'enabled': True})
    try:
        if _real_click(cdp, "[...document.querySelectorAll('button')].find(e=>/Upload media|Unggah media/i.test(e.innerText||''))") != 'OK':
            raise RuntimeError('Tombol unggah media Flow video tidak ditemukan.')
        time.sleep(1.0)
        document = cdp.call('DOM.getDocument', {'depth': -1})
        root_id = document['root']['nodeId']
        query = cdp.call('DOM.querySelectorAll', {'nodeId': root_id, 'selector': 'input[type=file]'})
        node_ids = query.get('nodeIds') or []
        if not node_ids:
            raise RuntimeError('Input unggah file tidak muncul di Flow video.')
        cdp.call('DOM.setFileInputFiles', {'nodeId': node_ids[-1], 'files': [str(local_path)]})
        time.sleep(2.5)
        _real_click(cdp, "[...document.querySelectorAll('button')].find(e=>/^(Setuju|Saya setuju|Saya mengerti|Agree|I agree|I understand|Continue|Lanjutkan)$/i.test((e.innerText||'').trim()))")
        time.sleep(1.5)
    finally:
        try:
            cdp.call('Page.setInterceptFileChooserDialog', {'enabled': False})
        except Exception:
            pass


def _attach_reference(cdp, name):
    before = _reference_count(cdp)
    if _real_click(cdp, "[...document.querySelectorAll('button')].find(e=>/Tambahkan bahan/i.test(e.getAttribute('aria-label')||''))") != 'OK':
        raise RuntimeError('Tombol bahan Flow video tidak ditemukan.')
    time.sleep(1.5)
    item = ("[...document.querySelectorAll('button')].filter(e=>e.getClientRects().length).find(e=>{"
            "const t=e.innerText||'';return t.includes(%s)&&/Gambar|Image/.test(t)&&!/Mengupload|Uploading/i.test(t);})"
            % json.dumps(name))
    if not cdp.evaluate('!!' + item):
        cdp.evaluate("(()=>{const i=[...document.querySelectorAll('input')].find(e=>/Telusuri aset/i.test(e.placeholder||''));if(i){i.focus();i.select();}return 1})()")
        cdp.call('Input.insertText', {'text': name})
        time.sleep(2.0)
    if not cdp.evaluate('!!' + item):
        local_path = _find_local_ref_file(name)
        if local_path is None:
            _close_popover(cdp)
            raise RuntimeError('File referensi tidak ditemukan di server.')
        _upload_reference(cdp, local_path)
        deadline = time.time() + 30
        while time.time() < deadline:
            if _reference_count(cdp) >= before + 1:
                _close_popover(cdp)
                return
            if cdp.evaluate('!!' + item):
                break
            time.sleep(1.5)
        if not cdp.evaluate('!!' + item):
            cdp.evaluate("(()=>{const i=[...document.querySelectorAll('input')].find(e=>/Telusuri aset/i.test(e.placeholder||''));if(i){i.focus();i.select();}return 1})()")
            for kind in ('keyDown', 'keyUp'):
                cdp.call('Input.dispatchKeyEvent', {'type': kind, 'key': 'Backspace', 'code': 'Backspace', 'windowsVirtualKeyCode': 8})
            deadline = time.time() + 12
            while time.time() < deadline and not cdp.evaluate('!!' + item):
                time.sleep(1.5)
        if not cdp.evaluate('!!' + item):
            _close_popover(cdp)
            time.sleep(0.8)
            _real_click(cdp, "[...document.querySelectorAll('button')].find(e=>/Tambahkan bahan/i.test(e.getAttribute('aria-label')||''))")
            time.sleep(1.5)
            if not cdp.evaluate('!!' + item):
                cdp.evaluate("(()=>{const i=[...document.querySelectorAll('input')].find(e=>/Telusuri aset/i.test(e.placeholder||''));if(i){i.focus();i.select();}return 1})()")
                cdp.call('Input.insertText', {'text': name})
                time.sleep(2.0)
    if _real_click(cdp, item) != 'OK':
        _close_popover(cdp)
        raise RuntimeError('Referensi tidak ditemukan di galeri Flow video.')
    time.sleep(1.5)
    if _reference_count(cdp) < before + 1:
        _real_click(cdp, "[...document.querySelectorAll('button')].filter(e=>e.getClientRects().length).find(e=>/Tambahkan ke perintah/i.test(e.innerText||''))")
        time.sleep(2.0)
    if _reference_count(cdp) < before + 1:
        _close_popover(cdp)
        raise RuntimeError('Referensi tidak menempel di kotak perintah Flow video.')


def _stored_output(job):
    output = job.get('output') if isinstance(job.get('output'), dict) else {}
    if not job.get('downloaded'):
        return None
    content_types = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}
    path = job.get('downloaded_path')
    digest = job.get('downloaded_sha256')
    if path and digest:
        file_path = Path(path)
        if file_path.is_file() and file_path.suffix.lower() in content_types:
            with file_path.open('rb') as stream:
                if hashlib.file_digest(stream, 'sha256').hexdigest() == digest:
                    quality = output.get('quality') if output.get('quality') in ('original', 'preview') else 'preview'
                    return {'job_id': job['id'], 'path': str(file_path), 'content_type': content_types[file_path.suffix.lower()],
                            'size': file_path.stat().st_size, 'quality': quality}
        return None
    if path or digest:
        return None
    candidates = [item for item in BASE.glob(job['id'] + '-*')
                  if item.is_file() and item.suffix.lower() in content_types]
    if len(candidates) != 1:
        return None
    file_path = candidates[0]
    with file_path.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    quality = output.get('quality') if output.get('quality') in ('original', 'preview') else 'preview'
    job['downloaded_path'] = str(file_path)
    job['downloaded_sha256'] = digest
    job['output'] = {'available': True, 'kind': 'image', 'downloaded': True, 'quality': quality}
    _save(job)
    return {'job_id': job['id'], 'path': str(file_path), 'content_type': content_types[file_path.suffix.lower()],
            'size': file_path.stat().st_size, 'quality': quality}


def _find_reusable(prompt, references=None):
    clean_references = _validate_references(references)
    target = _target()
    project_url = target['url'].split('?')[0].rstrip('/')
    prompt_hash = _fingerprint(_normalize_prompt(prompt))
    with _locked():
        matches = []
        for path in BASE.glob('*.json'):
            try:
                job = json.loads(path.read_text(encoding='utf-8'))
            except (OSError, ValueError):
                continue
            if job.get('prompt_hash') != prompt_hash or job.get('project_url') != project_url:
                continue
            if clean_references is not None and job.get('references', []) != clean_references:
                continue
            stored = _stored_output(job)
            if stored is not None:
                matches.append((job.get('created_at', 0), stored))
        if not matches:
            return None
        matches.sort(key=lambda item: item[0], reverse=True)
        return matches[0][1]


async def find_reusable(prompt, references=None):
    return await asyncio.to_thread(_find_reusable, prompt, references)


def _check_project(target, job):
    if target['url'].split('?')[0].rstrip('/') != job['project_url']:
        raise RuntimeError('Project Flow telah berubah; buka kembali project pekerjaan ini.')


def _refresh(job):
    target = _target(job['target_id'])
    _check_project(target, job)
    cdp = _CDP(target)
    try:
        snap = _snapshot(cdp)
    finally:
        cdp.close()
    candidates = [v for v in snap['media'] if _fingerprint(v['src']) not in job['baseline']]
    job['progress_visible'] = bool(snap['progress'])
    job['alerts'] = snap['alerts']
    if len(candidates) == 1:
        job['state'] = 'output_candidate'
        job['message'] = 'Media baru terlihat di percakapan; pastikan di VNC bahwa ini hasil pekerjaan Anda.'
        job['output'] = {'available': True, 'kind': candidates[0]['kind'], 'downloaded': job.get('downloaded', False)}
    elif len(candidates) > 1:
        job['state'] = 'ambiguous'
        job['message'] = 'Lebih dari satu media baru terlihat; pilih dan unduh secara manual di VNC.'
        job['output'] = {'available': False, 'downloaded': job.get('downloaded', False)}
    else:
        job['state'] = 'unobserved'
        job['message'] = 'Belum ada media baru yang terlihat; periksa status pembuatan di VNC.'
        job['output'] = {'available': False, 'downloaded': job.get('downloaded', False)}
    _save(job)
    return candidates


def _submit_prompt(prompt, confirm_paid=False, references=None):
    if confirm_paid is not True:
        raise ValueError('Persetujuan biaya render harus diberikan secara eksplisit.')
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 30000:
        raise ValueError('Prompt harus berisi 1–30000 karakter.')
    clean_references = _validate_references(references)
    with _locked():
        target = _target()
        cdp = _CDP(target)
        try:
            snap = _snapshot(cdp)
            if snap['editors'] != 1:
                raise RuntimeError('Panel editor Flow tidak ditemukan atau tidak unik.')
            if (snap['editorText'] or '').strip():
                raise RuntimeError('Editor Flow tidak kosong; hapus atau kirim isinya secara manual terlebih dahulu.')
            if clean_references is not None:
                _clear_references(cdp)
                for name in clean_references:
                    _attach_reference(cdp, name)
                if _reference_count(cdp) != len(clean_references):
                    raise RuntimeError('Jumlah referensi di kotak perintah tidak sesuai.')
            job = {'id': uuid.uuid4().hex, 'created_at': int(time.time()),
                   'target_id': target['id'], 'project_url': target['url'].split('?')[0].rstrip('/'),
                   'prompt_hash': _fingerprint(_normalize_prompt(prompt)),
                   'baseline': [_fingerprint(v['src']) for v in snap['media']],
                   'references': clean_references or [],
                   'state': 'input_in_progress', 'message': 'Memasukkan prompt ke editor.',
                   'output': {'available': False, 'downloaded': False}, 'progress_visible': False, 'alerts': []}
            _save(job)
            try:
                focused = cdp.evaluate('''(() => { const es = [...document.querySelectorAll(%s)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); if (es.length !== 1 || es[0].innerText.trim()) return false; es[0].focus(); return document.activeElement === es[0]; })()''' % json.dumps(EDITOR))
                if not focused:
                    raise RuntimeError('Editor berubah atau tidak dapat difokuskan.')
                cdp.call('Input.insertText', {'text': prompt})
                after = _snapshot(cdp)
                if after['editors'] != 1 or _normalize_prompt(after['editorText'] or '') != _normalize_prompt(prompt):
                    raise RuntimeError('Isi editor tidak dapat diverifikasi; periksa VNC sebelum melanjutkan.')
            except Exception:
                job['state'] = 'input_uncertain'
                job['message'] = 'Input gagal atau belum dapat diverifikasi; periksa editor di VNC.'
                _save(job)
                raise
            job['state'] = 'starting'
            job['message'] = 'Memulai pembuatan yang telah disetujui.'
            _save(job)
            try:
                point = cdp.evaluate('''(() => {
                  const buttons = [...document.querySelectorAll('button[aria-label="Mulai pembuatan"]')]
                    .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
                  if (buttons.length !== 1 || buttons[0].disabled || buttons[0].getAttribute('aria-disabled') === 'true') return null;
                  const r = buttons[0].getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
                  const hit = document.elementFromPoint(x, y);
                  if (!hit || !buttons[0].contains(hit)) return null;
                  return {x, y};
                })()''')
                if not point:
                    raise RuntimeError('Tombol Mulai pembuatan tidak tersedia; periksa VNC.')
                cdp.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', **point})
                cdp.call('Input.dispatchMouseEvent', {'type': 'mousePressed', 'button': 'left', 'clickCount': 1, **point})
                cdp.call('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'button': 'left', 'clickCount': 1, **point})
            except Exception:
                job['state'] = 'start_uncertain'
                job['message'] = 'Status mulai tidak pasti; periksa VNC sebelum mencoba lagi.'
                _save(job)
                raise
            job['state'] = 'submitted'
            job['message'] = 'Klik mulai dikirim; status pembuatan harus diperiksa di VNC.'
            _save(job)
            return _public(job)
        finally:
            cdp.close()


def _list_jobs():
    with _locked():
        jobs = []
        for path in BASE.glob('*.json'):
            try:
                jobs.append(_public(json.loads(path.read_text(encoding='utf-8'))))
            except (OSError, ValueError, KeyError):
                continue
        return sorted(jobs, key=lambda j: j['created_at'], reverse=True)


def _get_job(job_id):
    with _locked():
        job = _load(job_id)
        if job['state'] not in ('input_uncertain', 'input_in_progress'):
            _refresh(job)
        return _public(job)


def _conversation(cdp):
    return cdp.evaluate('''(() => {
      const rows = [...document.querySelectorAll('flow-chat-scroller .message-row')];
      const turns = []; let turn = null;
      for (const row of rows) {
        const prompt = row.querySelector('.user-bubble flow-structured-prompt-text .prompt-text');
        if (prompt) {
          turn = {prompt: prompt.innerText.trim(), images: []};
          turns.push(turn);
        } else if (turn && row.querySelector('.agent-bubble')) {
          if (/\\b(?:gambar|foto)\\b[^\\n]*\\bsudah (?:selesai dibuat|siap)\\b|\\b(?:images?|photos?|pictures?)\\b[^\\n]*\\b(?:is|are)\\s+ready\\b/i.test(row.innerText)) turn.completed = true;
          for (const image of row.querySelectorAll('flow-a2ui-multiple-choice flow-a2ui-image-option img.image-thumbnail')) {
            if (image.getClientRects().length && image.naturalWidth && image.naturalHeight)
              turn.images.push({src: image.currentSrc || image.src, alt: image.alt || '', width: image.naturalWidth, height: image.naturalHeight});
          }
        }
      }
      return turns;
    })()''')


def _verified_images(job, cdp):
    if not job.get('prompt_hash') or job['state'] in ('input_uncertain', 'input_in_progress', 'starting', 'start_uncertain'):
        raise RuntimeError('Pekerjaan tidak memiliki bukti prompt terkirim yang cukup untuk mengikat hasil.')
    for path in BASE.glob('*.json'):
        if path.name != job['id'] + '.json':
            other = json.loads(path.read_text(encoding='utf-8'))
            if other.get('target_id') == job['target_id'] and other.get('prompt_hash') == job['prompt_hash']:
                raise RuntimeError('Prompt dipakai lebih dari satu pekerjaan; unduh manual di VNC.')
    turns = _conversation(cdp)
    matched = [t for t in turns if _fingerprint(_normalize_prompt(t['prompt'])) == job['prompt_hash']]
    if not matched:
        raise RuntimeError('Prompt di percakapan tidak ditemukan; unduh manual di VNC.')
    completed = [t for t in matched if t.get('completed')]
    if not completed:
        raise RuntimeError('Pernyataan bahwa gambar selesai belum terdeteksi; periksa VNC.')
    if len(completed) != 1:
        raise RuntimeError('Lebih dari satu hasil selesai untuk prompt ini; unduh manual di VNC.')
    images = [v for v in completed[0]['images'] if _fingerprint(v['src']) not in job['baseline']]
    if not images:
        raise RuntimeError('Hasil gambar baru belum tersedia.')
    return completed[0], images


def _output_token(image):
    return _fingerprint(image['src'] + '\0' + image.get('alt', ''))


def _list_outputs(job_id):
    with _locked():
        job = _load(job_id)
        target = _target(job['target_id'])
        _check_project(target, job)
        cdp = _CDP(target)
        try:
            _, images = _verified_images(job, cdp)
            return [{'index': i, 'token': _output_token(image), 'alt': image.get('alt', ''),
                     'display_width': image['width'], 'display_height': image['height'], 'quality': 'preview'}
                    for i, image in enumerate(images)]
        finally:
            cdp.close()


def _download_output(job_id, index=None, token=None):
    with _locked():
        job = _load(job_id)
        if not job.get('prompt_hash') or job['state'] in ('input_uncertain', 'input_in_progress', 'starting', 'start_uncertain'):
            raise RuntimeError('Pekerjaan tidak memiliki bukti prompt terkirim yang cukup untuk mengikat hasil.')
        if job.get('original_sha256') and index is None and token is None:
            original = BASE / (job_id + '-original.jpg')
            try:
                with original.open('rb') as f:
                    digest = hashlib.file_digest(f, 'sha256').hexdigest()
                if digest == job['original_sha256']:
                    return {'job_id': job_id, 'path': str(original), 'content_type': 'image/jpeg',
                            'size': original.stat().st_size, 'quality': 'original'}
            except FileNotFoundError:
                pass
            raise RuntimeError('File asli yang tersimpan tidak tersedia atau telah berubah.')
        target = _target(job['target_id'])
        _check_project(target, job)
        cdp = _CDP(target)
        try:
            turn, images = _verified_images(job, cdp)
            if index is None and token is None and len(images) == 1:
                index = 0
            elif type(index) is not int or index < 0 or index >= len(images) or token != _output_token(images[index]):
                raise ValueError('Indeks atau token hasil tidak valid; muat ulang daftar hasil.')
            image = images[index]
            src = urlsplit(image['src'])
            if src.scheme != 'https' or src.hostname != 'flow.google.com' or not src.path.startswith('/asb/'):
                raise RuntimeError('Sumber gambar Flow tidak dikenali; unduh manual di VNC.')
            result = cdp.evaluate('''(async () => {
              const src = %s, expectedPrompt = %s, expectedImages = %s, limit = 20 * 1024 * 1024;
              let matching = false, prompts = 0, found = [], completedCount = 0;
              for (const row of document.querySelectorAll('flow-chat-scroller .message-row')) {
                const prompt = row.querySelector('.user-bubble flow-structured-prompt-text .prompt-text');
                if (prompt) { matching = prompt.innerText.replace(/\\s+/g, ' ').trim() === expectedPrompt; if (matching) prompts++; }
                else if (matching && row.querySelector('.agent-bubble')) {
                  if (/\\b(?:gambar|foto)\\b[^\\n]*\\bsudah (?:selesai dibuat|siap)\\b|\\b(?:images?|photos?|pictures?)\\b[^\\n]*\\b(?:is|are)\\s+ready\\b/i.test(row.innerText)) {
                    completedCount++;
                    found = [];
                    for (const e of row.querySelectorAll('flow-a2ui-multiple-choice flow-a2ui-image-option img.image-thumbnail'))
                      if (e.getClientRects().length && e.naturalWidth && e.naturalHeight)
                        found.push({src:e.currentSrc || e.src, alt:e.alt || ''});
                  }
                }
              }
              if (!prompts || completedCount !== 1 || JSON.stringify(found) !== JSON.stringify(expectedImages)) throw Error('result changed');
              const fullSrc = src.replace(/=s\\d+(-rw)?$/, '=s0');
              let response = null, usedFull = false;
              if (fullSrc !== src) {
                try {
                  const candidate = await fetch(fullSrc, {credentials:'same-origin', redirect:'error'});
                  if (candidate.ok && candidate.body) { response = candidate; usedFull = true; }
                } catch {}
              }
              if (!response) response = await fetch(src, {credentials:'same-origin', redirect:'error'});
              if (!response.ok || !response.body) throw Error('image fetch failed');
              const reader = response.body.getReader(), chunks = []; let size = 0;
              while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length;
                if (size > limit) { await reader.cancel(); throw Error('image too large'); } chunks.push(part.value); }
              const bytes = new Uint8Array(size); let offset = 0;
              for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
              let binary = ''; for (let i = 0; i < size; i += 32768)
                binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
              return {data:btoa(binary), type:(response.headers.get('content-type') || '').split(';')[0].toLowerCase(), full:usedFull};
            })()''' % (json.dumps(image['src']), json.dumps(_normalize_prompt(turn['prompt'])),
                         json.dumps([{'src': item['src'], 'alt': item.get('alt', '')} for item in turn['images']])), await_promise=True)
        finally:
            cdp.close()
        if not result or result.get('type') not in ('image/png', 'image/jpeg', 'image/webp'):
            raise RuntimeError('Respons bukan format gambar yang didukung.')
        data = base64.b64decode(result['data'], validate=True)
        signatures = {'image/png': b'\x89PNG\r\n\x1a\n', 'image/jpeg': b'\xff\xd8\xff', 'image/webp': b'RIFF'}
        if not data.startswith(signatures[result['type']]) or (result['type'] == 'image/webp' and data[8:12] != b'WEBP'):
            raise RuntimeError('Isi respons bukan gambar yang valid.')
        suffix = {'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp'}[result['type']]
        quality = 'original' if result.get('full') else 'preview'
        destination = BASE / (job_id + '-' + _output_token(image)[:16] + suffix)
        fd, name = tempfile.mkstemp(prefix='.image-', dir=BASE)
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(data)
            os.replace(name, destination)
        finally:
            if os.path.exists(name):
                os.unlink(name)
        job['downloaded'] = True
        job['downloaded_path'] = str(destination)
        job['downloaded_sha256'] = hashlib.sha256(data).hexdigest()
        job['output'] = {'available': True, 'kind': 'image', 'downloaded': True, 'quality': quality}
        _save(job)
        return {'job_id': job_id, 'index': index, 'token': _output_token(image), 'alt': image.get('alt', ''),
                'path': str(destination), 'content_type': result['type'],
                'size': len(data), 'display_width': image['width'], 'display_height': image['height'],
                'quality': quality}


async def list_outputs(job_id):
    return await asyncio.to_thread(_list_outputs, job_id)


async def download_output(job_id, index=None, token=None):
    return await asyncio.to_thread(_download_output, job_id, index, token)


async def submit_prompt(prompt, confirm_paid=False, references=None):
    return await asyncio.to_thread(_submit_prompt, prompt, confirm_paid, references)


async def list_jobs():
    return await asyncio.to_thread(_list_jobs)


async def get_job(job_id):
    return await asyncio.to_thread(_get_job, job_id)


