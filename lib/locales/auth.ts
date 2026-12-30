import type { Language } from "@/lib/language";

const en = {
    welcome: "Welcome back",
    heading: "Sign in to your story",
    introduction: "Continue building the moments and connections that matter most.",
    username: "Username",
    usernameHint: "You can also sign in with your email address.",
    password: "Password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    signingIn: "Signing in...",
    signIn: "Sign In",
    forgotUsername: "Forgot Username?",
    forgotPassword: "Forgot Password?",
    newUser: "New to Never Say Goodbye?",
    becomeMember: "Become A Moment Maker™",
    errors: {
      birthday: "Enter a valid birthday or leave it blank.",
      name: "Enter a valid first and last name.",
      email: "Enter a valid email address.",
      username: "Choose a username of 3 to 40 letters, numbers, or underscores.",
      password: "Your password must be between 8 and 128 characters.",
      passwordMismatch: "Your passwords do not match. Please try again.",
      displayStyle: "Choose how your profile name should appear.",
      membership: "Only Free Legacy membership is available for new accounts right now.",
      discoverability: "Choose a profile visibility option.",
      agreements: "Please accept both agreements to continue.",
      displayName: "Enter a valid profile display name.",
      existingEmail: "An account with that email already exists. Try signing in.",
      duplicate: "That email address or username is already in use.",
      loginMissing: "Enter your username or email and password.",
      loginIncorrect: "The username, email, or password is not correct.",
      loginFailed: "We could not sign you in. Please try again later.",
      signupFailed: "We could not complete your registration. Please try signing in before registering again.",
      signupSessionFailed: "Your account was created, but we could not sign you in. Please sign in.",
    },
  };

type AuthMessages = {
  [K in keyof typeof en]: K extends "errors"
    ? Record<keyof typeof en.errors, string>
    : string;
};

export const authMessages: Record<Language, AuthMessages> = {
  en,
  es: {
    welcome: "Te damos la bienvenida de nuevo",
    heading: "Inicia sesión en tu historia",
    introduction: "Sigue creando los momentos y las conexiones que más importan.",
    username: "Nombre de usuario",
    usernameHint: "También puedes iniciar sesión con tu correo electrónico.",
    password: "Contraseña", // NOSONAR - UI label, not a credential or secret.
    showPassword: "Mostrar contraseña",
    hidePassword: "Ocultar contraseña",
    signingIn: "Iniciando sesión...",
    signIn: "Iniciar sesión",
    forgotUsername: "¿Olvidaste tu nombre de usuario?",
    forgotPassword: "¿Olvidaste tu contraseña?",
    newUser: "¿Eres nuevo en Never Say Goodbye?",
    becomeMember: "Conviértete en Moment Maker™",
    errors: {
      birthday: "Introduce una fecha de nacimiento válida o deja el campo vacío.",
      name: "Introduce un nombre y un apellido válidos.",
      email: "Introduce una dirección de correo electrónico válida.",
      username: "Elige un nombre de usuario de 3 a 40 letras, números o guiones bajos.",
      password: "Tu contraseña debe tener entre 8 y 128 caracteres.",
      passwordMismatch: "Las contraseñas no coinciden. Inténtalo de nuevo.",
      displayStyle: "Elige cómo debe aparecer tu nombre de perfil.",
      membership: "Por ahora, solo la membresía Free Legacy está disponible para cuentas nuevas.",
      discoverability: "Elige una opción de visibilidad del perfil.",
      agreements: "Acepta ambos acuerdos para continuar.",
      displayName: "Introduce un nombre de perfil válido.",
      existingEmail: "Ya existe una cuenta con ese correo electrónico. Intenta iniciar sesión.",
      duplicate: "Ese correo electrónico o nombre de usuario ya está en uso.",
      loginMissing: "Introduce tu nombre de usuario o correo electrónico y tu contraseña.",
      loginIncorrect: "El nombre de usuario, correo electrónico o contraseña no es correcto.",
      loginFailed: "No pudimos iniciar tu sesión. Inténtalo de nuevo más tarde.",
      signupFailed: "No pudimos completar tu registro. Intenta iniciar sesión antes de registrarte de nuevo.",
      signupSessionFailed: "Tu cuenta se creó, pero no pudimos iniciar tu sesión. Inicia sesión.",
    },
  },
};
