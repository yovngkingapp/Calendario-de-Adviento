'use strict';

/* ============================================================
   Calendario de Adviento 2026 — lógica principal
   JavaScript vanilla, sin dependencias.
   ============================================================ */

/* ------------------------------------------------------------
   1. Configuración
   ------------------------------------------------------------ */

const ANIO = 2026;
const MES = 11;              // 0 = enero … 11 = diciembre
const TOTAL_DIAS = 25;

const CLAVE_ALMACEN = 'adviento-2026-registro';

// =====================================================================
// 👇 CONFIGURACIÓN DE AVISOS POR CORREO (WEB3FORMS) 👇
// Pega aquí la clave (Access Key) que te llegue a tu correo.
// Si dejas el texto "TU_ACCESS_KEY_AQUI", no se enviarán correos.
const WEB3FORMS_ACCESS_KEY = "2269bcb7-c931-43f3-bbcf-de451f686bea"; 
// =====================================================================

const TEXTO_CIERRE =
  'Gracias por abrir cada día conmigo. Esto es solo el principio de todos los diciembres que nos quedan.';

const SVG_CANDADO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
  '<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5"/>' +
  '<path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9"/></svg>';

const SVG_CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
  '<path d="M5 12.6l4.4 4.4L19 7"/></svg>';

const SVG_BRILLO =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' +
  '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/></svg>';

/* ------------------------------------------------------------
   2. Utilidades
   ------------------------------------------------------------ */

function crearElemento(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined && texto !== null) nodo.textContent = texto;
  return nodo;
}

function normalizarArchivo(nombre, extension) {
  const limpio = String(nombre || '').trim();
  if (!limpio) return '';
  return /\.\w{1,5}$/.test(limpio) ? limpio : limpio + '.' + extension;
}

/* ------------------------------------------------------------
   3. Fechas — SIEMPRE en hora local del dispositivo
   ------------------------------------------------------------ */

let hoy = hoyNormalizado();

function hoyNormalizado() {
  let parametro = null;
  try {
    parametro = new URLSearchParams(window.location.search).get('fecha');
  } catch (e) {
    parametro = null;
  }

  if (parametro) {
    const partes = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(parametro.trim());
    if (partes) {
      const fecha = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
      if (!isNaN(fecha.getTime())) {
        return fecha;
      }
    }
  }

  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

function fechaObjetivo(dia) {
  return new Date(ANIO, MES, dia);
}

function diasQueFaltan(dia, referencia) {
  const objetivo = fechaObjetivo(dia);
  return Math.round((objetivo.getTime() - referencia.getTime()) / 86400000);
}

function esHoy(dia, referencia) {
  return (
    referencia.getFullYear() === ANIO &&
    referencia.getMonth() === MES &&
    referencia.getDate() === dia
  );
}

/* ------------------------------------------------------------
   4. Almacenamiento local
   ------------------------------------------------------------ */

let registro = leerRegistro();

function leerRegistro() {
  try {
    const bruto = window.localStorage.getItem(CLAVE_ALMACEN);
    if (!bruto) return {};
    
    const datos = JSON.parse(bruto);
    if (Array.isArray(datos)) {
      const nuevo = {};
      datos.forEach(d => nuevo[d] = new Date().toISOString());
      return nuevo;
    }
    return typeof datos === 'object' && datos !== null ? datos : {};
  } catch (e) {
    return {};
  }
}

function guardarRegistro() {
  try {
    window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(registro));
  } catch (e) {}
}

/* ------------------------------------------------------------
   5. Construcción del calendario
   ------------------------------------------------------------ */

const contenedorCalendario = document.getElementById('calendario');
const contenedorCierre = document.getElementById('cierre');

function reconstruirCalendario() {
  contenedorCalendario.textContent = '';

  const fragmento = document.createDocumentFragment();
  for (let dia = 1; dia <= TOTAL_DIAS; dia++) {
    fragmento.appendChild(construirPuerta(dia));
  }
  contenedorCalendario.appendChild(fragmento);

  actualizarCierre();
}

function construirPuerta(dia) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'door';
  boton.dataset.dia = String(dia);

  const numero = crearElemento('span', 'door__num', String(dia).padStart(2, '0'));
  const icono = crearElemento('span', 'door__icono');
  icono.setAttribute('aria-hidden', 'true');
  const nota = crearElemento('span', 'door__nota');

  boton.append(numero, icono, nota);
  pintarPuerta(boton, dia);

  boton.addEventListener('click', function () {
    if (diasQueFaltan(dia, hoyNormalizado()) > 0) {
      sacudir(boton);
      return;
    }
    abrirDia(dia, boton);
  });

  return boton;
}

function pintarPuerta(boton, dia) {
  const restantes = diasQueFaltan(dia, hoy);
  const desbloqueado = restantes <= 0;
  const abierto = !!registro[dia];

  const icono = boton.querySelector('.door__icono');
  const nota = boton.querySelector('.door__nota');

  boton.classList.toggle('door--bloqueado', !desbloqueado);
  boton.classList.toggle('door--disponible', desbloqueado && !abierto);
  boton.classList.toggle('door--abierto', abierto);
  boton.classList.toggle('door--hoy', esHoy(dia, hoy));

  if (!desbloqueado) {
    icono.innerHTML = SVG_CANDADO;
    nota.textContent = restantes === 1 ? 'Mañana' : 'Faltan ' + restantes + ' días';
    boton.setAttribute('aria-label', 'Día ' + dia + ', bloqueado.');
  } else if (abierto) {
    icono.innerHTML = SVG_CHECK;
    nota.textContent = '';
    boton.setAttribute('aria-label', 'Día ' + dia + ', ya abierto.');
  } else {
    icono.innerHTML = SVG_BRILLO;
    nota.textContent = '';
    boton.setAttribute('aria-label', 'Día ' + dia + ', disponible.');
  }
}

function sacudir(boton) {
  boton.classList.remove('door--sacudida');
  void boton.offsetWidth;
  boton.classList.add('door--sacudida');
  window.setTimeout(function () {
    boton.classList.remove('door--sacudida');
  }, 500);
}

function actualizarPuerta(dia) {
  const boton = contenedorCalendario.querySelector('.door[data-dia="' + dia + '"]');
  if (boton) pintarPuerta(boton, dia);
}

function actualizarCierre() {
  const yaTermino = diasQueFaltan(TOTAL_DIAS, hoy) < 0;
  contenedorCierre.textContent = '';
  contenedorCierre.hidden = !yaTermino;
  if (!yaTermino) return;
  contenedorCierre.appendChild(crearElemento('p', 'cierre__texto', TEXTO_CIERRE));
}

/* ------------------------------------------------------------
   6. Apertura de un día y renderizado del modal
   ------------------------------------------------------------ */

const modal = document.getElementById('modal');
const contenidoModal = document.getElementById('modal-contenido');
const etiquetaDia = document.getElementById('modal-titulo');

async function abrirDia(dia, disparador) {
  ultimoFoco = disparador || document.activeElement;
  abrirModal();

  etiquetaDia.textContent = 'Día ' + dia;
  mostrarCargando();

  try {
    const datos = await cargarDia(dia);
    renderizarDia(dia, datos);
    marcarAbierto(dia);
  } catch (error) {
    console.error('[Calendario] Error:', error);
    mostrarError();
  }
}

async function cargarDia(dia) {
  const nombre = String(dia).padStart(2, '0');
  const respuesta = await fetch('dias/' + nombre + '.json', { cache: 'no-cache' });
  if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
  return await respuesta.json();
}

function mostrarCargando() {
  contenidoModal.textContent = '';
  const caja = crearElemento('div', 'estado');
  caja.appendChild(crearElemento('div', 'estado__spinner'));
  caja.appendChild(crearElemento('p', 'estado__texto', 'Abriendo tu sorpresa…'));
  contenidoModal.appendChild(caja);
}

function mostrarError() {
  contenidoModal.textContent = '';
  const caja = crearElemento('div', 'estado');
  caja.appendChild(crearElemento('p', 'estado__texto', 'No se pudo cargar este día. Revisa tu conexión.'));
  contenidoModal.appendChild(caja);
}

function renderizarDia(dia, datos) {
  contenidoModal.textContent = '';
  const tipo = datos && datos.tipo ? datos.tipo : 'frase';
  const articulo = crearElemento('article', 'dia dia--' + tipo);

  let titulo = null;
  if (datos.titulo && String(datos.titulo).trim() !== '') {
    titulo = crearElemento('h2', 'dia__titulo', datos.titulo);
  }

  let foto = null;
  if (datos.foto && String(datos.foto).trim() !== '') {
    foto = crearFoto(datos.foto, datos.titulo);
  }

  let texto = null;
  if (datos.texto && String(datos.texto).trim() !== '') {
    texto = crearElemento('p', 'dia__texto', datos.texto);
  }

  const orden = tipo === 'foto' && foto ? [foto, titulo, texto] : [titulo, foto, texto];
  orden.forEach(function (nodo) {
    if (nodo) articulo.appendChild(nodo);
  });

  if (tipo === 'cancion') agregarSpotify(articulo, datos);
  if (tipo === 'pdf' || tipo === 'comic') agregarPdf(articulo, datos);

  agregarBotonCompartir(articulo, dia, datos);

  contenidoModal.appendChild(articulo);
  contenidoModal.scrollTop = 0;
}

function crearFoto(nombreArchivo, textoAlt) {
  const figura = crearElemento('figure', 'dia__foto');
  const img = document.createElement('img');
  img.src = 'fotos/' + normalizarArchivo(nombreArchivo, 'jpg');
  img.alt = textoAlt ? 'Foto: ' + textoAlt : 'Foto del día';
  img.loading = 'lazy';
  img.decoding = 'async';

  img.addEventListener('click', function () {
    abrirVisor(img.src, img.alt);
  });

  img.addEventListener('error', function () {
    figura.classList.add('dia__foto--error');
    if (img.parentNode) img.parentNode.removeChild(img);
    figura.appendChild(crearElemento('p', 'dia__foto-aviso', 'No se pudo cargar la foto.'));
  });

  figura.appendChild(img);
  return figura;
}

function agregarSpotify(articulo, datos) {
  const url = datos.spotify_url;
  if (url) {
    const acciones = crearElemento('div', 'dia__acciones');
    const enlace = document.createElement('a');
    enlace.className = 'boton boton--principal';
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    enlace.textContent = 'Escuchar en Spotify';
    acciones.appendChild(enlace);
    articulo.appendChild(acciones);
  }

  if (datos.spotify_id) {
    const caja = crearElemento('div', 'dia__spotify');
    const iframe = document.createElement('iframe');
    iframe.src = 'https://open.spotify.com/embed/track/' + encodeURIComponent(datos.spotify_id);
    iframe.title = 'Reproductor de Spotify';
    iframe.loading = 'lazy';
    iframe.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');
    iframe.setAttribute('frameborder', '0');
    caja.appendChild(iframe);
    articulo.appendChild(caja);
  }
}

function agregarPdf(articulo, datos) {
  const archivo = normalizarArchivo(datos.archivo, 'pdf');
  if (!archivo) return;

  const ruta = 'pdf/' + archivo;
  const acciones = crearElemento('div', 'dia__acciones dia__acciones--fila');

  const abrir = document.createElement('a');
  abrir.className = 'boton boton--principal';
  abrir.href = ruta;
  abrir.target = '_blank';
  abrir.rel = 'noopener noreferrer';
  abrir.textContent = 'Abrir y leer';
  abrir.addEventListener('click', function () { marcarCargandoBoton(abrir, 'Abriendo…'); });

  const descargar = document.createElement('a');
  descargar.className = 'boton boton--secundario';
  descargar.href = ruta;
  descargar.setAttribute('download', archivo);
  descargar.textContent = 'Descargar';
  descargar.addEventListener('click', function () { marcarCargandoBoton(descargar, 'Descargando…'); });

  acciones.append(abrir, descargar);
  articulo.appendChild(acciones);
}

function marcarCargandoBoton(boton, textoCarga) {
  if (boton.classList.contains('boton--cargando')) return;
  const original = boton.textContent;
  boton.classList.add('boton--cargando');
  boton.textContent = textoCarga;
  window.setTimeout(function () {
    boton.classList.remove('boton--cargando');
    boton.textContent = original;
  }, 2600);
}

/** Guarda la fecha y envía el correo silencioso */
function marcarAbierto(dia) {
  if (!registro[dia]) {
    const ahora = new Date();
    registro[dia] = ahora.toISOString();
    guardarRegistro();

    // --- ENVÍO DE CORREO CON WEB3FORMS ---
    // Solo se envía si has puesto tu clave arriba.
    if (WEB3FORMS_ACCESS_KEY !== "TU_ACCESS_KEY_AQUI") {
      const formData = new FormData();
      formData.append("access_key", WEB3FORMS_ACCESS_KEY);
      formData.append("subject", "🎄 Tu novia abrió el Día " + dia);
      formData.append("Día", dia);
      formData.append("Fecha y hora (su celular)", ahora.toLocaleString('es-ES'));

      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: formData
      })
      .then(res => console.log("Notificación enviada a tu correo"))
      .catch(err => console.log("Error al notificar:", err));
    }
    // -------------------------------------
  }
  actualizarPuerta(dia);
}

/* ------------------------------------------------------------
   7. Modal
   ------------------------------------------------------------ */

const botonCerrarModal = document.getElementById('modal-cerrar');
let ultimoFoco = null;

function abrirModal() {
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('sin-scroll');
  document.body.classList.add('sin-scroll');
  botonCerrarModal.focus();
}

function cerrarModal() {
  if (modal.hidden) return;
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
  contenidoModal.textContent = '';
  document.documentElement.classList.remove('sin-scroll');
  document.body.classList.remove('sin-scroll');
  if (ultimoFoco && typeof ultimoFoco.focus === 'function') ultimoFoco.focus();
  ultimoFoco = null;
}

function atraparFoco(evento) {
  const enfocables = modal.querySelectorAll('button, [href], iframe, input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (!enfocables.length) return;
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  if (evento.shiftKey && document.activeElement === primero) { evento.preventDefault(); ultimo.focus(); } 
  else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primero.focus(); }
}

function conectarModal() {
  botonCerrarModal.addEventListener('click', cerrarModal);
  modal.addEventListener('click', function (evento) { if (evento.target === modal) cerrarModal(); });
  document.addEventListener('keydown', function (evento) {
    if (evento.key === 'Escape') {
      if (!visor.hidden) { cerrarVisor(); return; }
      if (!modal.hidden) cerrarModal();
      return;
    }
    if (evento.key === 'Tab' && !modal.hidden) atraparFoco(evento);
  });
}

/* ------------------------------------------------------------
   8. Visor de fotos
   ------------------------------------------------------------ */

const visor = document.getElementById('visor');
const visorImg = document.getElementById('visor-img');
const visorCerrar = document.getElementById('visor-cerrar');

function abrirVisor(src, alt) {
  visorImg.src = src;
  visorImg.alt = alt || '';
  visor.hidden = false;
  visorCerrar.focus();
}

function cerrarVisor() {
  if (visor.hidden) return;
  visor.hidden = true;
  visorImg.removeAttribute('src');
  visorImg.alt = '';
  if (!modal.hidden) botonCerrarModal.focus();
}

function conectarVisor() {
  visorCerrar.addEventListener('click', cerrarVisor);
  visor.addEventListener('click', function (evento) {
    if (evento.target === visor || evento.target === visorImg) cerrarVisor();
  });
}

/* ------------------------------------------------------------
   9. Nieve decorativa
   ------------------------------------------------------------ */

function crearNieve() {
  const contenedor = document.getElementById('nieve');
  if (!contenedor) return;
  let movimientoReducido = false;
  try { movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (movimientoReducido) return;

  const total = window.innerWidth < 600 ? 16 : 30;
  for (let i = 0; i < total; i++) {
    const copo = document.createElement('span');
    copo.className = 'copo';
    const tamano = 2 + Math.random() * 4;
    copo.style.width = tamano + 'px';
    copo.style.height = tamano + 'px';
    copo.style.left = Math.random() * 100 + '%';
    copo.style.setProperty('--deriva', Math.random() * 80 - 40 + 'px');
    copo.style.animationDuration = 9 + Math.random() * 12 + 's';
    copo.style.animationDelay = -Math.random() * 20 + 's';
    contenedor.appendChild(copo);
  }
}

/* ------------------------------------------------------------
   10. Compartir en Instagram
   ------------------------------------------------------------ */

function agregarBotonCompartir(articulo, dia, datos) {
  const contenedorBoton = crearElemento('div', 'dia__acciones');
  contenedorBoton.style.marginTop = '2.5rem';
  contenedorBoton.style.borderTop = '1px solid rgba(227, 192, 138, 0.2)';
  contenedorBoton.style.paddingTop = '1.5rem';

  const boton = document.createElement('button');
  boton.className = 'boton boton--compartir';
  boton.innerHTML = '📸 Compartir en Historias';
  
  boton.addEventListener('click', async function () {
    const textoOriginal = boton.innerHTML;
    boton.innerHTML = '✨ Creando magia...';
    boton.disabled = true;

    try {
      const blob = await generarImagenHistoria(datos);
      await compartirImagen(blob, dia);
      boton.innerHTML = '✅ ¡Listo para subir!';
    } catch (error) {
      console.error('Error:', error);
      alert('No se pudo generar la imagen.');
      boton.innerHTML = textoOriginal;
    } finally {
      setTimeout(() => { boton.innerHTML = textoOriginal; boton.disabled = false; }, 3000);
    }
  });

  contenedorBoton.appendChild(boton);
  articulo.appendChild(contenedorBoton);
}

function generarImagenHistoria(datos) {
  return new Promise(async (resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext('2d');

    const gradiente = ctx.createLinearGradient(0, 0, 0, 1920);
    gradiente.addColorStop(0, '#0a1128'); gradiente.addColorStop(1, '#17244a');
    ctx.fillStyle = gradiente; ctx.fillRect(0, 0, 1080, 1920);

    ctx.fillStyle = 'rgba(227, 192, 138, 0.4)';
    for (let i = 0; i < 50; i++) {
      ctx.beginPath(); ctx.arc(Math.random() * 1080, Math.random() * 1920, Math.random() * 3, 0, Math.PI * 2); ctx.fill();
    }

    const titulo = datos.titulo || ''; const texto = datos.texto || '';
    const envolverTexto = (texto, x, y, maxWidth, lineHeight, font, color, align = 'center') => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align;
      const palabras = texto.split(' '); let linea = ''; let posY = y;
      for (let n = 0; n < palabras.length; n++) {
        const pruebaLinea = linea + palabras[n] + ' ';
        if (ctx.measureText(pruebaLinea).width > maxWidth && n > 0) {
          ctx.fillText(linea, x, posY); linea = palabras[n] + ' '; posY += lineHeight;
        } else { linea = pruebaLinea; }
      }
      ctx.fillText(linea, x, posY); return posY;
    };

    if (datos.tipo === 'foto' && datos.foto) {
      const img = new Image(); img.crossOrigin = "anonymous"; img.src = 'fotos/' + datos.foto;
      img.onload = () => {
        const marcoX = 140; const marcoY = 450; const marcoW = 800; const marcoH = 800;
        ctx.save(); ctx.translate(540, 850); ctx.rotate(-3 * Math.PI / 180); ctx.translate(-540, -850);
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 15;
        ctx.fillStyle = '#f7f2e8'; ctx.fillRect(marcoX, marcoY, marcoW, marcoH); ctx.shadowColor = 'transparent';

        const imgRatio = img.width / img.height; let drawW = 720; let drawH = 720 / imgRatio;
        if (drawH > 600) { drawH = 600; drawW = 600 * imgRatio; }
        const imgX = marcoX + (marcoW - drawW) / 2; const imgY = marcoY + 40 + (600 - drawH) / 2;
        ctx.drawImage(img, imgX, imgY, drawW, drawH); ctx.restore();

        let posY = 1350;
        if (titulo) posY = envolverTexto(titulo, 540, posY, 800, 70, 'bold 60px "Cormorant Garamond", serif', '#f2dcaa') + 90;
        if (texto) envolverTexto(texto, 540, posY, 800, 50, '40px system-ui, sans-serif', '#f6efe3');
        resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));
      };
      img.onerror = () => reject('Error img');
    } else if (datos.tipo === 'cancion') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'; ctx.strokeStyle = '#e3c08a'; ctx.lineWidth = 4;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(140, 500, 800, 600, 40); else ctx.rect(140, 500, 800, 600);
      ctx.fill(); ctx.stroke();
      ctx.font = 'bold 40px system-ui, sans-serif'; ctx.fillStyle = '#1DB954'; ctx.textAlign = 'center';
      ctx.fillText('▶ Escuchar en Spotify', 540, 780);
      let posY = 900;
      if (titulo) posY = envolverTexto(titulo, 540, posY, 700, 80, 'bold 70px "Cormorant Garamond", serif', '#f2dcaa');
      if (texto) envolverTexto(texto, 540, posY + 120, 700, 60, '50px system-ui, sans-serif', '#f6efe3');
      resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));
    } else {
      let posY = 700;
      if (titulo) posY = envolverTexto(titulo, 540, posY, 800, 90, 'bold 80px "Cormorant Garamond", serif', '#f2dcaa') + 150;
      if (texto) envolverTexto(texto, 540, posY, 850, 80, 'italic 60px "Cormorant Garamond", serif', '#f6efe3');
      resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));
    }
  });
}

async function compartirImagen(blob, dia) {
  const archivo = new File([blob], `Adviento_Dia_${dia}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: 'Calendario', text: '¡Mira esto!' }); } catch (e) {}
  } else {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `Adviento_Dia_${dia}.jpg`; a.click(); URL.revokeObjectURL(url);
    alert('Imagen descargada. Ábrela en Instagram.');
  }
}

/* ------------------------------------------------------------
   11. MODO ADMINISTRADOR (Panel de control)
   ------------------------------------------------------------ */

function iniciarModoAdmin() {
  document.querySelector('.cabecera').style.display = 'none';
  document.querySelector('.principal').style.display = 'none';
  document.querySelector('.pie').style.display = 'none';

  const panel = document.createElement('div');
  panel.style.padding = '2rem 1rem';
  panel.style.maxWidth = '800px';
  panel.style.margin = '0 auto';
  panel.style.color = '#f6efe3';
  panel.style.fontFamily = 'system-ui, sans-serif';

  const titulo = document.createElement('h1');
  titulo.textContent = 'Panel de Registro (Solo para el Creador)';
  titulo.style.color = '#f2dcaa';
  titulo.style.marginBottom = '1rem';
  panel.appendChild(titulo);

  const btnLimpiar = document.createElement('button');
  btnLimpiar.textContent = '🗑️ Borrar registro y reiniciar pruebas';
  btnLimpiar.style.marginBottom = '1.5rem';
  btnLimpiar.style.padding = '0.5rem 1rem';
  btnLimpiar.style.cursor = 'pointer';
  btnLimpiar.onclick = () => {
    if (confirm('¿Borrar todos los datos guardados en este dispositivo?')) {
      localStorage.removeItem(CLAVE_ALMACEN);
      window.location.reload();
    }
  };
  panel.appendChild(btnLimpiar);

  const table = document.createElement('table');
  table.style.width = '100%';
  table.style.borderCollapse = 'collapse';
  table.style.textAlign = 'left';
  
  table.innerHTML = `
    <thead>
      <tr style="border-bottom: 2px solid #e3c08a;">
        <th style="padding: 10px;">Día</th>
        <th style="padding: 10px;">Estado</th>
        <th style="padding: 10px;">Fecha y Hora de Apertura</th>
        <th style="padding: 10px;">Desfase</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  
  const tbody = table.querySelector('tbody');

  for (let dia = 1; dia <= TOTAL_DIAS; dia++) {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid rgba(255,255,255,0.1)';

    const tdDia = document.createElement('td'); tdDia.textContent = dia; tdDia.style.padding = '10px';
    const tdEstado = document.createElement('td'); tdEstado.style.padding = '10px';
    const tdFecha = document.createElement('td'); tdFecha.style.padding = '10px'; tdFecha.style.fontSize = '0.9rem';
    const tdDesfase = document.createElement('td'); tdDesfase.style.padding = '10px';

    if (registro[dia]) {
      tdEstado.innerHTML = '<span style="color: #4ade80;">✅ Abierto</span>';
      const fechaApertura = new Date(registro[dia]);
      tdFecha.textContent = fechaApertura.toLocaleString('es-ES', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      });

      const fechaObjetivoDate = new Date(ANIO, MES, dia);
      const fechaAperturaDia = new Date(fechaApertura.getFullYear(), fechaApertura.getMonth(), fechaApertura.getDate());
      const difDias = Math.round((fechaAperturaDia - fechaObjetivoDate) / 86400000);

      if (difDias === 0) tdDesfase.innerHTML = '<span style="color: #4ade80;">A tiempo</span>';
      else if (difDias > 0) tdDesfase.innerHTML = `<span style="color: #f87171;">${difDias} día(s) tarde</span>`;
      else tdDesfase.innerHTML = `<span style="color: #60a5fa;">${Math.abs(difDias)} día(s) antes</span>`;
    } else {
      tdEstado.innerHTML = '<span style="color: #9ca3af;">⏳ Cerrado</span>';
      tdFecha.textContent = '-';
      tdDesfase.textContent = '-';
    }

    tr.append(tdDia, tdEstado, tdFecha, tdDesfase);
    tbody.appendChild(tr);
  }

  panel.appendChild(table);
  document.body.appendChild(panel);
}

/* ------------------------------------------------------------
   12. Arranque
   ------------------------------------------------------------ */

function iniciar() {
  const urlParams = new URLSearchParams(window.location.search);
  
  if (urlParams.get('admin') === 'true') {
    iniciarModoAdmin();
    return;
  }

  crearNieve();
  reconstruirCalendario();
  conectarModal();
  conectarVisor();

  window.setInterval(function () {
    const ahora = hoyNormalizado();
    if (ahora.getTime() !== hoy.getTime()) {
      hoy = ahora;
      reconstruirCalendario();
    }
  }, 60000);
}

iniciar();
