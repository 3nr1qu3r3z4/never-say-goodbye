import type { Language } from "@/lib/language";

type Messages = {
  pending: string; find: string; connected: string; sent: string; sentMessage: string;
  received: string; sending: string; add: string;
  notFound: string; ownProfile: string; unavailable: string; alreadyConnected: string;
  alreadyReceived: string; sendFailed: string;
  metadataTitle: string; metadataDescription: string; eyebrow: string; title: string; connectionRequest: string;
  requestFrom: (name: string) => string; requestBody: (name: string) => string; pageIntro: string;
  futureHeading: string; futureDescription: string; futureMaker: string; awaitingClaim: string; claimed: string;
  viewRecord: string; futureEmpty: string; notificationsHeading: string; notificationRequest: (name: string) => string;
  notificationRequestUnknown: string; notificationAccepted: (name: string) => string; notificationAcceptedUnknown: string;
  notificationDeclined: string; notificationRequestType: string; notificationAcceptedType: string; notificationDeclinedType: string;
  notificationsEmpty: string; relationshipActivityEmpty: string; requestsSent: string; requestSent: string;
  noSentRequests: string; pastRequests: string; requestDeclined: string; incomingCount: (count: number) => string;
  directoryTitle: string; totalConnected: string; familyMembers: string; friends: string; relationshipCategories: string;
  noConnectionsIntro: string; searchConnections: string; searchPlaceholder: string; relationship: string;
  allConnections: string; family: string; personTag: string; allTags: string; veteranConnections: string;
  sortBy: string; alphabeticalAz: string; alphabeticalZa: string; recentlyAdded: string; oldestConnection: string;
  groupByRelationship: string; connectionCount: (count: number) => string; withinGroups: string;
  allConnectionsHeading: string; connectionView: string; grid: string; list: string; connectedDate: (date: string) => string;
  dateUnavailable: string; viewProfile: string; momentMaker: string; birthYear: string; tags: string;
  noFilterMatches: string; editRelationship: string; howKnow: string; bothCanEdit: string; saving: string;
  saveRelationship: string; removeConnection: string; removeConnectionTitle: string; removeConnectionDescription: string;
  cancel: string; removing: string; confirm: string; accept: string; decline: string; relationshipUpdated: string;
  validRelationship: string; relationshipUnavailable: string; validResponse: string; chooseRelationship: string;
  responseFailed: string; refreshResponse: string;
  requestUnavailable: string; requestAccepted: string; requestDeclinedResponse: string; acceptedMessage: (name: string) => string; declinedMessage: string;
  connectionRemoved: string; validConnection: string; connectionRemoveUnavailable: string; noTags: string;
  addSharedTag: string; tagPlaceholder: string; adding: string; addTag: string; manageSharedTags: string;
  sharedTagDescription: string; tagsAbout: (name: string) => string; tagsAboutYou: string; removeTag: (name: string) => string;
  tagLength: string; tagRequired: string; tagOrPersonUnavailable: string; duplicateTag: string; tagAdded: string;
  validTag: string; tagUnavailable: string; tagRemoved: string; relationshipLabels: Record<string, string>;
};

export const connectedLivesLinkMessages: Record<Language, Messages> = {
  en: {
    pending: "Pending Connection Requests", find: "Find A Moment Maker",
    connected: "❤️ Connected", sent: "❤️ Request Sent", sentMessage: "Connected Lives™ request sent.",
    received: "❤️ Request Received · Review", sending: "Sending Request…", add: "❤️ Add To Connected Lives™",
    notFound: "This Moment Maker profile could not be found.",
    ownProfile: "You cannot add your own profile to Connected Lives™.",
    unavailable: "This Moment Maker is not available for a connection request.",
    alreadyConnected: "You are already connected.",
    alreadyReceived: "This Moment Maker has already sent you a request.",
    sendFailed: "Your request could not be sent. Please try again.",
    metadataTitle: "Connected Lives™ | Never Say Goodbye", metadataDescription: "Manage your meaningful Moment Maker connections.",
    eyebrow: "Meaningful relationships", title: "Connected Lives™", connectionRequest: "Connection request",
    requestFrom: (name) => `Connection request from ${name}.`, requestBody: (name) => `${name} would like to connect with you.`,
    pageIntro: "Explore the people and families connected to your life. Connected Lives™ and Legacy Trees™ work together but are managed separately; connecting does not automatically add someone to your tree.",
    futureHeading: "Future Moment Makers™", futureDescription: "People whose stories are still unfolding, separate from your accepted connections.",
    futureMaker: "Future Moment Maker™", awaitingClaim: "Awaiting Claim", claimed: "Claimed", viewRecord: "View Record",
    futureEmpty: "Future Moment Makers™ you create will appear here.", notificationsHeading: "Lives Notifications",
    notificationRequest: (name) => `${name} would like to connect with you.`, notificationRequestUnknown: "You have a new connection request.",
    notificationAccepted: (name) => `You are now connected with ${name}.`, notificationAcceptedUnknown: "A connection request was accepted.",
    notificationDeclined: "Connection request declined.", notificationRequestType: "Connection request",
    notificationAcceptedType: "Connection accepted", notificationDeclinedType: "Connection declined",
    notificationsEmpty: "Relationship activity will appear here.", relationshipActivityEmpty: "You do not have any requests to review.",
    requestsSent: "Requests Sent", requestSent: "Request Sent", noSentRequests: "You have not sent any pending requests.",
    pastRequests: "Past Requests", requestDeclined: "Request declined",
    incomingCount: (count) => `${count} pending connection ${count === 1 ? "request" : "requests"}`,
    directoryTitle: "Connected Lives Directory", totalConnected: "Total Connected Lives", familyMembers: "Family Members",
    friends: "Friends", relationshipCategories: "Relationship Categories",
    noConnectionsIntro: "Your legacy grows through the people you connect with. Start building your Connected Lives network today.",
    searchConnections: "Search connections", searchPlaceholder: "Name or tag", relationship: "Relationship",
    allConnections: "All Connections", family: "Family", personTag: "Person tag", allTags: "All Tags",
    veteranConnections: "Veteran Connections", sortBy: "Sort by", alphabeticalAz: "Alphabetical A–Z",
    alphabeticalZa: "Alphabetical Z–A", recentlyAdded: "Most Recently Added", oldestConnection: "Oldest Connection",
    groupByRelationship: "Group by relationship", connectionCount: (count) => `${count} ${count === 1 ? "connection" : "connections"} shown.`,
    withinGroups: "Sorting applies within each relationship group.", allConnectionsHeading: "All Connections",
    connectionView: "Connection view", grid: "Grid", list: "List",
    connectedDate: (date) => `Connected ${date}`, dateUnavailable: "Connected Date Unavailable", viewProfile: "View Profile",
    momentMaker: "Moment Maker™", birthYear: "Birth year", tags: "Tags", noFilterMatches: "No connections match these filters.",
    editRelationship: "Edit relationship", howKnow: "How do you know this person?", bothCanEdit: "Both people can edit this relationship.",
    saving: "Saving…", saveRelationship: "Save relationship", removeConnection: "Remove Connection",
    removeConnectionTitle: "Remove Connection?", removeConnectionDescription: "Existing memories and accounts will remain preserved. Only the Connected Lives™ relationship will be removed. Access to Shared Moments™ still depends on their sharing permissions.",
    cancel: "Cancel", removing: "Removing…", confirm: "Confirm", accept: "Accept", decline: "Decline",
    relationshipUpdated: "Relationship updated.", validRelationship: "Choose a valid relationship type.",
    relationshipUnavailable: "This connection is no longer available to update.", validResponse: "Choose a valid response to this connection request.",
    chooseRelationship: "Choose how you know this person.", requestUnavailable: "This request is no longer available to respond to.",
    responseFailed: "We could not confirm your response. Refresh to check whether the request was accepted before trying again.",
    refreshResponse: "Refresh",
    requestAccepted: "Connected Lives™ request accepted.", requestDeclinedResponse: "Connected Lives™ request declined.",
    acceptedMessage: (name) => `You are now connected with ${name}.`, declinedMessage: "Connection request declined.",
    connectionRemoved: "Connection removed.", validConnection: "Choose a valid connection.",
    connectionRemoveUnavailable: "This connection is no longer available to remove.", noTags: "No tags yet.",
    addSharedTag: "Add a shared tag", tagPlaceholder: "e.g. Veteran", adding: "Adding…", addTag: "Add Tag",
    manageSharedTags: "Manage Shared Tags", sharedTagDescription: "Both participants can see, add, and remove these tags. Each tag identifies the person it describes.",
    tagsAbout: (name) => `Tags about ${name}`, tagsAboutYou: "Tags about you", removeTag: (name) => `Remove ${name} tag`,
    tagLength: "Enter a tag of up to 60 characters.", tagRequired: "Enter a tag.",
    tagOrPersonUnavailable: "This connection or person is no longer available.",
    duplicateTag: "This person already has that tag on this connection.", tagAdded: "Shared tag added.",
    validTag: "Choose a valid tag.", tagUnavailable: "This tag or connection is no longer available.", tagRemoved: "Shared tag removed.",
    relationshipLabels: {
      family: "Family", parent: "Parent", child: "Child", sibling: "Sibling", spouse_partner: "Spouse/Partner",
      close_friend: "Close Friend", mentor: "Mentor", other: "Other", unclassified: "Unclassified",
    },
  },
  es: {
    pending: "Solicitudes de conexión pendientes", find: "Encontrar un Moment Maker",
    connected: "❤️ Conectados", sent: "❤️ Solicitud enviada", sentMessage: "Se envió la solicitud de Connected Lives™.",
    received: "❤️ Solicitud recibida · Revisar", sending: "Enviando solicitud…", add: "❤️ Añadir a Connected Lives™",
    notFound: "No se encontró este perfil de Moment Maker.",
    ownProfile: "No puedes añadir tu propio perfil a Connected Lives™.",
    unavailable: "Este Moment Maker no está disponible para recibir una solicitud de conexión.",
    alreadyConnected: "Ya están conectados.",
    alreadyReceived: "Este Moment Maker ya te ha enviado una solicitud.",
    sendFailed: "No se pudo enviar tu solicitud. Inténtalo de nuevo.",
    metadataTitle: "Connected Lives™ | Never Say Goodbye", metadataDescription: "Administra tus conexiones significativas con otros Moment Makers.",
    eyebrow: "Relaciones significativas", title: "Connected Lives™", connectionRequest: "Solicitud de conexión",
    requestFrom: (name) => `Solicitud de conexión de ${name}.`, requestBody: (name) => `${name} quiere conectar contigo.`,
    pageIntro: "Explora a las personas y familias conectadas con tu vida. Connected Lives™ y Legacy Trees™ funcionan en conjunto, pero se administran por separado; conectar con alguien no lo añade automáticamente a tu árbol.",
    futureHeading: "Future Moment Makers™", futureDescription: "Personas cuyas historias aún se desarrollan, independientes de tus conexiones aceptadas.",
    futureMaker: "Future Moment Maker™", awaitingClaim: "Pendiente de reclamación", claimed: "Reclamado", viewRecord: "Ver registro",
    futureEmpty: "Aquí aparecerán los Future Moment Makers™ que crees.", notificationsHeading: "Notificaciones de Connected Lives",
    notificationRequest: (name) => `${name} quiere conectar contigo.`, notificationRequestUnknown: "Tienes una nueva solicitud de conexión.",
    notificationAccepted: (name) => `Ahora tienes una conexión con ${name}.`, notificationAcceptedUnknown: "Se aceptó una solicitud de conexión.",
    notificationDeclined: "Se rechazó la solicitud de conexión.", notificationRequestType: "Solicitud de conexión",
    notificationAcceptedType: "Conexión aceptada", notificationDeclinedType: "Conexión rechazada",
    notificationsEmpty: "Aquí aparecerá la actividad de tus relaciones.", relationshipActivityEmpty: "No tienes solicitudes pendientes de revisar.",
    requestsSent: "Solicitudes enviadas", requestSent: "Solicitud enviada", noSentRequests: "No has enviado ninguna solicitud pendiente.",
    pastRequests: "Solicitudes anteriores", requestDeclined: "Solicitud rechazada",
    incomingCount: (count) => `${count} ${count === 1 ? "solicitud de conexión pendiente" : "solicitudes de conexión pendientes"}`,
    directoryTitle: "Directorio de Connected Lives", totalConnected: "Total de conexiones", familyMembers: "Familiares",
    friends: "Amistades", relationshipCategories: "Categorías de relación",
    noConnectionsIntro: "Tu legado crece con las personas con quienes conectas. Empieza hoy a crear tu red de Connected Lives.",
    searchConnections: "Buscar conexiones", searchPlaceholder: "Nombre o etiqueta", relationship: "Relación",
    allConnections: "Todas las conexiones", family: "Familia", personTag: "Etiqueta de persona", allTags: "Todas las etiquetas",
    veteranConnections: "Conexiones de veteranos", sortBy: "Ordenar por", alphabeticalAz: "Alfabético A–Z",
    alphabeticalZa: "Alfabético Z–A", recentlyAdded: "Añadidas más recientemente", oldestConnection: "Conexión más antigua",
    groupByRelationship: "Agrupar por relación", connectionCount: (count) => `Se muestran ${count} ${count === 1 ? "conexión" : "conexiones"}.`,
    withinGroups: "El orden se aplica dentro de cada grupo de relaciones.", allConnectionsHeading: "Todas las conexiones",
    connectionView: "Vista de conexiones", grid: "Cuadrícula", list: "Lista",
    connectedDate: (date) => `Conectados desde el ${date}`, dateUnavailable: "Fecha de conexión no disponible", viewProfile: "Ver perfil",
    momentMaker: "Moment Maker™", birthYear: "Año de nacimiento", tags: "Etiquetas", noFilterMatches: "Ninguna conexión coincide con estos filtros.",
    editRelationship: "Editar relación", howKnow: "¿Qué relación tienes con esta persona?", bothCanEdit: "Ambas personas pueden editar esta relación.",
    saving: "Guardando…", saveRelationship: "Guardar relación", removeConnection: "Eliminar conexión",
    removeConnectionTitle: "¿Eliminar conexión?", removeConnectionDescription: "Los recuerdos y las cuentas existentes se conservarán. Solo se eliminará la relación de Connected Lives™. El acceso a los Shared Moments™ seguirá dependiendo de sus permisos para compartir.",
    cancel: "Cancelar", removing: "Eliminando…", confirm: "Confirmar", accept: "Aceptar", decline: "Rechazar",
    relationshipUpdated: "Se actualizó la relación.", validRelationship: "Elige un tipo de relación válido.",
    relationshipUnavailable: "Esta conexión ya no está disponible para actualizarla.", validResponse: "Elige una respuesta válida a esta solicitud de conexión.",
    chooseRelationship: "Indica qué relación tienes con esta persona.", requestUnavailable: "Esta solicitud ya no está disponible para responder.",
    responseFailed: "No pudimos confirmar tu respuesta. Actualiza la página para comprobar si se aceptó la solicitud antes de volver a intentarlo.",
    refreshResponse: "Actualizar",
    requestAccepted: "Se aceptó la solicitud de Connected Lives™.", requestDeclinedResponse: "Se rechazó la solicitud de Connected Lives™.",
    acceptedMessage: (name) => `Ahora tienes una conexión con ${name}.`, declinedMessage: "Se rechazó la solicitud de conexión.",
    connectionRemoved: "Se eliminó la conexión.", validConnection: "Elige una conexión válida.",
    connectionRemoveUnavailable: "Esta conexión ya no está disponible para eliminarla.", noTags: "Aún no hay etiquetas.",
    addSharedTag: "Añadir una etiqueta compartida", tagPlaceholder: "p. ej., Veterano", adding: "Añadiendo…", addTag: "Añadir etiqueta",
    manageSharedTags: "Administrar etiquetas compartidas", sharedTagDescription: "Ambas personas pueden ver, añadir y quitar estas etiquetas. Cada etiqueta identifica a la persona que describe.",
    tagsAbout: (name) => `Etiquetas sobre ${name}`, tagsAboutYou: "Etiquetas sobre ti", removeTag: (name) => `Quitar la etiqueta ${name}`,
    tagLength: "Introduce una etiqueta de hasta 60 caracteres.", tagRequired: "Escribe una etiqueta.",
    tagOrPersonUnavailable: "Esta conexión o persona ya no está disponible.",
    duplicateTag: "Esta persona ya tiene esa etiqueta en esta conexión.", tagAdded: "Se añadió la etiqueta compartida.",
    validTag: "Elige una etiqueta válida.", tagUnavailable: "Esta etiqueta o conexión ya no está disponible.", tagRemoved: "Se quitó la etiqueta compartida.",
    relationshipLabels: {
      family: "Familia", parent: "Madre o padre", child: "Hijo o hija", sibling: "Hermano o hermana",
      spouse_partner: "Cónyuge o pareja", close_friend: "Amistad cercana", mentor: "Mentor", other: "Otra",
      unclassified: "Sin clasificar",
    },
  },
};

export function connectedLivesRelationshipLabel(type: string | null, language: Language) {
  const messages = connectedLivesLinkMessages[language];
  if (!type) return messages.relationshipLabels.unclassified;
  return messages.relationshipLabels[type] ?? type.replaceAll("_", " ");
}
