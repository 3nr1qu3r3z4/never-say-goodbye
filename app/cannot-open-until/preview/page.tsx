import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isFounder } from "@/lib/admin";
import { cannotOpenUntilPreviewEnabled } from "@/lib/cannot-open-until";

export const instant = false;

export default async function CannotOpenUntilPreviewPage() {
  const user = await requireUser();
  if (!cannotOpenUntilPreviewEnabled(user.id)) notFound();
  redirect(isFounder(user) ? "/admin-dashboard/cannot-open-until" : "/cannot-open-until");
}
