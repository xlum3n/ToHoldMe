(() => {
  'use strict';

  // Solo se guardan números. La clave y el contenido nunca se serializan aquí.
  const prefijo = 'thm.acto1.';
  function leer(clave, defecto, min, max) {
    try {
      const valor = localStorage.getItem(prefijo + clave);
      if (valor !== null && Number.isFinite(+valor) && +valor >= min && +valor <= max) return +valor;
    } catch {}
    return defecto;
  }
  function guardar(clave, valor) {
    try { localStorage.setItem(prefijo + clave, String(valor)); } catch {}
  }

  const plantilla = `
    <div class="rd-bar">
      <div class="rd-name">
        <img src="assets/mariposa.svg" width="34" height="34" alt="">
        <span>To Hold Me</span>
      </div>
      <span class="rd-percent" aria-hidden="true">0 %</span>
      <button type="button" data-action="smaller" aria-label="Disminuir el tamaño de letra" title="Disminuir letra">A−</button>
      <button type="button" data-action="larger" aria-label="Aumentar el tamaño de letra" title="Aumentar letra">A+</button>
      <button type="button" data-action="theme" aria-label="Papel claro">
        <svg class="rd-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></svg>
        <svg class="rd-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 14a9.4 9.4 0 0 1-11-11A9.4 9.4 0 1 0 21 14Z"/></svg>
      </button>
      <button type="button" data-action="close" aria-label="Cerrar lectura" title="Cerrar lectura">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 4 16 16M4 20 20 4"/></svg>
      </button>
      <div class="rd-meter" role="progressbar" aria-label="Progreso de lectura" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>
    </div>
    <div class="rd-pages" role="region" aria-label="Lectura del Acto I" tabindex="0" autofocus>
      <div class="rd-art" aria-hidden="true"></div>
      <div class="rd-paper">
        <article class="rd-article" aria-labelledby="rd-title">
          <div class="rd-chapter">
            <div class="rd-act">Acto I</div>
            <h2 id="rd-title">De nuevo</h2>
            <div class="rd-byline">Lumen</div>
          </div>
          <div class="rd-story"></div>
          <div class="rd-end">
            <img src="assets/mariposa.svg" width="46" height="46" alt="">
            <div class="rd-act">Fin del Acto I</div>
            <button type="button" data-action="restart">Volver al principio</button>
            <button type="button" data-action="close">Cerrar lectura</button>
          </div>
        </article>
      </div>
    </div>`;

  window.abrirLectura = function (parrafos, onClose) {
    if (document.getElementById('reader')) return;
    const lector = document.createElement('dialog');
    lector.id = 'reader';
    lector.setAttribute('aria-label', 'To Hold Me · Acto I · De nuevo');
    lector.innerHTML = plantilla;
    const buscar = selector => lector.querySelector(selector);
    const paginas = buscar('.rd-pages');
    const bloque = buscar('.rd-story');
    const medidor = buscar('.rd-meter');
    const numero = buscar('.rd-percent');
    const parrafosHTML = bloque.children;
    let verso = false;
    for (const texto of parrafos.flat()) {
      if (typeof texto !== 'string' || !texto.trim()) continue;
      const p = document.createElement('p');
      p.textContent = texto;
      if (texto.includes('<<')) verso = true;
      if (verso) p.className = 'rd-verse';
      if (texto.includes('>>') || texto.includes('\n')) verso = false;
      bloque.append(p);
    }
    parrafos = null;
    if (!parrafosHTML.length) throw new Error('El acto está vacío.');

    let tamano = leer('tamano', 19, 16, 28);
    let claro = !!leer('claro', 0, 0, 1);
    let progreso = leer('progreso', 0, 0, 100);
    let marca = leer('marca', -1, -1, parrafosHTML.length);
    function aspecto() {
      lector.style.setProperty('--rd-size', tamano / 16 + 'rem');
      buscar('[data-action="smaller"]').disabled = tamano <= 16;
      buscar('[data-action="larger"]').disabled = tamano >= 28;
      lector.classList.toggle('rd-light', claro);
      const boton = buscar('[data-action="theme"]');
      boton.title = claro ? 'Usar modo noche' : 'Usar papel claro';
      boton.setAttribute('aria-label', boton.title);
    }

    // Un punto entre dos inicios de párrafo sobrevive al cambio de letra o pantalla.
    function altura(i) {
      if (i < 0) return 0;
      const p = parrafosHTML[i] || buscar('.rd-end');
      return p.getBoundingClientRect().top - paginas.getBoundingClientRect().top + paginas.scrollTop - 12;
    }
    let temporizador;
    function persistir() {
      clearTimeout(temporizador);
      guardar('progreso', progreso);
      guardar('marca', marca);
    }
    function medir() {
      if (!lector.open) return;
      const rango = Math.max(1, paginas.scrollHeight - paginas.clientHeight);
      const y = Math.max(0, Math.min(paginas.scrollTop, rango));
      let a = -1, b = parrafosHTML.length;
      while (b > a + 1) {
        const i = Math.floor((a + b) / 2);
        if (altura(i) <= y) a = i;
        else b = i;
      }
      const inicio = altura(a);
      marca = a + Math.min(1, (y - inicio) / Math.max(1, altura(b) - inicio));
      progreso = y >= rango - 1 ? 100 : Math.min(99, Math.round(100 * y / rango));
      numero.textContent = progreso + ' %';
      medidor.setAttribute('aria-valuenow', String(progreso));
      medidor.style.transform = 'scaleX(' + y / rango + ')';
      clearTimeout(temporizador);
      temporizador = setTimeout(persistir, 240);
    }
    function restaurar() {
      if (!lector.open) return;
      const i = Math.floor(marca);
      paginas.scrollTop = progreso === 100 ? paginas.scrollHeight
        : altura(i) + (altura(i + 1) - altura(i)) * (marca - i);
      medir();
    }
    lector.addEventListener('click', e => {
      const accion = e.target.closest('button')?.dataset.action;
      if (accion === 'close') lector.close();
      if (accion === 'restart') {
        paginas.scrollTop = 0;
        paginas.focus({preventScroll: true});
        medir();
      }
      if (accion === 'theme') {
        claro = !claro;
        aspecto();
        guardar('claro', Number(claro));
      }
      if (accion === 'smaller' || accion === 'larger') {
        tamano = Math.max(16, Math.min(28, tamano + (accion === 'smaller' ? -1 : 1)));
        aspecto();
        restaurar();
        guardar('tamano', tamano);
      }
    });
    paginas.addEventListener('scroll', medir, {passive: true});
    const observador = new ResizeObserver(restaurar);
    function salir() {
      lector.removeEventListener('close', salir);
      paginas.removeEventListener('scroll', medir);
      persistir();
      observador.disconnect();
      window.removeEventListener('pagehide', salirDePagina);
      bloque.replaceChildren();
      lector.remove();
      if (typeof onClose === 'function') onClose(progreso);
    }
    function salirDePagina() {
      if (lector.open) lector.close();
      // El evento close puede quedar en cola si el navegador congela la página.
      salir();
    }
    lector.addEventListener('close', salir, {once: true});
    window.addEventListener('pagehide', salirDePagina);
    aspecto();
    document.body.append(lector);
    lector.showModal();
    restaurar();
    observador.observe(paginas);
    observador.observe(bloque);
  };
})();
