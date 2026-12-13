import { requireUser } from "@/lib/auth";
import ConfirmEmailForm from "./confirm-form";

export const instant = false;

export default async function ConfirmEmailPage() {
  const user = await requireUser();
  return <ConfirmEmailForm language={user.preferredLanguage} />;
}
