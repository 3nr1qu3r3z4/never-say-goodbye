import type { Language } from "@/lib/language";

type SearchMessages = {
  heading: string;
  search: string;
  nameRequired: string;
  invalidYear: string;
  searching: string;
  optionalFilters: string;
  birthYear: string;
  yearExample: string;
  birthLocation: string;
  homeLocation: string;
  cityOrRegion: string;
  resultsFor: (name: string) => string;
  people: string;
  momentMaker: string;
  viewProfile: string;
  sharedMoments: string;
  legacyTrees: string;
  futureMakers: string;
  drafts: string;
  noResults: string;
  metadataTitle: string;
  metadataDescription: string;
};

export const searchMessages: Record<Language, SearchMessages> = {
  en: {
    heading: "Search Legacy", search: "Search", nameRequired: "Enter a name to search.", invalidYear: "Enter a valid year.", searching: "Searching…",
    optionalFilters: "Optional filters", birthYear: "Birth Year", yearExample: "e.g. 1955",
    birthLocation: "Birth Location", homeLocation: "Home Location", cityOrRegion: "City or region",
    resultsFor: (name) => `Search results for “${name}”`, people: "People", momentMaker: "Moment Maker",
    viewProfile: "View Profile →", sharedMoments: "Shared Moments", legacyTrees: "Legacy Trees™",
    futureMakers: "Future Moment Makers™", drafts: "Drafts", noResults: "No results found.",
    metadataTitle: "Search Legacy | Never Say Goodbye", metadataDescription: "Search your Never Say Goodbye legacy.",
  },
  es: {
    heading: "Buscar legados", search: "Buscar", nameRequired: "Introduce un nombre para buscar.", invalidYear: "Introduce un año válido.", searching: "Buscando…",
    optionalFilters: "Filtros opcionales", birthYear: "Año de nacimiento", yearExample: "Por ejemplo, 1955",
    birthLocation: "Lugar de nacimiento", homeLocation: "Lugar de residencia", cityOrRegion: "Ciudad o región",
    resultsFor: (name) => `Resultados de búsqueda para “${name}”`, people: "Personas",
    momentMaker: "Creador de momentos", viewProfile: "Ver perfil →", sharedMoments: "Momentos compartidos",
    legacyTrees: "Legacy Trees™", futureMakers: "Future Moment Makers™", drafts: "Borradores",
    noResults: "No se encontraron resultados.",
    metadataTitle: "Buscar legados | Never Say Goodbye", metadataDescription: "Busca en tu legado de Never Say Goodbye.",
  },
};
