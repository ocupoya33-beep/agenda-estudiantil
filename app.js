/* ═══════════════════════════════════════════════════════════
   Student Planner — Agenda Estudiantil
   Motor de Lógica de Negocio con Pomodoro, Analytics, Mood y Rachas
   ═══════════════════════════════════════════════════════════ */

// ── Estado Global ──
let tareas = [];
let textoBusqueda = '';
let paginaActual = '';
let periodoResumen = 'semanal'; // 'semanal' o 'mensual'

// ── Estado del Temporizador Pomodoro ──
let pomodoroInterval = null;
let tiempoRestante = 25 * 60; // 25 min por defecto
let estadoTemporizador = 'inactivo'; // 'inactivo', 'corriendo', 'pausado'
let modoTemporizador = 'enfoque'; // 'enfoque' o 'descanso'
let tareaEnEnfoqueId = null; // ID de la tarea asociada
let idTareaCompletando = null; // ID temporal al abrir el modal de tiempo
let moodSeleccionado = '🙂'; // Estado de ánimo por defecto

// Instancia global del gráfico
let graficoTiempoInstance = null;

// ── Utilidad: Sanitización XSS ──
function sanitizarHTML(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// ── Utilidad: Formatear Fecha ──
function formatearFecha(fechaStr) {
  if (!fechaStr) return 'Sin fecha';
  const opciones = { year: 'numeric', month: 'short', day: 'numeric' };
  const fecha = new Date(fechaStr + 'T00:00:00');
  return fecha.toLocaleDateString('es-MX', opciones);
}

// ── Utilidad: Icono de Categoría ──
function iconoCategoria(categoria) {
  const iconos = { tarea: '📝', examen: '📋', proyecto: '🚀' };
  return iconos[categoria] || '📌';
}

// ── Persistencia ──
function guardarEnStorage() {
  localStorage.setItem('studentPlannerTareas', JSON.stringify(tareas));
}

function cargarDesdeStorage() {
  try {
    const datos = localStorage.getItem('studentPlannerTareas');
    return datos ? JSON.parse(datos) : [];
  } catch (e) {
    console.error('Error al recuperar datos:', e);
    return [];
  }
}

// ══════════════════════════════════════════════
//  INICIALIZACIÓN Y ENRUTAMIENTO
// ══════════════════════════════════════════════

function inicializarApp() {
  tareas = cargarDesdeStorage();

  // Detectar en qué página estamos
  const pathname = window.location.pathname;
  if (pathname.includes('completadas.html')) {
    paginaActual = 'completadas';
  } else if (pathname.includes('resumen.html')) {
    paginaActual = 'resumen';
  } else {
    paginaActual = 'activas';
  }

  // Actualizar indicadores globales (Eficiencia y Rachas)
  actualizarEficienciaGlobal();

  // Lógica específica por página
  if (paginaActual === 'activas') {
    inicializarPaginaActivas();
    inicializarPomodoroWidget();
    inicializarModalTiempo();
  } else if (paginaActual === 'completadas') {
    inicializarPaginaCompletadas();
  } else if (paginaActual === 'resumen') {
    inicializarPaginaResumen();
  }
}

// ══════════════════════════════════════════════
//  PÁGINA: ACTIVAS (INDEX)
// ══════════════════════════════════════════════

function inicializarPaginaActivas() {
  const formTarea = document.getElementById('formTarea');
  if (formTarea) formTarea.addEventListener('submit', guardarTarea);

  const inputBusqueda = document.getElementById('inputBusqueda');
  if (inputBusqueda) {
    inputBusqueda.addEventListener('input', function (e) {
      textoBusqueda = e.target.value.toLowerCase().trim();
      renderizarTareas();
    });
  }

  // Filtros (Todas vs Pendientes)
  const botonesDelFiltro = document.querySelectorAll('.btn-filtro');
  window.filtroActivas = 'todas';
  
  botonesDelFiltro.forEach(function (btn) {
    btn.addEventListener('click', function () {
      botonesDelFiltro.forEach(function (b) { b.classList.remove('activo'); });
      btn.classList.add('activo');
      window.filtroActivas = btn.getAttribute('data-filtro');
      renderizarTareas();
    });
  });

  renderizarTareas();
}

function guardarTarea(event) {
  event.preventDefault();

  const titulo = document.getElementById('inputTitulo').value.trim();
  const materia = document.getElementById('inputMateria').value.trim();
  const fechaEntrega = document.getElementById('inputFecha').value;
  const prioridad = document.getElementById('selectPrioridad').value;
  const categoria = document.getElementById('selectCategoria').value;

  if (!titulo) return;

  const nuevaTarea = {
    id: String(Date.now()),
    titulo: titulo,
    materia: materia,
    fechaEntrega: fechaEntrega,
    prioridad: prioridad,
    completada: false,
    categoria: categoria,
    tiempoInvertido: 0,
    pomodorosCompletados: 0,
    estadoAnimo: '',
    fechaCompletada: ''
  };

  tareas.unshift(nuevaTarea);
  guardarEnStorage();
  actualizarEficienciaGlobal();

  event.target.reset();
  document.getElementById('selectPrioridad').value = 'media';
  renderizarTareas();
}

// ══════════════════════════════════════════════
//  PÁGINA: COMPLETADAS
// ══════════════════════════════════════════════

function inicializarPaginaCompletadas() {
  const inputBusqueda = document.getElementById('inputBusqueda');
  if (inputBusqueda) {
    inputBusqueda.addEventListener('input', function (e) {
      textoBusqueda = e.target.value.toLowerCase().trim();
      renderizarTareas();
    });
  }

  renderizarTareas();
}

// ══════════════════════════════════════════════
//  RENDERIZADO DE TAREAS (Activas / Completadas)
// ══════════════════════════════════════════════

function obtenerTareasA_Renderizar() {
  let resultado = tareas;

  // Filtrar según la página
  if (paginaActual === 'activas') {
    if (window.filtroActivas === 'pendientes') {
      resultado = resultado.filter(t => !t.completada);
    } else {
      resultado = resultado.filter(t => !t.completada);
    }
  } else if (paginaActual === 'completadas') {
    resultado = resultado.filter(t => t.completada);
  }

  // Filtrar por búsqueda
  if (textoBusqueda) {
    resultado = resultado.filter(function (t) {
      return t.titulo.toLowerCase().includes(textoBusqueda) ||
             t.materia.toLowerCase().includes(textoBusqueda);
    });
  }

  return resultado;
}

function renderizarTareas() {
  const contenedor = document.getElementById('contenedorTareas');
  if (!contenedor) return;

  contenedor.innerHTML = '';
  
  if (paginaActual === 'activas') {
    actualizarEstadisticasIndex();
  }

  const tareasRender = obtenerTareasA_Renderizar();

  if (tareasRender.length === 0) {
    let mensaje = paginaActual === 'completadas' ? 'No hay tareas completadas' : 'No hay tareas pendientes';
    contenedor.innerHTML = `
      <div class="tarea-vacia">
        <span class="icon-vacia">📭</span>
        <p>${mensaje}</p>
      </div>
    `;
    return;
  }

  tareasRender.forEach(function (tarea) {
    contenedor.insertAdjacentHTML('beforeend', generarTarjetaHTML(tarea));
  });

  bindearAccionesTarjetas();
}

function generarTarjetaHTML(tarea) {
  const tituloSafe = sanitizarHTML(tarea.titulo);
  const materiaSafe = sanitizarHTML(tarea.materia);
  const claseCompletada = tarea.completada ? 'completada' : '';
  const clasePrioridad = 'prioridad-' + tarea.prioridad;
  const textoBotonCompletar = tarea.completada ? '↩ Deshacer' : '✓ Completar';
  const claseBotonCompletar = tarea.completada ? 'activo' : '';
  
  // Badge de tiempo invertido
  const tiempoReal = tarea.tiempoInvertido || 0;
  const badgeTiempo = tiempoReal > 0 
    ? `<span class="badge badge-tiempo">⏱️ ${tiempoReal.toFixed(1)}h</span>` 
    : '';

  // Badge de estado de ánimo
  const badgeMood = (tarea.completada && tarea.estadoAnimo)
    ? `<span class="badge badge-mood">${tarea.estadoAnimo} Sentimiento</span>`
    : '';

  // Botón de Pomodoro (Solo para tareas activas no completadas)
  const esEnfoqueActivo = tareaEnEnfoqueId === tarea.id;
  const claseBotonEnfoque = esEnfoqueActivo ? 'activo' : '';
  const botonEnfoque = (!tarea.completada && paginaActual === 'activas')
    ? `<button class="btn-accion btn-enfocar ${claseBotonEnfoque}" data-accion="enfocar" data-id="${tarea.id}">
        🎯 ${esEnfoqueActivo ? 'Enfocado' : 'Enfocar'}
       </button>`
    : '';

  return `
    <article class="tarea-card ${claseCompletada} ${clasePrioridad}" data-id="${tarea.id}">
      <div class="tarea-header">
        <h3 class="tarea-titulo">${tituloSafe}</h3>
        <div class="tarea-badges">
          ${badgeTiempo}
          ${badgeMood}
          <span class="badge badge-prioridad-${tarea.prioridad}">${tarea.prioridad}</span>
          <span class="badge badge-categoria">${iconoCategoria(tarea.categoria)} ${tarea.categoria}</span>
        </div>
      </div>
      <div class="tarea-meta">
        ${materiaSafe ? `<span>📖 ${materiaSafe}</span>` : ''}
        <span>📅 ${formatearFecha(tarea.fechaEntrega)}</span>
      </div>
      <div class="tarea-acciones">
        ${botonEnfoque}
        <button class="btn-accion btn-completar ${claseBotonCompletar}" data-accion="completar" data-id="${tarea.id}">
          ${textoBotonCompletar}
        </button>
        <button class="btn-accion btn-eliminar" data-accion="eliminar" data-id="${tarea.id}">
          🗑 Eliminar
        </button>
      </div>
    </article>
  `;
}

function bindearAccionesTarjetas() {
  const botones = document.querySelectorAll('.btn-accion');
  botones.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const id = btn.getAttribute('data-id');
      const accion = btn.getAttribute('data-accion');

      if (accion === 'completar') {
        manejarCompletarAccion(id);
      } else if (accion === 'eliminar') {
        eliminarTarea(id);
      } else if (accion === 'enfocar') {
        seleccionarTareaParaEnfoque(id);
      }
    });
  });
}

function manejarCompletarAccion(id) {
  const tarea = tareas.find(t => t.id === id);
  if (!tarea) return;

  if (tarea.completada) {
    // Si ya estaba completada, conmutar directamente (deshacer)
    tarea.completada = false;
    tarea.estadoAnimo = '';
    tarea.fechaCompletada = '';
    guardarEnStorage();
    actualizarEficienciaGlobal();
    renderizarTareas();
  } else {
    // Abrir modal para registrar tiempo y estado de ánimo
    idTareaCompletando = id;
    moodSeleccionado = '🙂'; // reset a bien por defecto
    
    // Configurar botones del modal
    const botonesMood = document.querySelectorAll('.btn-mood');
    botonesMood.forEach(btn => {
      const moodValue = btn.getAttribute('data-mood');
      btn.classList.toggle('activo', moodValue === moodSeleccionado);
    });

    const modal = document.getElementById('modalTiempo');
    const inputManual = document.getElementById('inputTiempoManual');
    
    if (modal && inputManual) {
      inputManual.value = tarea.tiempoInvertido ? tarea.tiempoInvertido.toFixed(1) : '';
      modal.classList.add('activo');
      inputManual.focus();
    } else {
      // Fallback
      tarea.completada = true;
      tarea.fechaCompletada = new Date().toISOString().split('T')[0];
      guardarEnStorage();
      actualizarEficienciaGlobal();
      renderizarTareas();
    }
  }
}

function eliminarTarea(id) {
  tareas = tareas.filter(t => t.id !== id);
  if (tareaEnEnfoqueId === id) {
    desvincularTareaEnfoque();
  }
  guardarEnStorage();
  actualizarEficienciaGlobal();
  renderizarTareas();
}

// ══════════════════════════════════════════════
//  TEMPORIZADOR POMODORO (LÓGICA)
// ══════════════════════════════════════════════

function inicializarPomodoroWidget() {
  const btnStart = document.getElementById('btnPomodoroStart');
  const btnPause = document.getElementById('btnPomodoroPause');
  const btnReset = document.getElementById('btnPomodoroReset');

  if (btnStart) btnStart.addEventListener('click', iniciarPomodoro);
  if (btnPause) btnPause.addEventListener('click', pausarPomodoro);
  if (btnReset) btnReset.addEventListener('click', reiniciarPomodoro);

  actualizarTimerDisplay();
}

function seleccionarTareaParaEnfoque(id) {
  const tarea = tareas.find(t => t.id === id);
  if (!tarea) return;

  tareaEnEnfoqueId = id;
  
  // Mostrar la tarea enfocada en el widget
  const panelTarea = document.querySelector('#pomodoroTareaActiva span');
  if (panelTarea) {
    panelTarea.innerHTML = `<strong>${sanitizarHTML(tarea.titulo)}</strong> [${sanitizarHTML(tarea.materia || 'General')}]`;
  }

  // Reiniciar el timer en modo Enfoque al seleccionar una tarea nueva
  conmutarModoPomodoro('enfoque');
  renderizarTareas();
}

function desvincularTareaEnfoque() {
  tareaEnEnfoqueId = null;
  const panelTarea = document.querySelector('#pomodoroTareaActiva span');
  if (panelTarea) {
    panelTarea.textContent = 'Sin tarea seleccionada';
  }
  pausarPomodoro();
  conmutarModoPomodoro('enfoque');
}

function conmutarModoPomodoro(nuevoModo) {
  modoTemporizador = nuevoModo;
  tiempoRestante = (modoTemporizador === 'enfoque') ? (25 * 60) : (5 * 60);
  
  const badgeModo = document.getElementById('pomodoroModo');
  const display = document.getElementById('pomodoroDisplay');
  
  if (badgeModo) {
    badgeModo.textContent = modoTemporizador === 'enfoque' ? 'Enfoque' : 'Descanso';
    badgeModo.className = 'pomodoro-modo-badge' + (modoTemporizador === 'descanso' ? ' modo-descanso' : '');
  }

  if (display) {
    display.className = 'pomodoro-timer' + 
      (estadoTemporizador === 'corriendo' ? ' corriendo' : '') + 
      (modoTemporizador === 'descanso' ? ' descanso' : '');
  }

  actualizarTimerDisplay();
}

function iniciarPomodoro() {
  if (estadoTemporizador === 'corriendo') return;

  estadoTemporizador = 'corriendo';
  document.getElementById('btnPomodoroStart').disabled = true;
  document.getElementById('btnPomodoroPause').disabled = false;

  const display = document.getElementById('pomodoroDisplay');
  if (display) {
    display.classList.add('corriendo');
    if (modoTemporizador === 'descanso') display.classList.add('descanso');
  }

  pomodoroInterval = setInterval(function () {
    tiempoRestante--;
    actualizarTimerDisplay();

    if (tiempoRestante <= 0) {
      clearInterval(pomodoroInterval);
      finalizarSesionPomodoro();
    }
  }, 1000);
}

function pausarPomodoro() {
  if (estadoTemporizador !== 'corriendo') return;

  estadoTemporizador = 'pausado';
  clearInterval(pomodoroInterval);
  
  document.getElementById('btnPomodoroStart').disabled = false;
  document.getElementById('btnPomodoroPause').disabled = true;

  const display = document.getElementById('pomodoroDisplay');
  if (display) display.classList.remove('corriendo');
}

function reiniciarPomodoro() {
  pausarPomodoro();
  estadoTemporizador = 'inactivo';
  conmutarModoPomodoro(modoTemporizador);
}

function actualizarTimerDisplay() {
  const display = document.getElementById('pomodoroDisplay');
  if (!display) return;

  const minutos = Math.floor(tiempoRestante / 60);
  const segundos = tiempoRestante % 60;
  
  const minStr = String(minutos).padStart(2, '0');
  const segStr = String(segundos).padStart(2, '0');
  
  display.textContent = `${minStr}:${segStr}`;
}

function finalizarSesionPomodoro() {
  estadoTemporizador = 'inactivo';
  document.getElementById('btnPomodoroStart').disabled = false;
  document.getElementById('btnPomodoroPause').disabled = true;

  const display = document.getElementById('pomodoroDisplay');
  if (display) display.classList.remove('corriendo');

  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
  } catch (e) {
    console.log("AudioContext not allowed or not supported yet.");
  }

  if (modoTemporizador === 'enfoque') {
    if (tareaEnEnfoqueId) {
      const tarea = tareas.find(t => t.id === tareaEnEnfoqueId);
      if (tarea) {
        tarea.pomodorosCompletados = (tarea.pomodorosCompletados || 0) + 1;
        tarea.tiempoInvertido = (tarea.tiempoInvertido || 0) + 0.42;
        guardarEnStorage();
        renderizarTareas();
        alert(`¡Buen trabajo! Sesión de enfoque terminada para: "${tarea.titulo}". Se han sumado 25 minutos de tiempo invertido.`);
      }
    } else {
      alert('¡Buen trabajo! Sesión de enfoque terminada. Tómate un respiro.');
    }
    conmutarModoPomodoro('descanso');
  } else {
    alert('¡El descanso ha terminado! Es hora de volver al enfoque.');
    conmutarModoPomodoro('enfoque');
  }
}

// ══════════════════════════════════════════════
//  MODAL: REGISTRO DE TIEMPO Y MOOD
// ══════════════════════════════════════════════

function inicializarModalTiempo() {
  const btnGuardar = document.getElementById('btnGuardarTiempo');
  const btnCancelar = document.getElementById('btnCancelarTiempo');
  const botonesMood = document.querySelectorAll('.btn-mood');
  
  if (botonesMood.length > 0) {
    botonesMood.forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.preventDefault();
        botonesMood.forEach(b => b.classList.remove('activo'));
        btn.classList.add('activo');
        moodSeleccionado = btn.getAttribute('data-mood');
      });
    });
  }

  if (btnGuardar) {
    btnGuardar.addEventListener('click', function() {
      const inputManual = document.getElementById('inputTiempoManual');
      const horas = parseFloat(inputManual.value) || 0;
      
      const tarea = tareas.find(t => t.id === idTareaCompletando);
      if (tarea) {
        tarea.completada = true;
        tarea.tiempoInvertido = horas;
        tarea.estadoAnimo = moodSeleccionado;
        tarea.fechaCompletada = new Date().toISOString().split('T')[0];
        
        guardarEnStorage();
        actualizarEficienciaGlobal();
        
        if (tareaEnEnfoqueId === idTareaCompletando) {
          desvincularTareaEnfoque();
        }
        
        renderizarTareas();
      }
      
      cerrarModalTiempo();
    });
  }
  
  if (btnCancelar) {
    btnCancelar.addEventListener('click', cerrarModalTiempo);
  }
}

function cerrarModalTiempo() {
  const modal = document.getElementById('modalTiempo');
  if (modal) {
    modal.classList.remove('activo');
  }
  idTareaCompletando = null;
}

// ══════════════════════════════════════════════
//  CÁLCULO DE RACHAS (GAMIFICACIÓN)
// ══════════════════════════════════════════════

function calcularRachaActual() {
  const completadas = tareas.filter(t => t.completada && t.fechaCompletada);
  if (completadas.length === 0) return 0;

  // Obtener fechas únicas de finalización y ordenarlas descendentemente
  const fechasUnicas = [...new Set(completadas.map(t => t.fechaCompletada))];
  fechasUnicas.sort((a, b) => new Date(b) - new Date(a));

  const hoyStr = new Date().toISOString().split('T')[0];
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  const ayerStr = ayer.toISOString().split('T')[0];

  // Si no se completó nada ni hoy ni ayer, la racha es 0
  const ultimaFecha = fechasUnicas[0];
  if (ultimaFecha !== hoyStr && ultimaFecha !== ayerStr) {
    return 0;
  }

  let racha = 0;
  let fechaReferencia = new Date(ultimaFecha);

  for (let i = 0; i < fechasUnicas.length; i++) {
    const fechaActualStr = fechasUnicas[i];
    const fechaActual = new Date(fechaActualStr);
    
    if (i === 0) {
      racha = 1;
    } else {
      // Verificar si la fecha actual es exactamente el día anterior a la referencia
      const diffTiempo = Math.abs(fechaReferencia - fechaActual);
      const diffDias = Math.ceil(diffTiempo / (1000 * 60 * 60 * 24));
      
      if (diffDias === 1) {
        racha++;
        fechaReferencia = fechaActual;
      } else if (diffDias > 1) {
        // Hueco en los días, racha rota
        break;
      }
    }
  }

  return racha;
}

// ══════════════════════════════════════════════
//  PÁGINA: RESUMEN ACADÉMICO Y ANALYTICS
// ══════════════════════════════════════════════

function inicializarPaginaResumen() {
  const tabSemanal = document.getElementById('tabSemanal');
  const tabMensual = document.getElementById('tabMensual');
  const btnAnterior = document.getElementById('btnPeriodoAnterior');
  const btnSiguiente = document.getElementById('btnPeriodoSiguiente');

  if (tabSemanal && tabMensual) {
    tabSemanal.addEventListener('click', () => cambiarPeriodoResumen('semanal'));
    tabMensual.addEventListener('click', () => cambiarPeriodoResumen('mensual'));
  }

  if (btnAnterior) btnAnterior.addEventListener('click', renderizarResumen);
  if (btnSiguiente) btnSiguiente.addEventListener('click', renderizarResumen);

  renderizarResumen();
}

function cambiarPeriodoResumen(periodo) {
  periodoResumen = periodo;
  document.getElementById('tabSemanal').classList.toggle('activo', periodo === 'semanal');
  document.getElementById('tabMensual').classList.toggle('activo', periodo === 'mensual');
  renderizarResumen();
}

function agruparTareasPorMateria() {
  const agrupado = {};
  tareas.forEach(tarea => {
    const materia = tarea.materia ? tarea.materia : 'General';
    if (!agrupado[materia]) {
      agrupado[materia] = { total: 0, completadas: 0, tiempo: 0, items: [] };
    }
    agrupado[materia].total++;
    if (tarea.completada) {
      agrupado[materia].completadas++;
    }
    agrupado[materia].tiempo += (tarea.tiempoInvertido || 0);
    agrupado[materia].items.push(tarea);
  });
  return agrupado;
}

function obtenerMensajeCorrelacion() {
  const completadas = tareas.filter(t => t.completada && t.estadoAnimo);
  if (completadas.length === 0) {
    return "Completa tareas y registra tu estado de ánimo en el modal para calcular tu correlación de bienestar.";
  }

  // Contar frecuencias de estados de ánimo
  const conteo = {};
  completadas.forEach(t => {
    conteo[t.estadoAnimo] = (conteo[t.estadoAnimo] || 0) + 1;
  });

  // Encontrar el ánimo más recurrente
  let animoPredominante = '🙂';
  let maxCount = 0;
  for (const [animo, cant] of Object.entries(conteo)) {
    if (cant > maxCount) {
      maxCount = cant;
      animoPredominante = animo;
    }
  }

  const traduccion = {
    '😞': 'Estresado (necesitas descansos más largos)',
    '😐': 'Neutro (mantienes un ritmo estable)',
    '🙂': 'Bien / Satisfecho (buen equilibrio de productividad)',
    '🤩': 'Motivado / Enfocado (¡máxima energía!)'
  };

  const descAnimo = traduccion[animoPredominante] || 'Satisfecho';

  return `Al entregar tus tareas, tu estado mental predominante es <strong>${animoPredominante} ${descAnimo}</strong>. Tu productividad florece cuando mantienes este equilibrio.`;
}

function renderizarResumen() {
  const contenedor = document.getElementById('contenedorResumen');
  const label = document.getElementById('periodoLabel');
  if (!contenedor) return;

  const hoy = new Date();
  if (periodoResumen === 'semanal') {
    label.textContent = "Semana actual (" + hoy.toLocaleDateString('es-MX', {month:'short', day:'numeric'}) + ")";
  } else {
    label.textContent = hoy.toLocaleDateString('es-MX', {month:'long', year:'numeric'}).toUpperCase();
  }

  if (tareas.length === 0) {
    contenedor.innerHTML = `
      <div class="resumen-vacio">
        <span class="icon-vacia">📊</span>
        <p>Aún no hay actividades registradas.</p>
        <p class="sub">Agrega tareas para ver tu progreso académico.</p>
      </div>`;
    return;
  }

  // Calcular stats globales
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = total - completadas;
  const pctGlobal = Math.round((completadas / total) * 100);
  
  // Suma total de horas invertidas
  const tiempoTotal = tareas.reduce((acc, t) => acc + (t.tiempoInvertido || 0), 0);

  let html = `
    <!-- Stats del periodo -->
    <div class="resumen-stats" style="grid-template-columns: repeat(4, 1fr);">
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: var(--color-success);">${completadas}</div>
        <div class="resumen-stat-label">Completadas</div>
      </div>
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: var(--color-high-priority);">${pendientes}</div>
        <div class="resumen-stat-label">Pendientes</div>
      </div>
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: var(--color-medium-priority);">${tiempoTotal.toFixed(1)}h</div>
        <div class="resumen-stat-label">Horas Invertidas</div>
      </div>
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: #a855f7;">${pctGlobal}%</div>
        <div class="resumen-stat-label">Tasa Finalización</div>
      </div>
    </div>

    <!-- Progreso Global -->
    <div class="resumen-progreso">
      <div class="progreso-header">
        <span class="progreso-label">Progreso Global del Periodo</span>
        <span class="progreso-pct">${pctGlobal}%</span>
      </div>
      <div class="progreso-barra">
        <div class="progreso-relleno" style="width: ${pctGlobal}%"></div>
      </div>
    </div>

    <!-- Gráfico Analítico y Correlaciones de Bienestar -->
    <div style="display: grid; grid-template-columns: 1fr; gap: 1.5rem; margin-top: 1rem;">
      <div class="chart-card">
        <h4 style="font-weight:600; text-align:center;">📊 Distribución de Tiempo por Materia</h4>
        <div class="chart-wrapper">
          <canvas id="graficoTiempoMaterias"></canvas>
        </div>
      </div>
      
      <div class="correlation-box">
        <h4>🧠 Correlación de Productividad y Ánimo</h4>
        <p class="correlation-text">${obtenerMensajeCorrelacion()}</p>
      </div>
    </div>
  `;

  // Progreso por materia
  const materias = agruparTareasPorMateria();
  html += `<h3 class="resumen-materias-titulo" style="margin-top: 2rem;">📚 Desglose por Materia</h3>`;

  for (const [materia, datos] of Object.entries(materias)) {
    const pctMateria = Math.round((datos.completadas / datos.total) * 100);
    
    let itemsHtml = datos.items.map(t => {
      const icono = t.completada ? '✅' : '⏳';
      const claseTitulo = t.completada ? 'completada' : '';
      const horasItem = t.tiempoInvertido ? ` (${t.tiempoInvertido.toFixed(1)}h)` : '';
      const moodBadge = (t.completada && t.estadoAnimo) ? ` <span>${t.estadoAnimo}</span>` : '';
      return `
        <li class="materia-grupo-item">
          <span class="item-estado">${icono}</span>
          <span class="item-titulo ${claseTitulo}">${sanitizarHTML(t.titulo)}${horasItem}${moodBadge}</span>
        </li>
      `;
    }).join('');

    html += `
      <div class="resumen-materia-grupo">
        <div class="materia-grupo-header">
          <div>
            <span class="materia-grupo-nombre">${sanitizarHTML(materia)}</span>
            <span style="font-size: 0.8rem; color: var(--color-text-muted); margin-left: 0.5rem;">⏱️ Total: ${datos.tiempo.toFixed(1)}h</span>
          </div>
          <div class="materia-grupo-badge">${datos.completadas} / ${datos.total}</div>
        </div>
        <div class="materia-grupo-progreso">
          <div class="materia-grupo-progreso-relleno" style="width: ${pctMateria}%; background: var(--color-accent);"></div>
        </div>
        <ul class="materia-grupo-lista">
          ${itemsHtml}
        </ul>
      </div>
    `;
  }

  contenedor.innerHTML = html;

  // Inicializar el gráfico circular de Chart.js
  setTimeout(function() {
    inicializarGraficoChartJS(materias);
  }, 50);
}

function inicializarGraficoChartJS(materias) {
  const canvas = document.getElementById('graficoTiempoMaterias');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  
  // Extraer etiquetas y datos
  const labels = [];
  const tiempos = [];
  
  for (const [materia, datos] of Object.entries(materias)) {
    if (datos.tiempo > 0) {
      labels.push(materia);
      tiempos.push(parseFloat(datos.tiempo.toFixed(2)));
    }
  }

  // Destruir gráfico anterior para evitar superposiciones
  if (graficoTiempoInstance) {
    graficoTiempoInstance.destroy();
  }

  if (tiempos.length === 0) {
    // Si no hay tiempos registrados, mostrar un gráfico vacío simulado
    labels.push('Sin registro de tiempo');
    tiempos.push(1);
  }

  const colors = [
    '#6366f1', // Indigo
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#3b82f6', // Blue
    '#ec4899', // Pink
    '#8b5cf6', // Violet
    '#06b6d4'  // Cyan
  ];

  const borderColors = colors.map(() => '#151f32');

  graficoTiempoInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: tiempos,
        backgroundColor: tiempos.includes(1) && labels.includes('Sin registro de tiempo') ? ['#24324d'] : colors,
        borderColor: borderColors,
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#f3f4f6',
            font: {
              family: 'Outfit',
              size: 11
            },
            padding: 15
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              if (context.label === 'Sin registro de tiempo') return 'Aún sin horas registradas';
              return ` ${context.label}: ${context.raw.toFixed(1)} horas`;
            }
          }
        }
      },
      cutout: '65%'
    }
  });
}

// ══════════════════════════════════════════════
//  ACTUALIZACIONES GLOBALES (HEADER / INDEX)
// ══════════════════════════════════════════════

function actualizarEficienciaGlobal() {
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const eficiencia = total > 0 ? Math.round((completadas / total) * 100) : 0;
  
  const el = document.getElementById('eficienciaValor');
  if (el) el.textContent = eficiencia + '%';

  // Sincronizar y actualizar Racha
  const racha = calcularRachaActual();
  const elRacha = document.getElementById('rachaValor');
  if (elRacha) elRacha.textContent = racha;
}

function actualizarEstadisticasIndex() {
  const total = tareas.length;
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = total - completadas;
  
  const stTotal = document.getElementById('statTotal');
  const stCompletadas = document.getElementById('statCompletadas');
  const stPendientes = document.getElementById('statPendientes');

  if (stTotal) stTotal.textContent = total;
  if (stCompletadas) stCompletadas.textContent = completadas;
  if (stPendientes) stPendientes.textContent = pendientes;
}

// ── Punto de entrada ──
document.addEventListener('DOMContentLoaded', inicializarApp);
