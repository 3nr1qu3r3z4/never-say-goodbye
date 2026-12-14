import type { Language } from "@/lib/language";

type Messages = {
  title: string; back: string; intro: string; provisioning: string; refresh: string; overview: string;
  accounts: string; sessions: string; sessionHelp: string; visitors: string; visitorHelp: string;
  analyticsDisabled: string; analyticsMisconfigured: string; totalAccounts: string; totalHelp: string;
  deleted: string; deletedHelp: string; signupHelp: string; signupEarlier: string; periodHelp: string;
  today: string; week: string; month: string; period: string; unavailable: string;
  billing: string; checkout: string; enabled: string; disabled: string; forever: string; subscriptions: string;
  orders: string; billingHelp: string; signups: string; noSignups: string; name: string; email: string;
  joinDate: string; profile: string; complete: string; incomplete: string;
  support: string; received: string; open: string; resolved: string; complaints: string; supportHelp: string;
};

export const adminDashboardMessages: Record<Language, Messages> = {
  en: {
    title: "Admin Dashboard", back: "← My Legacy", intro: "Platform health and founder controls.",
    provisioning: "Legacy Forever Provisioning", refresh: "Refresh", overview: "Founder Overview",
    accounts: "Accounts Created", sessions: "Active Sessions Now", sessionHelp: "Unique users with a live session.",
    visitors: "Unique Site Visitors", visitorHelp: "Visitor tracking may not cover the entire selected period.",
    analyticsDisabled: "Visitor analytics is disabled.", analyticsMisconfigured: "Visitor analytics is unavailable: retention is not configured.",
    totalAccounts: "Total Accounts", totalHelp: "Current accounts.", deleted: "Accounts Deleted",
    deletedHelp: "Completed self-service deletions recorded by the deletion workflow.",
    signupHelp: "Anonymous counting began", signupEarlier: "Earlier signups are not included.", periodHelp: "Calendar periods use UTC; weeks start Monday. Counts run through today.",
    today: "Today", week: "This Week", month: "This Month", period: "Time period", unavailable: "Unavailable",
    billing: "Billing Status", checkout: "Checkout Status", enabled: "Enabled", disabled: "Disabled",
    forever: "Legacy Forever Accounts", subscriptions: "Active Subscriptions", orders: "Pending Orders",
    billingHelp: "Checkout status reflects the configured switch, not a payment test. Active subscriptions exclude past-due subscriptions; pending orders include all purchase types.",
    signups: "Recent Signups", noSignups: "No registered users yet.", name: "Name", email: "Email", joinDate: "Join Date (UTC)",
    profile: "Profile", complete: "Complete", incomplete: "Incomplete",
    support: "Service & Complaint Requests", received: "Total Received", open: "Open", resolved: "Resolved", complaints: "Complaints",
    supportHelp: "Requests are currently handled by email and are not tracked in the dashboard.",
  },
  es: {
    title: "Panel de administración", back: "← Mi legado", intro: "Estado de la plataforma y controles de la fundación.",
    provisioning: "Asignación de Legacy Forever", refresh: "Actualizar", overview: "Resumen de la fundación",
    accounts: "Cuentas creadas", sessions: "Sesiones activas ahora", sessionHelp: "Usuarios únicos con una sesión vigente.",
    visitors: "Visitantes únicos", visitorHelp: "El seguimiento de visitantes podría no cubrir todo el período seleccionado.",
    analyticsDisabled: "Las estadísticas de visitantes están desactivadas.", analyticsMisconfigured: "Las estadísticas de visitantes no están disponibles: la retención no está configurada.",
    totalAccounts: "Total de cuentas", totalHelp: "Cuentas actuales.", deleted: "Cuentas eliminadas",
    deletedHelp: "Eliminaciones de autoservicio completadas y registradas por el sistema.",
    signupHelp: "El conteo anónimo comenzó", signupEarlier: "No se incluyen los registros anteriores.", periodHelp: "Los períodos del calendario usan UTC; las semanas comienzan el lunes. Los conteos incluyen hasta hoy.",
    today: "Hoy", week: "Esta semana", month: "Este mes", period: "Período", unavailable: "No disponible",
    billing: "Estado de facturación", checkout: "Estado de compras", enabled: "Activadas", disabled: "Desactivadas",
    forever: "Cuentas Legacy Forever", subscriptions: "Suscripciones activas", orders: "Pedidos pendientes",
    billingHelp: "El estado de compras refleja la configuración, no una prueba de pago. Las suscripciones activas excluyen las que tienen pagos vencidos; los pedidos pendientes incluyen todos los tipos de compra.",
    signups: "Registros recientes", noSignups: "Aún no hay usuarios registrados.", name: "Nombre", email: "Correo electrónico", joinDate: "Fecha de registro (UTC)",
    profile: "Perfil", complete: "Completo", incomplete: "Incompleto",
    support: "Solicitudes de servicio y quejas", received: "Total recibidas", open: "Abiertas", resolved: "Resueltas", complaints: "Quejas",
    supportHelp: "Actualmente las solicitudes se atienden por correo electrónico y no se registran en el panel.",
  },
};
