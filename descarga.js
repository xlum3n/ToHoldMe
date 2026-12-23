(() => {
  'use strict';
  const dialog = document.querySelector('#downloads');
  const $ = selector => dialog.querySelector(selector);
  const form = $('#game-gate'), input = $('#game-pass'), show = $('#game-show');
  const submit = $('button[type="submit"]'), feedback = $('#game-feedback');
  const note = $('#download-note'), save = $('#save-demo');
  const folder = $('#folder-input');
  const sections = ['game-locked','platform-picker','assembling','game-ready'];
  const local = location.protocol === 'file:';
  const encoder = new TextEncoder();
  const bytes = value => Uint8Array.from(atob(value), c=>c.charCodeAt(0));
  let key = null, catalog = null, job = null, objectURL = '', selected = '';
  let turn = 0;

  function screen(id) {
    for (const name of sections) $('#'+name).hidden = name !== id;
    note.textContent = '';
  }
  function reveal(open) {
    input.type = open ? 'text' : 'password';
    show.setAttribute('aria-pressed',String(open));
    show.setAttribute('aria-label',open ? 'Ocultar contraseña' : 'Mostrar contraseña');
  }
  function readyForm() {
    submit.disabled = false;
    $('button[type="submit"] span').textContent = 'Acceder a la demo';
    input.readOnly = false;
  }
  function releaseFile() {
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = '';
    save.removeAttribute('href');
    save.removeAttribute('download');
    folder.value = '';
    selected = '';
  }
  function lock() {
    turn++;
    if (job) job.abort();
    job = null;
    key = null;
    catalog = null;
    releaseFile();
    form.reset();
    input.value = '';
    input.removeAttribute('aria-invalid');
    feedback.textContent = '';
    reveal(false);
    readyForm();
    screen('game-locked');
  }
  function pick() {
    releaseFile();
    screen('platform-picker');
    $('#preview-folder').hidden = !local;
    $('[data-platform]').focus({preventScroll:true});
  }
  for (const button of document.querySelectorAll('[data-download]')) {
    button.addEventListener('click',() => {
      lock();
      dialog.showModal();
      input.focus({preventScroll:true});
    });
  }
  dialog.addEventListener('close',() => { if (!dialog.open) lock(); });
  window.addEventListener('pagehide',()=>{
    if (dialog.open) dialog.close();
    lock();
  });
  show.onclick=()=>{ reveal(input.type==='password'); input.focus(); };

  // Cada bloque lleva un IV de 12 bytes y una etiqueta GCM de 16 bytes.
  function openBlock(secret, buffer, label) {
    return crypto.subtle.decrypt({
      name:'AES-GCM', iv:buffer.subarray(0,12), additionalData:encoder.encode(label)
    }, secret, buffer.subarray(12));
  }

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (submit.disabled || !dialog.open) return;
    const packet = window.catalogoDemo;
    if (!window.crypto?.subtle || !packet) {
      input.value = '';
      feedback.textContent = !packet ? 'No se pudo cargar la demo. Recarga la página.' : 'Abre el sitio mediante HTTPS para acceder al juego.';
      return;
    }
    const ticket = ++turn;
    const password = encoder.encode(input.value.trim());
    input.value = '';
    reveal(false);
    input.readOnly = true;
    submit.disabled = true;
    $('button[type="submit"] span').textContent = 'Comprobando…';
    input.removeAttribute('aria-invalid');
    feedback.textContent = '';
    try {
      const api = crypto.subtle;
      const material = await api.importKey('raw',password,'PBKDF2',false,['deriveKey']);
      password.fill(0);
      const secret = await api.deriveKey({
        name:'PBKDF2', hash:'SHA-256', iterations:packet.rounds, salt:bytes(packet.salt)
      },material,{name:'AES-GCM',length:256},false,['decrypt']);
      const data = await openBlock(secret,bytes(packet.data),'THM demo');
      if (turn !== ticket || !dialog.open) return;
      const verified = JSON.parse(new TextDecoder().decode(data));
      if (!verified.files?.android || !verified.files?.windows) throw Error();
      catalog = verified;
      key = secret;
      pick();
    } catch (err) {
      if (ticket!==turn || !dialog.open) return;
      feedback.textContent = err.name==='OperationError' ? 'Contraseña incorrecta. Usa la clave del juego.' : 'No se pudo abrir la demo. Vuelve a cargar la página.';
      input.setAttribute('aria-invalid','true');
      input.focus();
    } finally {
      password.fill(0);
      if (ticket===turn) readyForm();
    }
  });

  // Con file:// el navegador requiere que el propietario elija la carpeta.
  // En Pages se lee únicamente la plataforma seleccionada, desde el mismo sitio.
  async function readPart(info, signal, files) {
    let data;
    if (local) {
      const file = files.get(info.part);
      if (!file || file.size !== info.length+28) throw Error('folder');
      data = await file.arrayBuffer();
    } else {
      const response = await fetch('./demo/'+info.part,{
        signal, cache:'no-store', credentials:'omit', mode:'same-origin', redirect:'error'
      });
      if (!response.ok) throw Error('part');
      data = await response.arrayBuffer();
    }
    if (data.byteLength!==info.length+28) throw Error('size');
    return new Uint8Array(data);
  }

  async function assemble(id, files) {
    if (!dialog.open || !key || !catalog || job || !catalog.files[id]) return;
    const controller = new AbortController();
    job = controller;
    const current = () => dialog.open && job===controller && !controller.signal.aborted;
    const file = catalog.files[id], title = id==='windows' ? 'Windows' : 'Android';
    const pieces = [];
    let size = 0;
    screen('assembling');
    const progress = $('#amount'), working = $('#working');
    progress.value = 0;
    working.textContent = 'Preparando '+title+'…';
    $('#cancel-demo').focus({preventScroll:true});
    try {
      for (const info of file.parts) {
        const data = await readPart(info,controller.signal,files);
        if (!current()) return;
        const plain = await openBlock(key,data,'THM '+catalog.version+' '+info.part);
        if (!current()) return;
        // Los fragmentos se autentican antes de formar el archivo final.
        pieces.push(new Blob([plain]));
        size += plain.byteLength;
        new Uint8Array(plain).fill(0);
        const percent = Math.floor(size*100/file.length);
        progress.value = percent;
        working.textContent = 'Preparando '+title+' · '+percent+' %';
      }
      if (size!==file.length) throw Error('size');
      const type = id==='windows' ? 'application/zip' : 'application/vnd.android.package-archive';
      objectURL = URL.createObjectURL(new Blob(pieces,{type}));
      save.href = objectURL;
      save.download = file.name;
      $('#save-demo span').textContent = id==='windows' ? 'Guardar ZIP' : 'Guardar APK';
      $('#ready-info').textContent = id==='windows'
        ? 'Todo listo. Guarda el ZIP, extráelo y abre To Hold Me.exe.'
        : 'Todo listo. Guarda el APK en tu dispositivo Android e instálalo para jugar en horizontal.';
      screen('game-ready');
      save.focus({preventScroll:true});
    } catch (err) {
      if (!current()) return;
      pick();
      note.textContent = err.message==='folder' ? 'Elige la carpeta demo completa que acompaña a index.html.'
        : 'No se pudo verificar el archivo completo. Vuelve a intentarlo.';
    } finally {
      pieces.length = 0;
      if (job===controller) job = null;
    }
  }
  for (const button of dialog.querySelectorAll('[data-platform]')) {
    button.onclick=()=>{
      if (!key || !catalog || job || !dialog.open) return;
      selected = button.dataset.platform;
      if (local) {
        folder.value = '';
        folder.click();
      } else assemble(selected);
    };
  }
  folder.onchange=()=>{
    if (!local || !selected || !folder.files.length) return;
    const files = new Map(Array.from(folder.files,f=>[f.name,f]));
    folder.value = '';
    assemble(selected,files);
  };
  $('#cancel-demo').onclick=()=>{
    if (job) job.abort();
    job = null;
    if (key) pick();
  };
  $('#back-to-platforms').onclick=()=>{if(key)pick()};
})();