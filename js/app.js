'use strict';

/* ============================================================
   Calendario de Adviento 2026 — lógica principal
   JavaScript vanilla, sin dependencias.

   Índice:
     1. Configuración
     2. Utilidades
     3. Fechas (siempre en hora LOCAL)
     4. Almacenamiento local (a prueba de fallos)
     5. Construcción del calendario
     6. Apertura de un día y renderizado
     7. Modal: foco, teclado y bloqueo del scroll
     8. Visor de fotos
     9. Nieve decorativa
    10. Compartir en Instagram (Canvas)
    11. Arranque
   ============================================================ */

/* ------------------------------------------------------------
   1. Configuración
   ------------------------------------------------------------ */

const ANIO = 2026;
const MES = 11;              // 0 = enero … 11 = diciembre
const TOTAL_DIAS = 25;

const CLAVE_ALMACEN = 'adviento-2026-abiertos';

// Mensaje que aparece al terminar el calendario (después del 25).
// Edítalo libremente: es el único texto "de sistema" del sitio.
const TEXTO_CIERRE =
  'Gracias por abrir cada día conmigo. Esto es solo el principio de todos los diciembres que nos quedan.';

// Iconos SVG estáticos (marcado propio y fijo: nunca contienen texto del usuario)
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

/** Crea un elemento con clase y texto (siempre por textContent). */
function crearElemento(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined && texto !== null) nodo.textContent = texto;
  return nodo;
}

/** "02" -> "02.jpg"; "02.jpg" -> "02.jpg" */
function normalizarArchivo(nombre, extension) {
  const limpio = String(nombre || '').trim();
  if (!limpio) return '';
  return /\.\w{1,5}$/.test(limpio) ? limpio : limpio + '.' + extension;
}

/* ------------------------------------------------------------
   3. Fechas — SIEMPRE en hora local del dispositivo
   ------------------------------------------------------------ */

let hoy = hoyNormalizado();

/** Devuelve la fecha de "hoy" normalizada a medianoche local. */
function hoyNormalizado() {
  // Modo prueba: ?fecha=2026-12-10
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
        console.info('[Calendario] Modo prueba activo. Hoy =', parametro);
        return fecha;
      }
    }
    console.warn('[Calendario] Parámetro ?fecha inválido, se ignora:', parametro);
  }

  // Fecha local real (nunca toISOString / UTC)
  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

/** Fecha de desbloqueo del día N: 1 de diciembre de 2026, 00:00 local. */
function fechaObjetivo(dia) {
  return new Date(ANIO, MES, dia);
}

/**
 * Días que faltan para el día N.
 *   > 0  -> todavía bloqueado
 *  <= 0  -> desbloqueado
 * Se redondea para absorber los cambios de hora (DST).
 */
function diasQueFaltan(dia, referencia) {
  const objetivo = fechaObjetivo(dia);
  return Math.round((objetivo.getTime() - referencia.getTime()) / 86400000);
}

/** ¿El día N es hoy? */
function esHoy(dia, referencia) {
  return (
    referencia.getFullYear() === ANIO &&
    referencia.getMonth() === MES &&
    referencia.getDate() === dia
  );
}

/* ------------------------------------------------------------
   4. Almacenamiento local — siempre protegido con try/catch
   ------------------------------------------------------------ */

let abiertos = new Set(leerAbiertos());

function leerAbiertos() {
  try {
    const bruto = window.localStorage.getItem(CLAVE_ALMACEN);
    if (!bruto) return [];
    const datos = JSON.parse(bruto);
    if (!Array.isArray(datos)) return [];
    return datos.filter(function (n) {
      return Number.isInteger(n) && n >= 1 && n <= TOTAL_DIAS;
    });
  } catch (e) {
    // Almacenamiento bloqueado, lleno o corrupto: seguimos sin persistencia.
    return [];
  }
}

function guardarAbiertos() {
  try {
    window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(Array.from(abiertos)));
  } catch (e) {
    /* Silencio: la web funciona igual sin localStorage. */
  }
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
    // Se recalcula en el momento del toque (por si cambió el día)
    if (diasQueFaltan(dia, hoyNormalizado()) > 0) {
      sacudir(boton);
      return;
    }
    abrirDia(dia, boton);
  });

  return boton;
}

/** Aplica clases, icono, texto de "faltan X días" y aria-label según el estado. */
function pintarPuerta(boton, dia) {
  const restantes = diasQueFaltan(dia, hoy);
  const desbloqueado = restantes <= 0;
  const abierto = abiertos.has(dia);

  const icono = boton.querySelector('.door__icono');
  const nota = boton.querySelector('.door__nota');

  boton.classList.toggle('door--bloqueado', !desbloqueado);
  boton.classList.toggle('door--disponible', desbloqueado && !abierto);
  boton.classList.toggle('door--abierto', abierto);
  boton.classList.toggle('door--hoy', esHoy(dia, hoy));

  if (!desbloqueado) {
    icono.innerHTML = SVG_CANDADO; // SVG propio y estático
    nota.textContent = restantes === 1 ? 'Mañana' : 'Faltan ' + restantes + ' días';
    boton.setAttribute(
      'aria-label',
      'Día ' + dia + ', bloqueado. ' + (restantes === 1 ? 'Se abre mañana.' : 'Faltan ' + restantes + ' días.')
    );
  } else if (abierto) {
    icono.innerHTML = SVG_CHECK;
    nota.textContent = '';
    boton.setAttribute('aria-label', 'Día ' + dia + ', ya abierto. Toca para volver a verlo.');
  } else {
    icono.innerHTML = SVG_BRILLO;
    nota.textContent = '';
    boton.setAttribute('aria-label', 'Día ' + dia + ', disponible. Toca para abrirlo.');
  }
}

/** Animación suave de "no todavía". */
function sacudir(boton) {
  boton.classList.remove('door--sacudida');
  void boton.offsetWidth; // reinicia la animación
  boton.classList.add('door--sacudida');
  window.setTimeout(function () {
    boton.classList.remove('door--sacudida');
  }, 500);
}

/** Repinta una sola puerta (cuando se marca como abierta). */
function actualizarPuerta(dia) {
  const boton = contenedorCalendario.querySelector('.door[data-dia="' + dia + '"]');
  if (boton) pintarPuerta(boton, dia);
}

/** Mensaje de cierre: aparece cuando ya pasó el 25 de diciembre. */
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
    console.error('[Calendario] No se pudo abrir el día ' + dia + ':', error);
    mostrarError();
  }
}

/** Carga dias/NN.json (ruta relativa, sin barra inicial). */
async function cargarDia(dia) {
  const nombre = String(dia).padStart(2, '0');
  const respuesta = await fetch('dias/' + nombre + '.json', { cache: 'no-cache' });
  if (!respuesta.ok) {
    throw new Error('HTTP ' + respuesta.status + ' al cargar dias/' + nombre + '.json');
  }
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
  caja.appendChild(
    crearElemento(
      'p',
      'estado__texto',
      'No se pudo cargar este día. Revisa tu conexión e inténtalo de nuevo.'
    )
  );
  contenidoModal.appendChild(caja);
}

/** Construye el contenido del día respetando el tipo. */
function renderizarDia(dia, datos) {
  contenidoModal.textContent = '';

  const tipo = datos && datos.tipo ? datos.tipo : 'frase';
  const articulo = crearElemento('article', 'dia dia--' + tipo);

  // --- Título (si viene vacío, no se muestra) ---
  let titulo = null;
  if (datos.titulo && String(datos.titulo).trim() !== '') {
    titulo = crearElemento('h2', 'dia__titulo', datos.titulo);
  }

  // --- Foto (si existe) ---
  let foto = null;
  if (datos.foto && String(datos.foto).trim() !== '') {
    foto = crearFoto(datos.foto, datos.titulo);
  }

  // --- Texto (white-space: pre-line, insertado con textContent) ---
  let texto = null;
  if (datos.texto && String(datos.texto).trim() !== '') {
    texto = crearElemento('p', 'dia__texto', datos.texto);
  }

  // En el tipo "foto" la imagen va primero; en el resto, el título primero.
  const orden = tipo === 'foto' && foto ? [foto, titulo, texto] : [titulo, foto, texto];
  orden.forEach(function (nodo) {
    if (nodo) articulo.appendChild(nodo);
  });

  // --- Acciones según el tipo ---
  if (tipo === 'cancion') {
    agregarSpotify(articulo, datos);
  }

  if (tipo === 'pdf' || tipo === 'comic') {
    agregarPdf(articulo, datos);
  }

  // NUEVO: Añadir botón de compartir para TODOS los días
  agregarBotonCompartir(articulo, dia, datos);

  contenidoModal.appendChild(articulo);
  contenidoModal.scrollTop = 0;
}

/** Foto con marco tipo polaroid, carga perezosa y zoom al tocar. */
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

/** Botón grande de Spotify + reproductor embebido (con el botón como respaldo). */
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

/** Botones de PDF: "Abrir y leer" (principal) y "Descargar" (secundario). */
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
  abrir.addEventListener('click', function () {
    marcarCargandoBoton(abrir, 'Abriendo…');
  });

  const descargar = document.createElement('a');
  descargar.className = 'boton boton--secundario';
  descargar.href = ruta;
  descargar.setAttribute('download', archivo);
  descargar.textContent = 'Descargar';
  descargar.addEventListener('click', function () {
    marcarCargandoBoton(descargar, 'Descargando…');
  });

  acciones.append(abrir, descargar);
  articulo.appendChild(acciones);
}

/** Feedback visual breve mientras el navegador abre/descarga el PDF. */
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

/** Guarda el día como abierto (sin romper nada si localStorage falla). */
function marcarAbierto(dia) {
  if (!abiertos.has(dia)) {
    abiertos.add(dia);
    guardarAbiertos();
  }
  actualizarPuerta(dia);
}

/* ------------------------------------------------------------
   7. Modal: apertura, cierre, foco y teclado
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

  // Vaciar el contenido destruye el iframe de Spotify y detiene el audio.
  contenidoModal.textContent = '';

  document.documentElement.classList.remove('sin-scroll');
  document.body.classList.remove('sin-scroll');

  if (ultimoFoco && typeof ultimoFoco.focus === 'function') {
    ultimoFoco.focus();
  }
  ultimoFoco = null;
}

/** Mantiene el foco dentro del modal mientras está abierto. */
function atraparFoco(evento) {
  const enfocables = modal.querySelectorAll(
    'button, [href], iframe, input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (!enfocables.length) return;

  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];

  if (evento.shiftKey && document.activeElement === primero) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primero.focus();
  }
}

function conectarModal() {
  botonCerrarModal.addEventListener('click', cerrarModal);

  // Tocar fuera del panel (solo posible en escritorio) cierra el modal
  modal.addEventListener('click', function (evento) {
    if (evento.target === modal) cerrarModal();
  });

  document.addEventListener('keydown', function (evento) {
    if (evento.key === 'Escape') {
      if (!visor.hidden) {
        cerrarVisor();
        return;
      }
      if (!modal.hidden) cerrarModal();
      return;
    }
    if (evento.key === 'Tab' && !modal.hidden) {
      atraparFoco(evento);
    }
  });
}

/* ------------------------------------------------------------
   8. Visor de fotos (zoom)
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
   9. Nieve decorativa (sutil, respeta "reduced motion")
   ------------------------------------------------------------ */

function crearNieve() {
  const contenedor = document.getElementById('nieve');
  if (!contenedor) return;

  let movimientoReducido = false;
  try {
    movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    movimientoReducido = false;
  }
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
   10. Compartir en Historias de Instagram (Canvas)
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
      console.error('Error al generar la historia:', error);
      alert('No se pudo generar la imagen. Intenta de nuevo.');
      boton.innerHTML = textoOriginal;
    } finally {
      setTimeout(() => {
        boton.innerHTML = textoOriginal;
        boton.disabled = false;
      }, 3000);
    }
  });

  contenedorBoton.appendChild(boton);
  articulo.appendChild(contenedorBoton);
}

// Función que dibuja la imagen (1080x1920)
function generarImagenHistoria(datos) {
  return new Promise(async (resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');

    // 1. Fondo (Azul noche con degradado)
    const gradiente = ctx.createLinearGradient(0, 0, 0, 1920);
    gradiente.addColorStop(0, '#0a1128');
    gradiente.addColorStop(1, '#17244a');
    ctx.fillStyle = gradiente;
    ctx.fillRect(0, 0, 1080, 1920);

    // Dibujar un par de estrellas/brillos decorativos
    ctx.fillStyle = 'rgba(227, 192, 138, 0.4)';
    for (let i = 0; i < 50; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * 1080, Math.random() * 1920, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Configuración de fuentes
    const titulo = datos.titulo || '';
    const texto = datos.texto || '';

    // Función auxiliar para envolver texto
    const envolverTexto = (texto, x, y, maxWidth, lineHeight, font, color, align = 'center') => {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      const palabras = texto.split(' ');
      let linea = '';
      let posY = y;

      for (let n = 0; n < palabras.length; n++) {
        const pruebaLinea = linea + palabras[n] + ' ';
        const medida = ctx.measureText(pruebaLinea);
        if (medida.width > maxWidth && n > 0) {
          ctx.fillText(linea, x, posY);
          linea = palabras[n] + ' ';
          posY += lineHeight;
        } else {
          linea = pruebaLinea;
        }
      }
      ctx.fillText(linea, x, posY);
      return posY;
    };

    // 2. Dibujar según el tipo
    if (datos.tipo === 'foto' && datos.foto) {
      // --- ESTILO POLAROID ---
      const img = new Image();
      img.crossOrigin = "anonymous"; // Crucial para que GitHub Pages no bloquee la imagen
      img.src = 'fotos/' + datos.foto;
      
      img.onload = () => {
        // Marco polaroid blanco
        const marcoX = 140;
        const marcoY = 450;
        const marcoW = 800;
        const marcoH = 800; // Altura aproximada

        ctx.save();
        ctx.translate(540, 850); // Centro
        ctx.rotate(-3 * Math.PI / 180); // Ligera inclinación
        ctx.translate(-540, -850);

        // Sombra
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 30;
        ctx.shadowOffsetY = 15;

        // Marco
        ctx.fillStyle = '#f7f2e8';
        ctx.fillRect(marcoX, marcoY, marcoW, marcoH);
        ctx.shadowColor = 'transparent';

        // Dibujar la foto (ajustada al marco)
        const imgRatio = img.width / img.height;
        let drawW = 720;
        let drawH = 720 / imgRatio;
        if (drawH > 600) {
          drawH = 600;
          drawW = 600 * imgRatio;
        }
        const imgX = marcoX + (marcoW - drawW) / 2;
        const imgY = marcoY + 40 + (600 - drawH) / 2;

        ctx.drawImage(img, imgX, imgY, drawW, drawH);
        ctx.restore();

        // Título y Texto debajo de la polaroid
        let posY = 1350;
        if (titulo) posY = envolverTexto(titulo, 540, posY, 800, 70, 'bold 60px "Cormorant Garamond", serif', '#f2dcaa') + 90;
        if (texto) envolverTexto(texto, 540, posY, 800, 50, '40px system-ui, sans-serif', '#f6efe3');
        
        resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));
      };
      img.onerror = () => reject('No se pudo cargar la imagen');
      
    } else if (datos.tipo === 'cancion') {
      // --- CUADRO DE MÚSICA ---
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.strokeStyle = '#e3c08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      // Fallback para roundRect si el navegador es viejo
      if (ctx.roundRect) {
        ctx.roundRect(140, 500, 800, 600, 40);
      } else {
        ctx.rect(140, 500, 800, 600);
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillStyle = '#1DB954'; // Verde Spotify
      ctx.textAlign = 'center';
      ctx.fillText('▶ Escuchar en Spotify', 540, 780);

      let posY = 900;
      if (titulo) posY = envolverTexto(titulo, 540, posY, 700, 80, 'bold 70px "Cormorant Garamond", serif', '#f2dcaa');
      if (texto) envolverTexto(texto, 540, posY + 120, 700, 60, '50px system-ui, sans-serif', '#f6efe3');
      
      resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));

    } else {
      // --- ESTILO FRASE / TEXTO GENERAL (Día 1, 4, 5, etc.) ---
      let posY = 700;
      if (titulo) posY = envolverTexto(titulo, 540, posY, 800, 90, 'bold 80px "Cormorant Garamond", serif', '#f2dcaa') + 150;
      if (texto) envolverTexto(texto, 540, posY, 850, 80, 'italic 60px "Cormorant Garamond", serif', '#f6efe3');
      
      resolve(canvas.toBlob(resolve, 'image/jpeg', 0.9));
    }
  });
}

// Función para llamar a la API nativa de compartir
async function compartirImagen(blob, dia) {
  const archivo = new File([blob], `Adviento_Dia_${dia}.jpg`, { type: 'image/jpeg' });

  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({
        files: [archivo],
        title: 'Mi Calendario de Adviento',
        text: '¡Mira la sorpresa de hoy! 🎄✨'
      });
    } catch (error) {
      console.log('Compartir cancelado', error);
    }
  } else {
    // Si el celular no soporta compartir directo (ej. PC), descargamos la imagen
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Adviento_Dia_${dia}.jpg`;
    a.click();
    URL.revokeObjectURL(url);
    alert('Imagen descargada. Ábrela en Instagram para subirla a tus historias.');
  }
}

/* ------------------------------------------------------------
   11. Arranque
   ------------------------------------------------------------ */

function iniciar() {
  crearNieve();
  reconstruirCalendario();
  conectarModal();
  conectarVisor();

  // Si la página queda abierta y cambia el día, se refresca sola.
  window.setInterval(function () {
    const ahora = hoyNormalizado();
    if (ahora.getTime() !== hoy.getTime()) {
      hoy = ahora;
      reconstruirCalendario();
    }
  }, 60000);
}

iniciar();
