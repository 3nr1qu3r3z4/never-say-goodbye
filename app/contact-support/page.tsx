import { Suspense } from "react";
import PolicyDocument, { policyMetadata } from "@/app/policy-document";

export function generateMetadata() {
  return policyMetadata("support");
}

export default function ContactSupportPage() {
  return <Suspense fallback={null}><PolicyDocument kind="support" /></Suspense>;
}
