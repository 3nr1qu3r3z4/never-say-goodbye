import { Suspense } from "react";
import PolicyDocument, { policyMetadata } from "@/app/policy-document";

export function generateMetadata() {
  return policyMetadata("privacy");
}

export default function PrivacyPage() {
  return <Suspense fallback={null}><PolicyDocument kind="privacy" /></Suspense>;
}
