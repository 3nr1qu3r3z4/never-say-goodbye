import type { Language } from "@/lib/language";

type Messages = {
  example: string; subtitle: string; back: string; awaiting: string; reservedBy: string;
  connectedThrough: string; father: string; reservedMoments: string; firstOpens: string; date: string;
  held: string; waiting: string; description: string; connection: string;
  metadataTitle: string; metadataDescription: string;
};

export const futureExampleMessages: Record<Language, Messages> = {
  en: {
    example: "Fictional example profile", subtitle: "A place reserved for a moment still to come",
    back: "Return to John's showcase", awaiting: "Awaiting Claim", reservedBy: "Reserved By",
    connectedThrough: "Connected Through", father: "Father", reservedMoments: "Reserved Moments",
    firstOpens: "First Moment Opens", date: "June 12, 2041", held: "A place held for you",
    waiting: "A moment is waiting for you.",
    description: "A Future Moment Maker™ reserves a place for someone whose story is still unfolding. You can add one to a Legacy Tree™ or create one while publishing a Future Moment Maker™ moment.",
    connection: "Connection Beyond Goodbye",
    metadataTitle: "Future Moment Maker™ | Never Say Goodbye",
    metadataDescription: "Explore Debbie Doe's fictional Future Moment Maker™ example.",
  },
  es: {
    example: "Perfil de ejemplo ficticio", subtitle: "Un lugar reservado para un momento que aún está por llegar",
    back: "Volver al perfil de muestra de John", awaiting: "Esperando ser reclamado", reservedBy: "Reservado por",
    connectedThrough: "Conexión", father: "Padre", reservedMoments: "Momentos reservados",
    firstOpens: "Se abre el primer momento", date: "12 de junio de 2041", held: "Un lugar reservado para ti",
    waiting: "Hay un momento esperándote.",
    description: "Un Future Moment Maker™ reserva un lugar para alguien cuya historia aún se está desarrollando. Puedes agregar uno a un Legacy Tree™ o crearlo al publicar un momento de Future Moment Maker™.",
    connection: "Conexión más allá de la despedida",
    metadataTitle: "Future Moment Maker™ | Never Say Goodbye",
    metadataDescription: "Descubre el ejemplo ficticio de Future Moment Maker™ de Debbie Doe.",
  },
};
