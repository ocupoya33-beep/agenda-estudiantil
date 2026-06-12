/* ═══════════════════════════════════════════════════════════
   Student Planner — Agenda Estudiantil
   Motor de Lógica de Negocio
   ═══════════════════════════════════════════════════════════ */

// ── Estado Global ──
let tareas = [];
let textoBusqueda = '';
let paginaActual = '';
let periodoResumen = 'semanal'; // 'semanal' o 'mensual'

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

  // Actualizar indicador global
  actualizarEficienciaGlobal();

  // Lógica específica por página
  if (paginaActual === 'activas') {
    inicializarPaginaActivas();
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
    categoria: categoria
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
    // Si la página es activas, filtramos las que están completadas (a menos que el usuario tenga un filtro diferente localmente)
    // El usuario quiere una separación limpia. En index vamos a mostrar SOLO tareas pendientes o permitir ver todas (activas+pendientes)
    if (window.filtroActivas === 'pendientes') {
      resultado = resultado.filter(t => !t.completada);
    } else {
      // "Todas" en index.html muestra todas (activas y pasadas). Si se prefiere solo activas, descomentar la siguiente línea
      resultado = resultado.filter(t => !t.completada); // index muestra solo tareas no completadas ahora, ya que las completadas están en su página
    }
  } else if (paginaActual === 'completadas') {
    // Página dedicada a completadas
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

  return `
    <article class="tarea-card ${claseCompletada} ${clasePrioridad}" data-id="${tarea.id}">
      <div class="tarea-header">
        <h3 class="tarea-titulo">${tituloSafe}</h3>
        <div class="tarea-badges">
          <span class="badge badge-prioridad-${tarea.prioridad}">${tarea.prioridad}</span>
          <span class="badge badge-categoria">${iconoCategoria(tarea.categoria)} ${tarea.categoria}</span>
        </div>
      </div>
      <div class="tarea-meta">
        ${materiaSafe ? `<span>📖 ${materiaSafe}</span>` : ''}
        <span>📅 ${formatearFecha(tarea.fechaEntrega)}</span>
      </div>
      <div class="tarea-acciones">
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
        conmutarEstadoTarea(id);
      } else if (accion === 'eliminar') {
        eliminarTarea(id);
      }
    });
  });
}

function conmutarEstadoTarea(id) {
  const tarea = tareas.find(t => t.id === id);
  if (tarea) {
    tarea.completada = !tarea.completada;
    guardarEnStorage();
    actualizarEficienciaGlobal();
    renderizarTareas(); // Renderiza según la página en la que estamos
  }
}

function eliminarTarea(id) {
  tareas = tareas.filter(t => t.id !== id);
  guardarEnStorage();
  actualizarEficienciaGlobal();
  renderizarTareas();
}

// ══════════════════════════════════════════════
//  PÁGINA: RESUMEN ACADÉMICO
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

  // Por simplicidad en la demo, los botones de navegación anterior/siguiente 
  // solo actualizan el texto y re-renderizan los mismos datos. 
  // En un entorno real, calcularíamos offsets de fecha.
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
      agrupado[materia] = { total: 0, completadas: 0, items: [] };
    }
    agrupado[materia].total++;
    if (tarea.completada) agrupado[materia].completadas++;
    agrupado[materia].items.push(tarea);
  });
  return agrupado;
}

function renderizarResumen() {
  const contenedor = document.getElementById('contenedorResumen');
  const label = document.getElementById('periodoLabel');
  if (!contenedor) return;

  // Actualizar etiqueta del periodo simulada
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

  let html = `
    <!-- Stats del periodo -->
    <div class="resumen-stats">
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: var(--color-success);">${completadas}</div>
        <div class="resumen-stat-label">Completadas</div>
      </div>
      <div class="resumen-stat">
        <div class="resumen-stat-numero" style="color: var(--color-high-priority);">${pendientes}</div>
        <div class="resumen-stat-label">Pendientes</div>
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
  `;

  // Progreso por materia
  const materias = agruparTareasPorMateria();
  html += `<h3 class="resumen-materias-titulo">📚 Desglose por Materia</h3>`;

  for (const [materia, datos] of Object.entries(materias)) {
    const pctMateria = Math.round((datos.completadas / datos.total) * 100);
    
    let itemsHtml = datos.items.map(t => {
      const icono = t.completada ? '✅' : '⏳';
      const claseTitulo = t.completada ? 'completada' : '';
      return `
        <li class="materia-grupo-item">
          <span class="item-estado">${icono}</span>
          <span class="item-titulo ${claseTitulo}">${sanitizarHTML(t.titulo)}</span>
        </li>
      `;
    }).join('');

    html += `
      <div class="resumen-materia-grupo">
        <div class="materia-grupo-header">
          <div class="materia-grupo-nombre">${sanitizarHTML(materia)}</div>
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
