import type { Language } from "@/lib/language";
import type { MomentKind } from "@/lib/moment-types";

type Messages = {
  description: string; intro: string; relationship: string; status: string; awaiting: string; claimed: string;
  archived: string; created: string; tree: string; unavailable: string; related: string; empty: string;
  tags: string; updated: string; dateUnavailable: string; edit: string; kinds: Record<MomentKind, string>;
};

export const futureRecordMessages: Record<Language, Messages> = {
  en: {
    description: "View a Future Moment Maker™ and related Moments.", intro: "A place reserved for a story still to come.",
    relationship: "Relationship", status: "Status", awaiting: "Awaiting Claim", claimed: "Claimed", archived: "Archived",
    created: "Created", tree: "Related Family Tree", unavailable: "Not available", related: "Related Legacy Moments",
    empty: "No legacy moments are associated with this record yet.", tags: "Tags", updated: "Last updated", dateUnavailable: "Date unavailable", edit: "Edit Moment",
    kinds: { shared: "shared", personal: "personal", "cannot-open-until": "cannot open until", "future-moment-maker": "future moment maker" },
  },
  es: {
    description: "Consulta un Future Moment Maker™ y sus momentos relacionados.", intro: "Un lugar reservado para una historia que aún está por venir.",
    relationship: "Relación", status: "Estado", awaiting: "Esperando ser reclamado", claimed: "Reclamado", archived: "Archivado",
    created: "Creado", tree: "Árbol familiar relacionado", unavailable: "No disponible", related: "Momentos de legado relacionados",
    empty: "Aún no hay momentos de legado asociados con este registro.", tags: "Etiquetas", updated: "Última actualización", dateUnavailable: "Fecha no disponible", edit: "Editar momento",
    kinds: { shared: "compartido", personal: "personal", "cannot-open-until": "Cannot Open Until™", "future-moment-maker": "Future Moment Maker™" },
  },
};
