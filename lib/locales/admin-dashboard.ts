import type { Language } from "@/lib/language";

type Messages = {
  title: string; back: string; intro: string; provisioning: string; diagnostics: string; overview: string;
  accounts: string; profiles: string; firstMoments: string; connections: string; photos: string; overviewHelp: string;
  billing: string; checkout: string; enabled: string; disabled: string; forever: string; subscriptions: string;
  orders: string; billingHelp: string; signups: string; noSignups: string; name: string; email: string;
  joinDate: string; profile: string; complete: string; incomplete: string; activity: string; future: string;
  placeholders: string; treeMembers: string; drafts: string; moments: string; requests: string; activityHelp: string;
};

export const adminDashboardMessages: Record<Language, Messages> = {
  en: {
    title: "Admin Dashboard", back: "← My Legacy", intro: "Platform health and founder controls.",
    provisioning: "Legacy Forever Provisioning", diagnostics: "Cannot Open Until™ Diagnostics", overview: "Founder Overview", accounts: "Accounts Created",
    profiles: "Profiles Completed", firstMoments: "First Moments Created", connections: "Connected Lives Established",
    photos: "Current Profile Photos", overviewHelp: "Current accounts and profiles are counted. A completed profile has a photo and a non-empty bio. First Moments counts members with at least one published Moment; established connections are accepted connections.",
    billing: "Billing Status", checkout: "Checkout Status", enabled: "Enabled", disabled: "Disabled",
    forever: "Legacy Forever Accounts", subscriptions: "Active Subscriptions", orders: "Pending Orders",
    billingHelp: "Checkout status reflects the configured switch, not a payment test. Active subscriptions exclude past-due subscriptions; pending orders include all purchase types.",
    signups: "Recent Signups", noSignups: "No registered users yet.", name: "Name", email: "Email", joinDate: "Join Date (UTC)",
    profile: "Profile", complete: "Complete", incomplete: "Incomplete", activity: "Platform Activity",
    future: "Future Moment Makers", placeholders: "Family Placeholders", treeMembers: "Legacy Tree Memberships",
    drafts: "Draft Moments", moments: "Published Moments", requests: "Pending Connection Requests",
    activityHelp: "Published Moments and Future Moment Makers include archived records.",
  },
  es: {
    title: "Panel de administración", back: "← Mi legado", intro: "Estado de la plataforma y controles de la fundación.",
    provisioning: "Asignación de Legacy Forever", diagnostics: "Diagnóstico de Cannot Open Until™", overview: "Resumen de la fundación", accounts: "Cuentas creadas",
    profiles: "Perfiles completados", firstMoments: "Primeros momentos creados", connections: "Connected Lives establecidas",
    photos: "Fotos de perfil actuales", overviewHelp: "Se cuentan las cuentas y los perfiles actuales. Un perfil completo tiene una foto y una biografía no vacía. Los primeros momentos cuentan a los miembros con al menos un momento publicado; las conexiones establecidas son las aceptadas.",
    billing: "Estado de facturación", checkout: "Estado de compras", enabled: "Activadas", disabled: "Desactivadas",
    forever: "Cuentas Legacy Forever", subscriptions: "Suscripciones activas", orders: "Pedidos pendientes",
    billingHelp: "El estado de compras refleja la configuración, no una prueba de pago. Las suscripciones activas excluyen las que tienen pagos vencidos; los pedidos pendientes incluyen todos los tipos de compra.",
    signups: "Registros recientes", noSignups: "Aún no hay usuarios registrados.", name: "Nombre", email: "Correo electrónico", joinDate: "Fecha de registro (UTC)",
    profile: "Perfil", complete: "Completo", incomplete: "Incompleto", activity: "Actividad de la plataforma",
    future: "Future Moment Makers", placeholders: "Family Placeholders", treeMembers: "Membresías de Legacy Tree",
    drafts: "Borradores de momentos", moments: "Momentos publicados", requests: "Solicitudes de conexión pendientes",
    activityHelp: "Los momentos publicados y Future Moment Makers incluyen registros archivados.",
  },
};
