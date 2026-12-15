import { Suspense } from "react";
import PolicyDocument, { policyMetadata } from "@/app/policy-document";

export function generateMetadata() {
  return policyMetadata("terms");
}

export default function TermsPage() {
  return <Suspense fallback={null}><PolicyDocument kind="terms" /></Suspense>;
}
