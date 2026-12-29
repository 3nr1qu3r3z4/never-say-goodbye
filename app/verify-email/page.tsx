import { getRequestLanguage } from "@/lib/request-language";
import VerificationForm from "./verification-form";

export default async function VerifyEmailPage() {
  return <VerificationForm language={await getRequestLanguage()} />;
}
