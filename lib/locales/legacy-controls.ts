import type { Language } from "@/lib/language";

type Messages = {
  myLegacy: string; eyebrow: string; intro: string; savedToAccount: string; saved: string; invalidSettings: string;
  startHeading: string; startIntro: string; startLabel: string; startUnavailable: string;
  discoverQuestion: string; discoverHeading: string; discoverIntro: string; visibility: string;
  privateLabel: string; privateDescription: string; searchableLabel: string; searchableDescription: string;
  publicLabel: string; publicDescription: string; featureTitle: string; featureDescription: string;
  accessQuestion: string; accessHeading: string; accessIntro: string; photo: string; bio: string;
  birthplace: string; location: string; sharedMoments: string; personalMoments: string;
  accessRequest: string; accessRequestDescription: string;
  contributeQuestion: string; contributeHeading: string; contributeIntro: string; treeQuestion: string;
  onlyMe: string; onlyMeDescription: string; approved: string; approvedDescription: string;
  connectedDescription: string; familyContributions: string; connectedContributions: string;
  requireApproval: string; mergeHeading: string; mergeDescription: string; mergeButton: string;
  saveButton: string; previewHeading: string; previewDescription: string; previewButton: string;
};

export const legacyControlsMessages: Record<Language, Messages> = {
  en: {
    myLegacy: "My Legacy", eyebrow: "Your story, your choices",
    intro: "Shape what you share and who helps your family story grow.",
    savedToAccount: "Your visibility and contribution choices are saved to your Moment Maker account.",
    saved: "Legacy Controls™ saved successfully.", invalidSettings: "Choose valid Legacy Controls settings.", startHeading: "Default Start Page",
    startIntro: "Choose where you go after signing in. This does not change who can see your content.",
    startLabel: "Start page", startUnavailable: "Moments for Us™ is not available yet. Until it is available, that choice opens My Legacy™.",
    discoverQuestion: "Can people find me?", discoverHeading: "👁 Discoverability",
    discoverIntro: "Control whether other people can find your Moment Maker profile.", visibility: "Profile Visibility",
    privateLabel: "Private", privateDescription: "Only approved connections can find me.",
    searchableLabel: "Searchable Only", searchableDescription: "People may find my profile, but access to my content depends on my visibility settings.",
    publicLabel: "Public", publicDescription: "People may find my profile and view content I have chosen to make public.",
    featureTitle: "Feature my profile in This Week's Moment Makers™", featureDescription: "Allow my profile to appear in featured Moment Maker listings throughout the platform.",
    accessQuestion: "What can people see?", accessHeading: "🔓 Public Access", accessIntro: "Choose what visitors can see after finding your profile.",
    photo: "Profile Photo", bio: "Bio", birthplace: "Show Birthplace", location: "Show Current Location",
    sharedMoments: "Shared Moments", personalMoments: "Personal Moments",
    accessRequest: "Allow visitors to request access to private moments", accessRequestDescription: "Visitors may request permission to view moments that are not publicly visible.",
    contributeQuestion: "Who can contribute?", contributeHeading: "🌳 Family & Contributors",
    contributeIntro: "Control who helps build and manage your story.", treeQuestion: "Who can make changes to my Legacy Tree™?",
    onlyMe: "Only Me", onlyMeDescription: "Only you may modify your Legacy Tree™. Family members and Connected Lives™ may still submit relationship requests and explain how they are related, but those requests will remain pending until you approve them. No one will be added to your Legacy Tree™ automatically.",
    approved: "Approved Contributors", approvedDescription: "Approved contributors may help manage and update your Legacy Tree™.",
    connectedDescription: "Connected Lives™ may help manage and update your Legacy Tree™.",
    familyContributions: "Allow family members to contribute moments", connectedContributions: "Allow Connected Lives™ to contribute moments",
    requireApproval: "Require approval before moments are added", mergeHeading: "🤝 Merge Moment Makers™",
    mergeDescription: "A future option to combine two Moment Makers into a shared Legacy Tree™. This feature is not available yet.",
    mergeButton: "Merge Legacy Trees", saveButton: "Save Legacy Controls™", previewHeading: "👁 Preview My Public Profile",
    previewDescription: "See your profile exactly as visitors will see it.", previewButton: "Preview My Profile",
  },
  es: {
    myLegacy: "Mi legado", eyebrow: "Tu historia, tus decisiones",
    intro: "Decide qué compartes y quién ayuda a que crezca la historia de tu familia.",
    savedToAccount: "Tus opciones de visibilidad y contribución se guardan en tu cuenta de Moment Maker.",
    saved: "Legacy Controls™ se guardó correctamente.", invalidSettings: "Elige opciones válidas para Legacy Controls™.", startHeading: "Página de inicio predeterminada",
    startIntro: "Elige a dónde ir después de iniciar sesión. Esto no cambia quién puede ver tu contenido.",
    startLabel: "Página de inicio", startUnavailable: "Moments for Us™ aún no está disponible. Hasta que lo esté, esta opción abre My Legacy™.",
    discoverQuestion: "¿Pueden encontrarme otras personas?", discoverHeading: "👁 Visibilidad en búsquedas",
    discoverIntro: "Controla si otras personas pueden encontrar tu perfil de Moment Maker.", visibility: "Visibilidad del perfil",
    privateLabel: "Privado", privateDescription: "Solo las conexiones aprobadas pueden encontrarme.",
    searchableLabel: "Solo visible en búsquedas", searchableDescription: "Otras personas pueden encontrar mi perfil, pero el acceso a mi contenido depende de mi configuración de visibilidad.",
    publicLabel: "Público", publicDescription: "Otras personas pueden encontrar mi perfil y ver el contenido que he decidido hacer público.",
    featureTitle: "Destacar mi perfil en This Week's Moment Makers™", featureDescription: "Permite que mi perfil aparezca en las listas de Moment Makers destacados de la plataforma.",
    accessQuestion: "¿Qué pueden ver otras personas?", accessHeading: "🔓 Acceso público", accessIntro: "Elige qué pueden ver los visitantes después de encontrar tu perfil.",
    photo: "Foto de perfil", bio: "Biografía", birthplace: "Mostrar lugar de nacimiento", location: "Mostrar ubicación actual",
    sharedMoments: "Momentos compartidos", personalMoments: "Momentos personales",
    accessRequest: "Permitir que los visitantes soliciten acceso a momentos privados", accessRequestDescription: "Los visitantes pueden solicitar permiso para ver momentos que no son públicos.",
    contributeQuestion: "¿Quién puede contribuir?", contributeHeading: "🌳 Familia y colaboradores",
    contributeIntro: "Controla quién ayuda a crear y administrar tu historia.", treeQuestion: "¿Quién puede modificar mi Legacy Tree™?",
    onlyMe: "Solo yo", onlyMeDescription: "Solo tú puedes modificar tu Legacy Tree™. Los familiares y las personas de Connected Lives™ aún pueden enviar solicitudes de parentesco y explicar su relación contigo, pero esas solicitudes permanecerán pendientes hasta que las apruebes. Nadie se añadirá automáticamente a tu Legacy Tree™.",
    approved: "Colaboradores aprobados", approvedDescription: "Los colaboradores aprobados pueden ayudar a administrar y actualizar tu Legacy Tree™.",
    connectedDescription: "Las personas de Connected Lives™ pueden ayudar a administrar y actualizar tu Legacy Tree™.",
    familyContributions: "Permitir que familiares aporten momentos", connectedContributions: "Permitir que las personas de Connected Lives™ aporten momentos",
    requireApproval: "Exigir aprobación antes de añadir momentos", mergeHeading: "🤝 Unir Moment Makers™",
    mergeDescription: "En el futuro podrás combinar dos Moment Makers en un Legacy Tree™ compartido. Esta función aún no está disponible.",
    mergeButton: "Unir dos Legacy Tree", saveButton: "Guardar Legacy Controls™", previewHeading: "👁 Vista previa de mi perfil público",
    previewDescription: "Mira tu perfil tal como lo verán los visitantes.", previewButton: "Ver vista previa de mi perfil",
  },
};
