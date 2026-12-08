import type { Language } from "@/lib/language";

type Messages = {
  description: string; back: string; family: string; noTree: string; explore: string; calendar: string;
  views: Record<"month" | "week" | "agenda", string>; previous: string; today: string; tomorrow: string; next: string;
  source: string; manualSource: string; placeholderSource: string; noEvents: string; partial: string; partialIntro: string; noDates: string; manage: string;
  upcoming: string; upcomingView: string; grid: string; list: string; noUpcoming: string;
  addEvent: string; reminders: string; addFamilyEvent: string; closeEvent: string; reminderSettings: string; closeReminders: string;
  eventIntro: string; eventName: string; eventPlaceholder: string; date: string; repeat: string; requiredTitle: string; requiredDate: string; saving: string;
  reminderIntro: string; saveReminders: string; dayOf: string; oneDay: string; oneWeek: string; oneMonth: string;
  remindersSaved: string; invalidEvent: string; treeRequired: string; eventSaved: string;
  treeDateResponses: Record<string, string>;
  treeDateFields: Record<string, string>;
};

export const familyCalendarMessages: Record<Language, Messages> = {
  en: {
    description: "Remember the dates and milestones that bring your family together.", back: "← My Legacy", family: "A place for family",
    noTree: "Create your Legacy Tree™ to see your family calendar.", explore: "Explore Legacy Tree™", calendar: "Family calendar",
    views: { month: "month", week: "week", agenda: "agenda" }, previous: "← Previous", today: "Today", tomorrow: "Tomorrow", next: "Next →",
    source: "Source", manualSource: "Manual Event", placeholderSource: "Family Placeholder", noEvents: "No events in this period.",
    partial: "Milestones without an exact day", partialIntro: "These are not placed on a calendar day until the date is known.",
    noDates: "Your Family Calendar is waiting for family dates. Add milestones in your Legacy Tree™ or add a family event here.", manage: "Manage milestones and sharing in",
    upcoming: "Upcoming Family Moments", upcomingView: "Upcoming family moments view", grid: "Grid", list: "List", noUpcoming: "No upcoming family moments.",
    addEvent: "Add Event", reminders: "Reminders", addFamilyEvent: "Add Family Event", closeEvent: "Close Add Family Event", reminderSettings: "Reminder Settings", closeReminders: "Close Reminder Settings",
    eventIntro: "This event is visible to members of the selected Legacy Tree™.", eventName: "Event Name", eventPlaceholder: "Family Reunion", date: "Date", repeat: "Repeat yearly",
    requiredTitle: "Enter an event name.", requiredDate: "Enter a valid date.", saving: "Saving…",
    reminderIntro: "Choose your reminder preferences. Reminder notifications are unavailable.", saveReminders: "Save Reminder Settings",
    dayOf: "Day Of", oneDay: "1 Day Before", oneWeek: "1 Week Before", oneMonth: "1 Month Before",
    remindersSaved: "Reminder preferences saved. Reminder notifications are unavailable.", invalidEvent: "Choose a tree and enter a title and valid date.",
    treeRequired: "You must belong to the selected tree.", eventSaved: "Family event added.",
    treeDateResponses: {},
    treeDateFields: {},
  },
  es: {
    description: "Recuerda las fechas y acontecimientos que unen a tu familia.", back: "← Mi legado", family: "Un lugar para la familia",
    noTree: "Crea tu Legacy Tree™ para ver tu calendario familiar.", explore: "Explorar Legacy Tree™", calendar: "Calendario familiar",
    views: { month: "mes", week: "semana", agenda: "agenda" }, previous: "← Anterior", today: "Hoy", tomorrow: "Mañana", next: "Siguiente →",
    source: "Origen", manualSource: "Evento manual", placeholderSource: "Familiar sin cuenta", noEvents: "No hay eventos en este período.",
    partial: "Acontecimientos sin un día exacto", partialIntro: "No se colocan en un día del calendario hasta que se conozca la fecha.",
    noDates: "Tu Family Calendar espera las fechas familiares. Añade acontecimientos en tu Legacy Tree™ o añade aquí un evento familiar.", manage: "Administra los acontecimientos y lo que compartes en",
    upcoming: "Próximos momentos familiares", upcomingView: "Vista de próximos momentos familiares", grid: "Cuadrícula", list: "Lista", noUpcoming: "No hay próximos momentos familiares.",
    addEvent: "Añadir evento", reminders: "Recordatorios", addFamilyEvent: "Añadir evento familiar", closeEvent: "Cerrar Añadir evento familiar", reminderSettings: "Configuración de recordatorios", closeReminders: "Cerrar configuración de recordatorios",
    eventIntro: "Este evento es visible para los miembros del Legacy Tree™ seleccionado.", eventName: "Nombre del evento", eventPlaceholder: "Reunión familiar", date: "Fecha", repeat: "Repetir cada año",
    requiredTitle: "Introduce un nombre para el evento.", requiredDate: "Introduce una fecha válida.", saving: "Guardando…",
    reminderIntro: "Elige tus preferencias de recordatorios. Las notificaciones de recordatorios no están disponibles.", saveReminders: "Guardar configuración de recordatorios",
    dayOf: "El mismo día", oneDay: "1 día antes", oneWeek: "1 semana antes", oneMonth: "1 mes antes",
    remindersSaved: "Se guardaron las preferencias de recordatorios. Las notificaciones de recordatorios no están disponibles.", invalidEvent: "Elige un árbol e introduce un título y una fecha válida.",
    treeRequired: "Debes pertenecer al árbol seleccionado.", eventSaved: "Se añadió el evento familiar.",
    treeDateResponses: {
      "Enter valid dates, a matching birth year, and a memorial date after birth.": "Introduce fechas válidas, un año de nacimiento coincidente y una fecha de homenaje posterior al nacimiento.",
      "Your account is unavailable or a birthday is already saved as a tree milestone. Remove that milestone before changing your full birthday.": "Tu cuenta no está disponible o ya existe un cumpleaños guardado como acontecimiento del árbol. Elimina ese acontecimiento antes de cambiar tu cumpleaños completo.",
      "Your family date preferences have been saved.": "Se guardaron tus preferencias de fechas familiares.",
      "You must belong to this tree.": "Debes pertenecer a este árbol.",
      "Enter valid dates and select a family record.": "Introduce fechas válidas y selecciona un registro familiar.",
      "Choose a valid family record.": "Elige un registro familiar válido.",
      "This record cannot be updated. Check access, consent, and any recorded years.": "No se puede actualizar este registro. Comprueba el acceso, los permisos y los años registrados.",
      "Family dates saved.": "Se guardaron las fechas familiares.",
      "Enter a milestone title and valid date.": "Introduce un título para el acontecimiento y una fecha válida.",
      "Both members must share milestones, and you must be a tree owner or admin.": "Ambos miembros deben compartir acontecimientos y debes ser propietario o administrador del árbol.",
      "Relationship milestone added.": "Se añadió el acontecimiento de relación.",
    },
    treeDateFields: {
      "My Family Dates & Sharing": "Mis fechas familiares y uso compartido",
      "Your birthday appears on your calendar. Choose whether to share it with tree members and whether they can see the year. A birth year alone cannot appear on the calendar. Anniversaries and relationship milestones require both connected people to share and belong to the same tree.": "Tu cumpleaños aparece en tu calendario. Elige si quieres compartirlo con los miembros del árbol y si pueden ver el año. El año de nacimiento por sí solo no puede aparecer en el calendario. Para compartir aniversarios y acontecimientos de relación, ambas personas deben estar conectadas, compartir sus fechas y pertenecer al mismo árbol.",
      "Save My Dates": "Guardar mis fechas",
      "Full Birthday": "Cumpleaños completo",
      "Birth Year Only": "Solo el año de nacimiento",
      "Memorial Date": "Fecha de homenaje",
      "Share Birthday": "Compartir cumpleaños",
      "Birthday visibility for family": "Visibilidad del cumpleaños para la familia",
      "Month and day only": "Solo mes y día",
      "Full birth date": "Fecha de nacimiento completa",
      "Share Anniversary": "Compartir aniversario",
      "Share Memorial Date": "Compartir fecha de homenaje",
      "Share Relationship Milestones": "Compartir acontecimientos de relación",
      "Birthday": "Cumpleaños",
      "Expected Birth Date": "Fecha prevista de nacimiento",
      "Anniversary Date": "Fecha del aniversario",
      "Save Changes": "Guardar cambios",
      "Add Relationship Milestone": "Añadir acontecimiento de relación",
      "Milestone": "Acontecimiento",
      "Date": "Fecha",
      "Repeat yearly": "Repetir cada año",
    },
  },
};
