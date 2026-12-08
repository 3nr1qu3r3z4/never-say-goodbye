import type { Language } from "@/lib/language";

type Messages = {
  deploymentTitle: string; deploymentDescription: string; realAccounts: string; rollout: string;
  enabled: string; disabled: string; rolloutExplanation: string; migrationRecords: string;
  installed: string; missing: string; migrationExplanation: string; create: string;
  manageMoments: string; recipientInbox: string; installMigrations: string;
};

export const cannotOpenUntilAdminMessages: Record<Language, Messages> = {
  en: {
    deploymentTitle: "Cannot Open Until™ Deployment Status",
    deploymentDescription: "Internal Cannot Open Until™ diagnostics for the founder.",
    realAccounts: "This environment uses real accounts and saves real Moments.",
    rollout: "Public rollout", enabled: "enabled", disabled: "disabled",
    rolloutExplanation: "Recipients and claimants must be allowlisted while public access is disabled.",
    migrationRecords: "Database migration records", installed: "Installed", missing: "Missing",
    migrationExplanation: "Status reflects the migration records in the database used by this application.",
    create: "Create a Moment", manageMoments: "Manage Moments", recipientInbox: "Recipient inbox",
    installMigrations: "Install the missing migrations before using Cannot Open Until™.",
  },
  es: {
    deploymentTitle: "Estado de implementación de Cannot Open Until™",
    deploymentDescription: "Diagnóstico interno de Cannot Open Until™ para la fundación.",
    realAccounts: "Este entorno utiliza cuentas reales y guarda momentos reales.",
    rollout: "Lanzamiento público", enabled: "activado", disabled: "desactivado",
    rolloutExplanation: "Los destinatarios y quienes reclamen deben estar en la lista de acceso mientras el acceso público esté desactivado.",
    migrationRecords: "Registros de migración de la base de datos", installed: "Instalada", missing: "Faltante",
    migrationExplanation: "El estado refleja los registros de migración de la base de datos utilizada por esta aplicación.",
    create: "Crear un momento", manageMoments: "Administrar momentos", recipientInbox: "Bandeja de destinatarios",
    installMigrations: "Instala las migraciones faltantes antes de usar Cannot Open Until™.",
  },
};
