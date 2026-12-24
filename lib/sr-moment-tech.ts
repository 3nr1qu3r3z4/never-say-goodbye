import type { Language } from "@/lib/language";

export const momentTechCopy = {
  en: {
    subtitle: "Your expert in making moments happen.",
    greeting: "Hi there! What can I help you create today?",
    open: "Open Sr. Moment Tech help",
    close: "Close Sr. Moment Tech help",
    start: "Create a Cannot Open Until video",
    unavailable: "Video delivery for Cannot Open Until is currently limited to approved accounts. You can still visit the editor to see what is available to you.",
    privacy: "Please don't enter personal details or memories here. This guide stays in your browser and does not access your content.",
    question: "Ask about Cannot Open Until",
    placeholder: "For example: How do I add a video?",
    ask: "Find help",
    noMatch: "I don't have guidance for that question yet. Try asking about a recipient, video, message, opening date, or saving.",
    steps: [
      { title: "Choose who it is for", text: "In Who is this for?, select a recipient. Then add a Moment Title under Your Story." },
      { title: "Add your video", text: "Under Bring This Moment To Life, select Video and choose an MP4, MOV, or M4V file, up to 100 MiB. The upload begins when you choose the file. You can record on your device first; the editor has no recorder." },
      { title: "Add a personal message", text: "If you wish, select Written Message and write your message in the box that appears." },
      { title: "Choose when it opens", text: "Under Choose When It Opens, select Open on specific date and time, then choose the open date and time." },
      { title: "Review and decide", text: "Check the recipient in the form and use Preview to review the content and opening date. Choose Save Draft to keep working, or Send Moment when you are ready." },
    ],
    step: (current: number, total: number) => `Step ${current} of ${total}`,
    previous: "Previous",
    next: "Next",
    editor: "Open Cannot Open Until editor",
    restart: "Start over",
  },
  es: {
    subtitle: "Tu experto en hacer que los momentos sucedan.",
    greeting: "¡Hola! ¿Qué te gustaría crear hoy?",
    open: "Abrir la ayuda de Sr. Moment Tech",
    close: "Cerrar la ayuda de Sr. Moment Tech",
    start: "Crear un video Cannot Open Until",
    unavailable: "El envío de videos de Cannot Open Until está limitado actualmente a cuentas aprobadas. Aun así, puedes visitar el editor para ver lo que tienes disponible.",
    privacy: "No escribas datos personales ni recuerdos aquí. Esta guía permanece en tu navegador y no accede a tu contenido.",
    question: "Pregunta sobre Cannot Open Until",
    placeholder: "Por ejemplo: ¿Cómo agrego un video?",
    ask: "Buscar ayuda",
    noMatch: "Todavía no tengo una guía para esa pregunta. Prueba preguntar sobre destinatarios, video, mensaje, fecha de apertura o cómo guardar.",
    steps: [
      { title: "Elige para quién es", text: "En ¿Para quién es?, selecciona un destinatario. Después agrega un título en Tu historia." },
      { title: "Agrega tu video", text: "En Dale vida a este momento, selecciona Video y elige un archivo MP4, MOV o M4V de hasta 100 MiB. La carga comienza al elegir el archivo. Puedes grabarlo primero en tu dispositivo; el editor no tiene grabadora propia." },
      { title: "Agrega un mensaje personal", text: "Si deseas, selecciona Mensaje escrito y escribe tu mensaje en el cuadro que aparece." },
      { title: "Elige cuándo se abre", text: "En Elige cuándo se abre, selecciona abrir en una fecha y hora específicas y luego elige la fecha y la hora." },
      { title: "Revisa y decide", text: "Comprueba el destinatario en el formulario y usa Vista previa para revisar el contenido y la fecha de apertura. Elige Guardar borrador para continuar después o Enviar momento cuando estés listo." },
    ],
    step: (current: number, total: number) => `Paso ${current} de ${total}`,
    previous: "Anterior",
    next: "Siguiente",
    editor: "Abrir el editor Cannot Open Until",
    restart: "Empezar de nuevo",
  },
} satisfies Record<Language, {
  subtitle: string; greeting: string; open: string; close: string; start: string;
  unavailable: string; privacy: string; question: string; placeholder: string; ask: string;
  noMatch: string; steps: { title: string; text: string }[];
  step: (current: number, total: number) => string;
  previous: string; next: string; editor: string; restart: string;
}>;

export function findMomentTechStep(question: string): number | null {
  const normalized = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\b(create|make|start|crear|hacer|empezar|comenzar)\b/.test(normalized) &&
      /\b(video|moment|momento|cannot open until)\b/.test(normalized)) return 0;
  const text = normalized.replace(/\bcannot open until\b/g, "");
  if (/\b(recipient|receiv\w*|who|destinatario\w*|quien|para quien)\b/.test(text)) return 0;
  if (/\b(video|upload\w*|record\w*|file|sub\w*|grab\w*|archivo\w*)\b/.test(text)) return 1;
  if (/\b(message|written|write|mensaje|escrib\w*)\b/.test(text)) return 2;
  if (/\b(date|time|when|open\w*|delay|fecha|hora|cuando|abr\w*|apertura)\b/.test(text)) return 3;
  if (/\b(save|saving|draft|preview|review|send|guard\w*|borrador|vista previa|revis\w*|envi\w*)\b/.test(text)) return 4;
  return null;
}
