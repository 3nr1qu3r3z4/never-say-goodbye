export const emailPattern = {
  test(email: string) {
    const at = email.indexOf("@");
    if (at <= 0 || at !== email.lastIndexOf("@")) return false;
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    return local.length <= 64 && domain.includes(".") &&
      !email.includes(" ") && !email.includes("\t") &&
      !email.includes("\r") && !email.includes("\n");
  },
};
export const usernamePattern = /^[a-z0-9_]{3,40}$/;
