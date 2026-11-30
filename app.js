// Registro del Service Worker
if ('serviceWorker' in navigator) {
  const teniaControlador = Boolean(navigator.serviceWorker.controller);
  let recargando = false;

  // Cuando una versión nueva toma el control, se recarga una sola vez
  // para mostrar los archivos recién publicados.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!teniaControlador || recargando) return;
    recargando = true;
    window.location.reload();
  });

  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(() => console.log('Service Worker registrado'))
    .catch((error) => console.log('Error al registrar el Service Worker:', error));
}

// ===== Referencias de la interfaz =====
const btnAdjuntar = document.getElementById('btn-adjuntar');
const btnConfirmarUbicacion = document.getElementById('btn-confirmar-ubicacion');
const avisoPermiso = document.getElementById('aviso-permiso');
const planB = document.getElementById('plan-b');
const instruccionPermiso = document.getElementById('instruccion-permiso');
const resultado = document.getElementById('resultado');
const mensajeEstado = document.getElementById('mensaje-estado');
const formZonaManual = document.getElementById('form-zona-manual');
const selectEstado = document.getElementById('select-estado');
const inputCiudad = document.getElementById('input-ciudad');
const zonaManualRegistrada = document.getElementById('zona-manual-registrada');

const ESTADOS_MEXICO = [
  'Aguascalientes',
  'Baja California',
  'Baja California Sur',
  'Campeche',
  'Chiapas',
  'Chihuahua',
  'Ciudad de México',
  'Coahuila',
  'Colima',
  'Durango',
  'Estado de México',
  'Guanajuato',
  'Guerrero',
  'Hidalgo',
  'Jalisco',
  'Michoacán',
  'Morelos',
  'Nayarit',
  'Nuevo León',
  'Oaxaca',
  'Puebla',
  'Querétaro',
  'Quintana Roo',
  'San Luis Potosí',
  'Sinaloa',
  'Sonora',
  'Tabasco',
  'Tamaulipas',
  'Tlaxcala',
  'Veracruz',
  'Yucatán',
  'Zacatecas'
];

// Llena el selector manual con los estados de la República
function cargarEstados() {
  ESTADOS_MEXICO.forEach((nombreEstado) => {
    const opcion = document.createElement('option');
    opcion.value = nombreEstado;
    opcion.textContent = nombreEstado;
    selectEstado.appendChild(opcion);
  });
}

function mostrarEstado(mensaje) {
  mensajeEstado.textContent = mensaje;
}

function mostrarCargando(mensaje) {
  mostrarEstado(mensaje);
}

function mostrarMensajeError(mensaje) {
  mostrarEstado(mensaje);
}

function habilitarSelectorManualZona() {
  planB.hidden = false;
}

// Pinta las coordenadas y clasifica la calidad de la señal
function renderizarResultadoUbicacion(ubicacion) {
  document.getElementById('valor-latitud').textContent = ubicacion.latitud.toFixed(6);
  document.getElementById('valor-longitud').textContent = ubicacion.longitud.toFixed(6);
  document.getElementById('valor-precision').textContent = '± ' + ubicacion.precisionMetros + ' m';
  document.getElementById('valor-fecha').textContent = new Date(ubicacion.timestamp).toLocaleString('es-MX');

  const badgePrecision = document.getElementById('badge-precision');

  if (ubicacion.precisionMetros < 30) {
    badgePrecision.textContent = 'Precisión GPS Alta';
    badgePrecision.className = 'badge precision-alta';
  } else {
    badgePrecision.textContent = 'Ubicación Aproximada (Wi-Fi / IP)';
    badgePrecision.className = 'badge precision-aproximada';
  }

  resultado.hidden = false;
}

// Lectura real de la ubicación; el plan B se activa ante cualquier fallo
function procesarUbicacion() {
  mostrarCargando('Obteniendo coordenadas...');
  avisoPermiso.hidden = true;

  return obtenerUbicacionActual()
    .then((ubicacion) => {
      renderizarResultadoUbicacion(ubicacion);
      mostrarEstado('Ubicación adjuntada correctamente.');
    })
    .catch((error) => {
      console.warn('[Geo] Fallback activado:', error.message);
      mostrarMensajeError(error.message);

      // Solo el permiso denegado necesita la instrucción para reactivarlo
      instruccionPermiso.hidden = error.message.indexOf('denegado') === -1;
      habilitarSelectorManualZona();
    });
}

// Paso 1: el usuario pide adjuntar su ubicación; se consulta el estado del permiso
btnAdjuntar.addEventListener('click', () => {
  avisoPermiso.hidden = true;
  planB.hidden = true;
  instruccionPermiso.hidden = true;
  resultado.hidden = true;
  mostrarCargando('Consultando el estado del permiso...');

  consultarEstadoPermisoGeo()
    .then((estado) => {
      if (estado === 'granted') {
        // Ya hay permiso: lectura directa
        return procesarUbicacion();
      }

      if (estado === 'denied') {
        // Bloqueado: no se puede reabrir el diálogo nativo
        mostrarMensajeError('El permiso de ubicación está bloqueado en este navegador.');
        instruccionPermiso.hidden = false;
        habilitarSelectorManualZona();
        return;
      }

      if (estado === 'prompt') {
        // 'prompt': primero se explica el motivo y se espera un clic directo
        mostrarEstado('Revisa el aviso antes de compartir tu ubicación.');
        avisoPermiso.hidden = false;
        return;
      }

      // Estado no reconocido: se trata como 'prompt' por seguridad
      mostrarEstado('Revisa el aviso antes de compartir tu ubicación.');
      avisoPermiso.hidden = false;
    });
});

// Paso 2: clic directo del usuario sobre la tarjeta informativa
btnConfirmarUbicacion.addEventListener('click', () => {
  procesarUbicacion();
});

// Plan B: zona manual cuando la ubicación no está disponible
formZonaManual.addEventListener('submit', (event) => {
  event.preventDefault();

  const estadoSeleccionado = selectEstado.value;
  const ciudad = inputCiudad.value.trim();

  if (!estadoSeleccionado || !ciudad) {
    mostrarMensajeError('Selecciona un estado y escribe tu ciudad o municipio.');
    return;
  }

  const zona = estadoSeleccionado + ', ' + ciudad;
  zonaManualRegistrada.textContent = 'Zona registrada manualmente: ' + zona;
  zonaManualRegistrada.hidden = false;
  mostrarEstado('Ubicación aproximada registrada manualmente.');
});

cargarEstados();
