import { api } from '../api.js';
import { h, pageHeader, section, table, badge, button, busy, toast, confirmDialog, errorBox, num } from '../ui.js';
import { icon } from '../icons.js';

export function openFlowLoginModal(accountName, onDone) {
  const dlg = h('dialog', { class: 'vnc-dialog', 'aria-labelledby': 'fl-t' });
  const close = () => { dlg.close(); dlg.remove(); };
  const vncUrl = `/vnc/vnc.html?path=vnc/websockify&autoconnect=true&resize=scale`;
  
  const statusMsg = h('p', { class: 'field-err', role: 'alert' });
  const verifyBtn = button('Verifikasi & Simpan Akun', { cls: 'primary', ico: 'check' });
  const extBtn = h('a', { class: 'btn gold sm', href: vncUrl, target: '_blank', rel: 'noopener' }, icon('external', 16), 'Buka Tab Penuh');
  
  verifyBtn.addEventListener('click', () => busy(verifyBtn, async () => {
    statusMsg.textContent = '';
    try {
      const res = await api('/flow/accounts/verify', { method: 'POST', body: { name: accountName } });
      if (res.ok) {
        toast(res.message);
        close();
        if (onDone) onDone();
      } else {
        statusMsg.textContent = res.message;
      }
    } catch (e) {
      statusMsg.textContent = e.message;
    }
  }));

  dlg.append(h('div', { class: 'box' },
    h('div', { class: 'row spread' },
      h('div', null,
        h('h2', { id: 'fl-t' }, `Login Google Flow · ${accountName}`),
        h('small', { class: 'muted' }, 'Sesi browser tersimpan permanen di server untuk rotasi otomatis.')),
      button('', { cls: 'icon', ico: 'x', aria: 'Tutup', onClick: close })),
    h('div', { class: 'notice' },
      'Layar Chrome Google Flow aktif di bawah. Klik di dalam layar, login akun Google (email, password, 2FA bila diminta), lalu buka atau buat 1 project di Google Flow. ' +
      'Setelah masuk workspace Google Flow, klik tombol "Verifikasi & Simpan Akun" di bawah.'),
    h('div', { class: 'vnc-frame-wrap' },
      h('iframe', { class: 'vnc-frame', src: vncUrl, title: `Layar Google Flow ${accountName}` })),
    statusMsg,
    h('div', { class: 'row spread' },
      h('div', { class: 'row' }, verifyBtn, extBtn),
      button('Selesai / Tutup', { onClick: close }))));

  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

export function openAddAccountModal(onDone) {
  const dlg = h('dialog', { 'aria-labelledby': 'add-t' });
  const close = () => { dlg.close(); dlg.remove(); };
  const err = h('p', { class: 'field-err', role: 'alert' });
  
  const nameInput = h('input', { class: 'input', id: 'acc-name', required: true, maxlength: '32', placeholder: 'Contoh: acc3 atau andara_flow' });
  const emailInput = h('input', { class: 'input', id: 'acc-email', type: 'email', maxlength: '128', placeholder: 'user@gmail.com (opsional)' });
  const submitBtn = button('Tambah & Mulai Login', { cls: 'primary', ico: 'plus', type: 'submit' });

  const form = h('form', { class: 'stack', novalidate: true },
    h('label', { class: 'f', for: 'acc-name' }, 'Nama Akun / Alias (wajib, huruf/angka/strip)', nameInput),
    h('label', { class: 'f', for: 'acc-email' }, 'Email Google (opsional catatan)', emailInput),
    err,
    h('div', { class: 'row' }, submitBtn, button('Batal', { onClick: close })));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    err.textContent = '';
    const name = nameInput.value.trim();
    if (!name || name.length < 2) {
      err.textContent = 'Nama akun minimal 2 karakter.';
      nameInput.focus();
      return;
    }
    busy(submitBtn, async () => {
      try {
        await api('/flow/accounts/add', { method: 'POST', body: { name, email: emailInput.value.trim() } });
        toast(`Akun ${name} ditambahkan. Menyiapkan browser...`);
        close();
        // Otomatis aktifkan mode login dan buka modal VNC
        await api('/flow/accounts/switch', { method: 'POST', body: { name, allow_login: true } });
        openFlowLoginModal(name, onDone);
      } catch (ex) {
        err.textContent = ex.message;
      }
    });
  });

  dlg.append(h('div', { class: 'box' },
    h('h2', { id: 'add-t' }, 'Tambah Akun Google Flow Baru'),
    h('p', { class: 'muted' }, 'Akun baru akan otomatis dibuatkan profil Chrome terisolasi di server.'),
    form));

  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

function videoLogin(name, refresh) {
  const dlg = h('dialog', { class: 'vnc-dialog', 'aria-labelledby': 'video-login-title' });
  const close = () => { dlg.close(); dlg.remove(); };
  const msg = h('p', { class: 'field-err', role: 'alert' });
  const url = '/vnc-video/vnc.html?path=vnc-video/websockify&autoconnect=true&resize=scale';
  const verify = button('Verifikasi Login', { cls: 'primary', onClick: () => busy(verify, async () => {
    try {
      const res = await api('/flow-video/accounts/verify', { method: 'POST', body: { name } });
      if (!res.ok) { msg.textContent = res.message; return; }
      toast(res.message); close(); refresh();
    } catch (e) { msg.textContent = e.message; }
  }) });
  dlg.append(h('div', { class: 'box' },
    h('div', { class: 'row spread' }, h('h2', { id: 'video-login-title' }, `Login Flow Video · ${name}`),
      button('', { cls: 'icon', ico: 'x', aria: 'Tutup', onClick: close })),
    h('p', { class: 'notice' }, 'Login Google sendiri, lalu buka atau buat project Flow sebelum verifikasi.'),
    h('div', { class: 'vnc-frame-wrap' }, h('iframe', { class: 'vnc-frame', src: url, title: `Layar Flow video ${name}` })),
    msg, h('div', { class: 'row' }, verify,
      h('a', { class: 'btn gold sm', href: url, target: '_blank', rel: 'noopener' }, 'Buka Tab Penuh'),
      button('Tutup', { onClick: close }))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

function videoAccountsPanel() {
  const panel = h('div', null, h('p', null, 'Memuat akun video...'));
  async function load() {
    try {
      const data = await api('/flow-video/accounts');
      const name = h('input', { class: 'input', id: 'video-account-name', required: true, minlength: '2', maxlength: '32', pattern: '[A-Za-z0-9_-]{2,32}' });
      const email = h('input', { class: 'input', id: 'video-account-email', type: 'email', maxlength: '128' });
      const error = h('p', { class: 'field-err', role: 'alert' });
      const submit = button('Tambah Akun', { cls: 'primary', type: 'submit' });
      const form = h('form', { class: 'stack' },
        h('label', { class: 'f', for: 'video-account-name' }, 'Alias akun (huruf, angka, strip, underscore)', name),
        h('label', { class: 'f', for: 'video-account-email' }, 'Email Google (opsional)', email),
        error, submit);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        busy(submit, async () => {
          try {
            const account = name.value.trim();
            await api('/flow-video/accounts/add', { method: 'POST', body: { name: account, email: email.value.trim() } });
            await load();
            toast(`Akun ${account} ditambahkan. Pilih akun untuk login.`);
          } catch (e) { error.textContent = e.message; }
        });
      });
      const rows = table([
        { label: 'Akun', render: a => h('span', null, a.name, a.email ? ` · ${a.email}` : '') },
        { label: 'Status', render: a => badge(a.status === 'ok' ? 'ok' : 'warn', a.status === 'ok' ? 'Terverifikasi' : 'Perlu login') },
        { label: 'Posisi', render: a => a.name === data.active ? 'Aktif' : 'Cadangan' },
        { label: 'Aksi', render: a => button(a.name === data.active ? 'Buka Login' : 'Pilih & Login', { cls: 'sm gold', onClick: e => busy(e.currentTarget, async () => {
          try {
            if (a.name !== data.active) await api('/flow-video/accounts/switch', { method: 'POST', body: { name: a.name } });
            await load();
            videoLogin(a.name, load);
          } catch (ex) { toast(ex.message, true); }
        }) }) },
      ], data.accounts, { empty: 'Belum ada akun video. Tambahkan akun untuk login.' });
      panel.replaceChildren(rows, form);
    } catch (e) { panel.replaceChildren(errorBox(e)); }
  }
  load();
  return panel;
}

function videoPlannerPanel() {
  const panel = h('div', { class: 'stack' }, h('p', { role: 'status' }, 'Memuat knowledge proyek...'));
  async function load() {
    try {
      const data = await api('/video-ad/property-topics');
      const topic = h('select', { class: 'input', id: 'ad-topic', required: true },
        h('option', { value: '' }, 'Pilih topik'),
        h('optgroup', { label: 'Knowledge proyek' }, data.knowledge.map(x => h('option', { value: x.id }, x.label))),
        h('optgroup', { label: 'Surat Cinta, cocokkan dengan fakta' }, data.loveLetter.map(x => h('option', { value: x.id }, `${x.number}. ${x.title} (${x.citation})`))));
      const facts = h('fieldset', { class: 'stack', style: 'max-height: 280px; overflow-y: auto;' },
        h('legend', null, 'Fakta pendukung dari knowledge'),
        data.knowledge.map(x => h('label', { class: 'f' },
          h('input', { type: 'checkbox', name: 'ad-fact', value: x.id }),
          h('span', null, h('b', null, x.label), `: ${x.text} `, h('small', { class: 'muted' }, x.citation)))));
      const audience = h('input', { class: 'input', id: 'ad-audience', required: true });
      const objective = h('input', { class: 'input', id: 'ad-objective', required: true });
      const count = h('input', { class: 'input', id: 'ad-scenes', type: 'number', min: '1', max: '10', value: '10', required: true });
      const err = h('p', { class: 'field-err', role: 'alert' });
      const result = h('div', { class: 'stack', 'aria-live': 'polite' });
      const submit = button('Susun Rencana Iklan', { cls: 'primary', type: 'submit' });
      const form = h('form', { class: 'stack' },
        h('p', { class: 'notice' }, `The Park Townhouse · sumber: ${data.source === 'central' ? 'Knowledge AI terpusat' : 'Knowledge Base proyek'} · diperiksa ${data.asOf}. Surat Cinta adalah inspirasi; pilih fakta pendukung.`),
        h('label', { class: 'f', for: 'ad-topic' }, 'Topik iklan', topic),
        h('details', null, h('summary', null, 'Pilih fakta pendukung dari knowledge'), facts),
        h('label', { class: 'f', for: 'ad-audience' }, 'Audiens', audience),
        h('label', { class: 'f', for: 'ad-objective' }, 'Tujuan iklan', objective),
        h('label', { class: 'f', for: 'ad-scenes' }, 'Jumlah adegan', count), err, submit);
      form.addEventListener('submit', e => {
        e.preventDefault();
        busy(submit, async () => {
          err.textContent = '';
          result.replaceChildren(h('p', { role: 'status' }, 'Menyusun rencana iklan...'));
          try {
            const response = await api('/video-ad/property-plan', { method: 'POST', body: {
              revision: data.revision, topicId: topic.value,
              knowledgeIds: [...facts.querySelectorAll('input:checked')].map(x => x.value),
              audience: audience.value.trim(), objective: objective.value.trim(), sceneCount: Number(count.value),
            } });
            renderPlan(response, result);
          } catch (ex) { result.replaceChildren(); err.textContent = ex.message; }
        });
      });
      panel.replaceChildren(form, result, videoFlowJobs());
    } catch (e) { panel.replaceChildren(errorBox(e), button('Muat ulang', { onClick: load })); }
  }
  load();
  return panel;
}

async function videoFlowOutputLinks(jobId) {
  const outputs = await api(`/video-ad/flow/${encodeURIComponent(jobId)}/outputs`);
  const base = `/api/video-ad/flow/${encodeURIComponent(jobId)}/image`;
  return outputs.map(item => {
    const query = new URLSearchParams({ index: item.index, token: item.token });
    return h('li', null, h('a', { href: `${base}?${query}`, download: '' },
      `Preview ${item.index + 1}: ${item.alt || 'gambar Flow'} (${item.display_width}×${item.display_height})`));
  });
}

function videoFlowJobs() {
  const box = h('div', { class: 'stack' }, h('p', { role: 'status' }, 'Memuat pekerjaan Flow video...'));
  async function load() {
    try {
      const jobs = await api('/video-ad/flow');
      const rows = jobs.map(job => {
        const state = h('span', null, job.message);
        const check = button('Periksa status', { cls: 'sm', onClick: ev => busy(ev.currentTarget, async () => {
          try {
            const latest = await api(`/video-ad/flow/${encodeURIComponent(job.id)}`);
            if (latest.output.available || latest.state === 'ambiguous') {
              const links = await videoFlowOutputLinks(job.id);
              state.replaceChildren(document.createTextNode('Hasil Flow (preview, urutan sesuai tampilan Flow):'), h('ul', null, links),
                links.length === 1 ? h('a', { href: `/api/video-ad/flow/${encodeURIComponent(job.id)}/image`, download: '' }, 'Unduh otomatis (asli jika tersimpan)') : null);
            } else {
              state.textContent = latest.message;
            }
          } catch (e) { state.textContent = e.message; }
        }) });
        return h('li', null, h('div', null, new Date(job.created_at * 1000).toLocaleString('id-ID'), ` · ${job.id.slice(0, 8)}`),
          state, ' ', check);
      });
      box.replaceChildren(h('h4', null, 'Pekerjaan Flow video'), rows.length ? h('ul', null, rows) : h('p', { class: 'muted' }, 'Belum ada pekerjaan video.'), button('Muat ulang pekerjaan', { cls: 'sm', onClick: load }));
    } catch (e) { box.replaceChildren(errorBox(e), button('Muat ulang pekerjaan', { cls: 'sm', onClick: load })); }
  }
  load();
  return box;
}

function renderPlan(response, result) {
  const productionStatus = h('p', { role: 'status', 'aria-live': 'polite' }, 'Belum ada produksi untuk rencana ini.');
  const productionError = h('p', { class: 'field-err', role: 'alert' });
  const productionScenes = h('ol');
  const productionFiles = h('div', { class: 'stack' });
  let productionId = null;
  let timer = null;
  let observer = null;
  let checking = false;

  const stopPolling = () => {
    clearTimeout(timer);
    timer = null;
    if (observer) observer.disconnect();
    observer = null;
  };
  const watchPanel = () => {
    if (observer) return;
    observer = new MutationObserver(() => {
      if (!production.isConnected) stopPolling();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };
  const stateLabel = state => ({
    queued: 'Dalam antrean', running: 'Sedang diproses',
    completed: 'Selesai', failed: 'Gagal',
  })[state] || state || 'Menunggu status';
  const showProduction = job => {
    productionId = job.id;
    productionStatus.textContent = `${stateLabel(job.state)}${job.message ? `: ${job.message}` : ''}${job.tts ? ` · Narasi ${job.tts.voice} (${job.tts.model})` : ''}`;
    productionScenes.replaceChildren(...(job.scenes || []).map(scene => {
      const label = response.plan.scenes[scene.index - 1]?.hook;
      return h('li', null, `Adegan ${scene.index}${label ? `: ${label}` : ''} · ${stateLabel(scene.state)}${scene.message ? `: ${scene.message}` : ''}${scene.quality ? ` · ${scene.quality}` : ''}`);
    }));
    productionFiles.replaceChildren();
    if (job.state === 'completed') {
      const base = `/api/video-ad/production/${encodeURIComponent(job.id)}`;
      if (job.video_url) productionFiles.append(h('a', { href: `${base}/video`, download: '' }, 'Unduh video draf'));
      if (job.subtitle_url) productionFiles.append(h('a', { href: `${base}/subtitle`, download: '' }, 'Unduh subtitle SRT akhir'));
      if (job.qa_url) productionFiles.append(h('a', { href: `${base}/qa`, download: '' }, 'Unduh lembar kontak QA (referensi vs hasil)'));
    }
    startProduction.disabled = job.state === 'queued' || job.state === 'running';
    refreshProduction.disabled = false;
    if (job.state === 'queued' || job.state === 'running') {
      watchPanel();
      timer = setTimeout(refreshStatus, 3000);
    } else {
      stopPolling();
    }
  };
  async function refreshStatus() {
    if (!production.isConnected || !productionId || checking) return;
    clearTimeout(timer);
    timer = null;
    checking = true;
    refreshProduction.disabled = true;
    productionError.textContent = '';
    try {
      const job = await api(`/video-ad/production/${encodeURIComponent(productionId)}`);
      if (production.isConnected) showProduction(job);
    } catch (ex) {
      if (production.isConnected) {
        productionError.textContent = `Status gagal dimuat: ${ex.message}. Pilih Perbarui status untuk mencoba lagi; jangan mulai produksi baru sebelum status diketahui.`;
        refreshProduction.disabled = false;
      }
      stopPolling();
    } finally {
      checking = false;
    }
  }
  const refreshProduction = button('Perbarui status', { cls: 'sm', onClick: refreshStatus });
  refreshProduction.disabled = true;
  const startProduction = button('Buat video draf', { cls: 'primary', onClick: async () => {
    if (!(await confirmDialog('Mulai produksi berbayar?',
      `Produksi ${response.plan.scenes.length} adegan ini dapat menggunakan kredit Google Flow untuk setiap adegan. Pastikan akun dan project video siap. Lanjutkan?`,
      'Ya, gunakan kredit dan produksi'))) return;
    startProduction.disabled = true;
    refreshProduction.disabled = true;
    productionId = null;
    productionError.textContent = '';
    productionFiles.replaceChildren();
    productionScenes.replaceChildren();
    productionStatus.textContent = 'Mengirim rencana produksi...';
    try {
      const job = await api('/video-ad/production', { method: 'POST', body: { plan: response.plan, confirm_paid: true } });
      if (production.isConnected) showProduction(job);
    } catch (ex) {
      if (production.isConnected) {
        productionStatus.textContent = 'Produksi belum dapat dipastikan.';
        productionError.textContent = `Pengiriman gagal: ${ex.message}. Periksa pekerjaan Flow sebelum memuat ulang halaman dan mencoba lagi agar tidak membuat produksi ganda.`;
        startProduction.disabled = true;
        if (productionId) refreshProduction.disabled = false;
      }
    }
  } });
  const motionLabel = { push_in: 'dorong pelan', zoom_out: 'tarik pelan', pan_left: 'geser kiri pelan', pan_right: 'geser kanan pelan', drift_up: 'naik pelan' };
  const roleLabel = { EDU: 'Edukasi', REVEAL: 'Cahaya solusi', PROOF: 'Bukti', CTA: 'Ajakan lembut' };
  const production = h('section', { class: 'stack', 'aria-label': 'Produksi video draf' },
    h('h4', null, 'Produksi video draf'),
    h('p', { class: 'notice' }, 'Alur: edukasi dulu (tanpa nama produk) → cahaya solusi → bukti → ajakan lembut. Satu alur jalan kaki dengan karakter yang sama, satu model narasi untuk seluruh video, referensi arsitektur rv2 + frame adegan sebelumnya dilampirkan ke Flow video; file asli dipakai bila tersedia, selain itu hasil preview tetap diberi label. Narasi hanya suara Aoede, tanpa musik, dengan gerak foto pelan seperti film drama. Lembar kontak QA referensi vs hasil disertakan setelah selesai.'),
    startProduction, productionStatus, productionError, productionScenes, refreshProduction, productionFiles);
  const flowButton = (prompt, label = 'Kirim ke Flow') => {
    const status = h('span', { role: 'status' });
    const send = button(label, { cls: 'sm', onClick: async e => {
      const target = e.currentTarget;
      if (!(await confirmDialog('Buat di Google Flow?', 'Pembuatan ini dapat memakai kredit Google Flow. Pastikan project video terbuka dan editor kosong.', 'Ya, buat di Flow'))) return;
      await busy(target, async () => {
        try {
          const verticalPrompt = `Seluruh gambar untuk video Reels wajib berorientasi vertikal rasio 9:16, bukan lanskap.\n\n${prompt}`;
          const job = await api('/video-ad/flow', { method: 'POST', body: { prompt: verticalPrompt, confirm_paid: true } });
          status.replaceChildren(document.createTextNode(job.message + ' '), button('Periksa status', { cls: 'sm', onClick: async ev => {
            await busy(ev.currentTarget, async () => {
              try {
                const latest = await api(`/video-ad/flow/${encodeURIComponent(job.id)}`);
                if (latest.output.available || latest.state === 'ambiguous') {
                  const links = await videoFlowOutputLinks(job.id);
                  status.replaceChildren(document.createTextNode('Hasil Flow (preview, urutan sesuai tampilan Flow):'), h('ul', null, links));
                } else {
                  toast(latest.message);
                }
              }
              catch (ex) { toast(ex.message, true); }
            });
          } }));
        } catch (ex) { status.textContent = ex.message; }
      });
    } });
    return h('div', { class: 'stack' }, send, status);
  };
  const voice = h('p', { class: 'muted' }, 'Suara utama: Aoede · wanita anggun dan hangat.');
  const references = h('ul', null, response.references.map(x => h('li', null, `${x.label}: ${x.citation}`)));
  const characters = response.plan.characterReferences.map(character =>
    h('details', null, h('summary', null, `Karakter: ${character.name}`),
      h('p', null, character.imagePrompt), flowButton(character.imagePrompt)));
  const scenes = response.plan.scenes.map((scene, index) => {
    const narration = h('textarea', { class: 'input', id: `ad-narration-${index}`, rows: '3', maxlength: '5000' });
    narration.value = scene.narration;
    narration.addEventListener('input', () => { scene.narration = narration.value; scene.subtitle = narration.value; });
    const audioResult = h('div', { 'aria-live': 'polite' });
    const audioButton = button('Buat Suara & Subtitle', { cls: 'sm', onClick: e => busy(e.currentTarget, async () => {
      audioResult.textContent = 'Membuat narasi...';
      try {
        const audio = await api('/video-ad/narration', { method: 'POST', body: { text: scene.narration } });
        const base = `/api/video-ad/narration/${encodeURIComponent(audio.id)}`;
        audioResult.replaceChildren(
          h('p', null, `Durasi ${audio.duration_seconds.toFixed(1)} detik`),
          h('audio', { controls: true, preload: 'none', src: `${base}/audio` }),
          h('a', { href: `${base}/audio`, download: '' }, 'Unduh WAV'),
          ' · ', h('a', { href: `${base}/subtitle`, download: '' }, 'Unduh subtitle SRT'));
      } catch (ex) { audioResult.textContent = ex.message; }
    }) });
    return h('details', null, h('summary', null, `Adegan ${index + 1}${scene.sceneRole ? ` [${roleLabel[scene.sceneRole] || scene.sceneRole}]` : ''}: ${scene.hook}`),
      h('label', { class: 'f', for: `ad-narration-${index}` }, 'Narasi dan subtitle (sama)', narration),
      scene.educationPoint ? h('p', null, h('b', null, 'Poin edukasi: '), scene.educationPoint) : null,
      h('p', null, h('b', null, 'Referensi arsitektur: '), scene.referenceFile || '-',
        ` · ${scene.shotType || '-'} · ${scene.light || '-'} · ${motionLabel[scene.motion] || scene.motion || '-'} · ${scene.durationSec || '-'} dtk`),
      scene.referenceArchitecture ? h('p', { class: 'muted' }, h('b', null, 'Fidelity arsitektur: '), scene.referenceArchitecture) : null,
      h('p', null, h('b', null, 'Prompt gambar: '), scene.imagePrompt),
      h('p', null, h('b', null, 'Prompt video: '), scene.videoPrompt),
      h('div', { class: 'row' }, flowButton(scene.imagePrompt), audioButton), audioResult);
  });
  const imagePrompts = [
    ...response.plan.characterReferences.map(x => `Karakter ${x.name}: ${x.imagePrompt}`),
    ...response.plan.scenes.map((x, i) => `Adegan ${i + 1}: ${x.imagePrompt}`),
  ];
  const batchPrompt = `Buat ${imagePrompts.length} gambar referensi terpisah berikut, masing-masing satu gambar, bukan kolase. Ikuti setiap deskripsi secara berurutan:\n\n${imagePrompts.join('\n\n')}`;
  result.replaceChildren(h('h3', null, response.plan.title),
    h('p', null, `Topik: ${response.topic.title || response.topic.label}`),
    production,
    flowButton(batchPrompt, 'Ajukan semua gambar ke Flow'),
    h('p', { class: 'muted' }, 'Flow menentukan proses dan jumlah hasil. Periksa hasilnya di layar video.'),
    h('details', null, h('summary', null, 'Sumber fakta'), references),
    voice,
    ...characters, ...scenes,
    h('p', { class: 'notice' }, 'Hasil Flow diperiksa dan diunduh melalui layar VNC video. Pembuatan dapat menggunakan kredit.'));
}

export async function render(root) {
  const flowBox = h('div', null, h('div', { class: 'skeleton' }));
  const err = h('p', { class: 'field-err', role: 'alert' });
  const cur = h('input', { class: 'input', id: 'p-cur', type: 'password', autocomplete: 'current-password', required: true });
  const nw = h('input', { class: 'input', id: 'p-new', type: 'password', autocomplete: 'new-password', required: true, minlength: '10' });
  const nw2 = h('input', { class: 'input', id: 'p-new2', type: 'password', autocomplete: 'new-password', required: true });
  const save = button('Ubah password', { cls: 'primary', ico: 'check', type: 'submit' });
  
  const form = h('form', { class: 'stack', novalidate: true },
    h('label', { class: 'f', for: 'p-cur' }, 'Password saat ini', cur),
    h('label', { class: 'f', for: 'p-new' }, 'Password baru (min. 10 karakter)', nw),
    h('label', { class: 'f', for: 'p-new2' }, 'Ulangi password baru', nw2),
    err,
    h('div', { class: 'row' }, save));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    err.textContent = '';
    if (nw.value.length < 10) { err.textContent = 'Password baru minimal 10 karakter.'; nw.focus(); return; }
    if (nw.value !== nw2.value) { err.textContent = 'Konfirmasi password tidak sama.'; nw2.focus(); return; }
    busy(save, async () => {
      try {
        await api('/auth/password', { method: 'POST', body: { current: cur.value, new: nw.value } });
        form.reset();
        toast('Password diperbarui.');
      } catch (ex) {
        err.textContent = ex.message;
      }
    });
  });

  async function loadFlow() {
    try {
      const { accounts, health } = await api('/flow/status');
      const addBtn = button('+ Tambah Akun Baru', { cls: 'primary sm', ico: 'plus', onClick: () => openAddAccountModal(loadFlow) });
      
      const accTable = table([
        { label: 'Akun', render: (a) => h('div', null, h('b', null, a.name), a.email ? h('small', { class: 'muted' }, ` · ${a.email}`) : null) },
        { label: 'Status', render: (a) => {
          if (a.status === 'ok') return badge('ok', 'OK (Siap)');
          if (a.status === 'expired') return badge('err', 'Expired');
          if (a.status === 'exhausted') return badge('err', 'Kredit Habis');
          return badge('warn', 'Perlu Login');
        }},
        { label: 'Generate', num: true, render: (a) => `${num(a.gen_used)}×` },
        { label: 'Posisi', render: (a) => (a.name === accounts.active ? badge('ok', 'Sedang Dipakai') : h('span', { class: 'muted' }, 'Cadangan')) },
        { label: 'Aksi', render: (a) => h('div', { class: 'row' },
          // Tombol login via panel
          button(a.status === 'expired' ? 'Login Ulang' : 'Login via Panel', { cls: 'sm gold', ico: 'monitor', onClick: async (ev) => {
            await busy(ev.currentTarget, async () => {
              try {
                if (a.name !== accounts.active) {
                  toast(`Mengalihkan browser ke akun ${a.name}...`);
                  await api('/flow/accounts/switch', { method: 'POST', body: { name: a.name, allow_login: true } });
                }
                openFlowLoginModal(a.name, loadFlow);
              } catch (e) {
                toast(e.message, true);
              }
            });
          }}),
          // Jadikan aktif
          a.name !== accounts.active ? button('Aktifkan', { cls: 'sm', onClick: async (ev) => {
            await busy(ev.currentTarget, async () => {
              try {
                const res = await api('/flow/accounts/switch', { method: 'POST', body: { name: a.name, allow_login: true } });
                if (res && res.needs_login) {
                  toast(`Sesi akun ${a.name} belum login / expired. Membuka layar VNC...`, true);
                  await loadFlow();
                  openFlowLoginModal(a.name, loadFlow);
                } else {
                  toast(`Akun ${a.name} diaktifkan.`);
                  await loadFlow();
                }
              } catch (e) {
                toast(e.message, true);
              }
            });
          }}) : null,
          // Reset status / kuota (hanya jika exhausted atau gen_used > 0)
          (a.status === 'exhausted' || a.gen_used > 0) ? button('Reset Kuota', { cls: 'sm', onClick: (ev) => act(ev.currentTarget, '/flow/accounts/reset', a.name, `Kuota akun ${a.name} di-reset.`) }) : null,
          // Hapus akun (jika lebih dari 1 akun)
          accounts.accounts.length > 1 ? button('', { cls: 'sm icon danger', ico: 'x', aria: `Hapus akun ${a.name}`, onClick: async (ev) => {
            if (!(await confirmDialog(`Hapus akun ${a.name}?`, 'Akun akan dihapus dari daftar rotasi otomatis Flow.', 'Hapus Akun'))) return;
            await busy(ev.currentTarget, async () => {
              try {
                await api(`/flow/accounts/${encodeURIComponent(a.name)}`, { method: 'DELETE' });
                toast(`Akun ${a.name} berhasil dihapus.`);
                await loadFlow();
              } catch (e) {
                toast(e.message, true);
              }
            });
          }}) : null) },
      ], accounts.accounts);

      const rotationNotice = h('div', { class: 'notice' },
        'Semua akun yang berstatus "OK (Siap)" akan otomatis masuk ke daftar rotasi generator foto & video. ' +
        'Jika kredit akun aktif habis saat proses generate, sistem otomatis memindahkan tugas ke akun OK berikutnya tanpa gagal.');

      flowBox.replaceChildren(
        h('div', { class: 'row spread', style: 'margin-bottom: 12px;' },
          h('span', { class: 'muted' }, `${accounts.accounts.length} akun terdaftar`),
          addBtn),
        accTable,
        rotationNotice,
        health.reachable ? null : h('p', { class: 'field-err' }, 'Flow API tidak merespons; beberapa kontrol mungkin terhambat.'));
    } catch (e) {
      flowBox.replaceChildren(errorBox(e));
    }
  }

  function act(btn, path, name, okMsg) {
    return busy(btn, async () => {
      try {
        await api(path, { method: 'POST', body: { name } });
        toast(okMsg);
        await loadFlow();
      } catch (e) {
        toast(e.message, true);
      }
    });
  }

  root.append(pageHeader('Pengaturan', 'Keamanan panel admin dan pengelolaan multi-akun Google Flow untuk rotasi otomatis.'),
    h('div', { class: 'grid g-2' },
      section('Ubah Password Admin', 'Sesi login berlaku 12 jam menggunakan cookie HttpOnly terenkripsi', form),
      section('Multi-Akun Google Flow', 'Login akun Google via panel. Profil disimpan permanen dan dirotasi otomatis saat kredit habis.', flowBox),
      section('Akun Google Flow Video', 'Profil dan browser video terpisah dari Flow yang lama.', videoAccountsPanel()),
      section('Rencana Iklan Video', 'Susun prompt karakter, adegan, subtitle, dan narasi.', videoPlannerPanel())));
  
  loadFlow();
}
