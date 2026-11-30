import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { personalMomentMediaEnabled, personalMomentSendingEnabled } from "@/lib/personal-moments-enabled";
import MomentEditor from "../moment-editor";

export const metadata: Metadata = {
  title: "Create A Personal Moment | Never Say Goodbye",
  description: "Create a private story, protected by your choices.",
};
export const instant = false;

export default async function PersonalMomentPage() {
  const user = await requireUser();
  return <MomentEditor kind="personal" personalSendingEnabled={personalMomentSendingEnabled(user.id)}
    personalMediaEnabled={personalMomentMediaEnabled(user.id)} />;
}
