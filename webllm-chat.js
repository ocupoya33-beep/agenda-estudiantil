import { CreateMLCEngine } from "https://esm.run/@mlc-ai/web-llm";

// Elementos del DOM
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const btnInitModel = document.getElementById('btnInitModel');
const progressContainer = document.getElementById('progressContainer');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const chatInput = document.getElementById('chatInput');
const btnSend = document.getElementById('btnSend');
const chatMessages = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const welcomeMessage = document.getElementById('welcomeMessage');

// Configuración del modelo
const SELECTED_MODEL = "gemma-2-2b-it-q4f16_1-MLC";
let engine = null;
let chatHistory = [];

// 1. Verificar WebGPU
async function checkWebGPU() {
  if (!navigator.gpu) {
    showWebGPUError();
    return false;
  }
  
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      showWebGPUError();
      return false;
    }
    
    // WebGPU soportado
    statusText.textContent = "WebGPU Soportado. Listo para descargar el modelo (~1.3GB).";
    statusDot.className = "model-status-dot"; // Gris
    btnInitModel.disabled = false;
    return true;
  } catch (e) {
    showWebGPUError();
    return false;
  }
}

function showWebGPUError() {
  statusText.textContent = "Tu navegador no soporta WebGPU.";
  statusDot.className = "model-status-dot error";
  btnInitModel.style.display = "none";
  
  const statusBar = document.getElementById('webgpu-status-bar');
  if(statusBar) {
    statusBar.innerHTML = `
      <div class="webgpu-warning" style="width: 100%">
        <div class="webgpu-warning-icon">⚠️</div>
        <h3>WebGPU No Soportado</h3>
        <p>Para usar la IA local en el navegador, necesitas un navegador moderno basado en Chromium (Chrome, Edge) y habilitar la aceleración por hardware (WebGPU).</p>
      </div>
    `;
  }
}

// 2. Construir Contexto de Tareas
function getSystemPrompt() {
  const tareasStr = localStorage.getItem('studentPlannerTareas');
  let tareasInfo = "El estudiante no tiene tareas registradas actualmente.";
  let horasTotales = 0;
  
  if (tareasStr) {
    const tareas = JSON.parse(tareasStr);
    if (tareas.length > 0) {
      const tareasPendientes = tareas.filter(t => !t.completada);
      const tareasCompletadas = tareas.filter(t => t.completada);
      
      tareas.forEach(t => {
        if(t.tiempoInvertido) horasTotales += parseFloat(t.tiempoInvertido);
      });

      tareasInfo = `El estudiante tiene ${tareasPendientes.length} tareas pendientes y ha completado ${tareasCompletadas.length} tareas.\n`;
      if(horasTotales > 0) {
        tareasInfo += `Ha invertido un total de ${horasTotales.toFixed(1)} horas estudiando.\n`;
      }
      
      if (tareasPendientes.length > 0) {
        tareasInfo += "\nTareas pendientes principales:\n";
        tareasPendientes.slice(0, 5).forEach(t => {
          tareasInfo += `- [${t.prioridad.toUpperCase()}] ${t.titulo} (${t.materia}) - Para: ${t.fecha}\n`;
        });
      }
    }
  }

  return `Eres el Asistente IA de la Agenda Estudiantil. Tu objetivo es ayudar al estudiante a organizarse, motivarlo y responder preguntas sobre sus tareas. Eres amigable, directo y usas emojis ocasionalmente.

Contexto actual del estudiante:
${tareasInfo}

Responde de forma concisa pero útil.`;
}

// 3. Inicializar Modelo
async function initModel() {
  btnInitModel.disabled = true;
  statusDot.className = "model-status-dot cargando";
  statusText.textContent = "Iniciando descarga (esto puede tomar varios minutos la primera vez)...";
  progressContainer.classList.add('visible');
  
  try {
    engine = await CreateMLCEngine(
      SELECTED_MODEL,
      {
        initProgressCallback: (progress) => {
          const percent = Math.round(progress.progress * 100);
          progressBar.style.width = `${percent}%`;
          progressText.textContent = progress.text;
        }
      }
    );
    
    // Modelo cargado
    statusDot.className = "model-status-dot listo";
    statusText.textContent = "Modelo cargado y listo.";
    progressContainer.classList.remove('visible');
    btnInitModel.style.display = "none";
    
    chatInput.disabled = false;
    btnSend.disabled = false;
    chatInput.focus();
    
    // Inicializar historial con el system prompt actualizado en este momento
    chatHistory = [
      { role: "system", content: getSystemPrompt() }
    ];
    
  } catch (error) {
    console.error("Error al cargar WebLLM:", error);
    statusDot.className = "model-status-dot error";
    statusText.textContent = "Error al cargar el modelo.";
    progressText.textContent = error.message;
    btnInitModel.disabled = false;
  }
}

// 4. Manejo del Chat
function addMessageToUI(role, content) {
  if (welcomeMessage) {
    welcomeMessage.style.display = "none";
  }
  
  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-msg ${role}`;
  
  const label = document.createElement('div');
  label.className = 'chat-msg-label';
  label.textContent = role === 'usuario' ? 'Tú' : 'Asistente IA';
  
  const bubble = document.createElement('div');
  bubble.className = 'chat-msg-bubble';
  bubble.textContent = content; // initial content
  
  msgDiv.appendChild(label);
  msgDiv.appendChild(bubble);
  chatMessages.appendChild(msgDiv);
  
  // Scroll al final
  chatMessages.scrollTop = chatMessages.scrollHeight;
  
  return bubble; // Retornamos la burbuja para poder actualizarla si hay streaming
}

function showTypingIndicator() {
  if (welcomeMessage) welcomeMessage.style.display = "none";
  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.id = 'typingIndicator';
  for(let i=0; i<3; i++) {
    const dot = document.createElement('div');
    dot.className = 'typing-dot';
    indicator.appendChild(dot);
  }
  chatMessages.appendChild(indicator);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return indicator;
}

async function handleSendMessage(e) {
  e.preventDefault();
  
  const text = chatInput.value.trim();
  if (!text || !engine) return;
  
  // Update UI (User)
  addMessageToUI('usuario', text);
  chatInput.value = '';
  chatInput.disabled = true;
  btnSend.disabled = true;
  
  // Añadir al historial
  chatHistory.push({ role: "user", content: text });
  
  // Mostrar indicador de pensando
  const indicator = showTypingIndicator();
  
  try {
    // Generar respuesta con streaming
    const stream = await engine.chat.completions.create({
      messages: chatHistory,
      temperature: 0.7,
      stream: true
    });
    
    // Remover indicador de pensando y preparar burbuja para el asistente
    indicator.remove();
    const asstBubble = addMessageToUI('asistente', '');
    let fullResponse = "";
    
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || "";
      fullResponse += delta;
      asstBubble.textContent = fullResponse;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    // Añadir respuesta al historial
    chatHistory.push({ role: "assistant", content: fullResponse });
    
  } catch (error) {
    console.error("Error en chat:", error);
    indicator.remove();
    addMessageToUI('asistente', 'Hubo un error al procesar tu solicitud. Asegúrate de tener memoria disponible en la GPU.');
  } finally {
    chatInput.disabled = false;
    btnSend.disabled = false;
    chatInput.focus();
  }
}

// 5. Event Listeners
if (btnInitModel) {
  btnInitModel.addEventListener('click', initModel);
}
if (chatForm) {
  chatForm.addEventListener('submit', handleSendMessage);
}

// Sugerencias rápidas
document.querySelectorAll('.btn-suggestion').forEach(btn => {
  btn.addEventListener('click', () => {
    if(!btnSend.disabled) {
      chatInput.value = btn.textContent;
      btnSend.click();
    }
  });
});

// Inicio
checkWebGPU();
