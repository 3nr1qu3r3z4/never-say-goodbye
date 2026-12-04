import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function loadWebhook({ eventLivemode, expectedLivemode }) {
  const source = fs.readFileSync(path.join(root, "app", "api", "stripe", "webhook", "route.ts"), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const stripe = { errors: { StripeSignatureVerificationError: class extends Error {} } };
  const dependencies = {
    stripe: { default: stripe },
    "next/cache": { revalidatePath() {} },
    "next/server": {
      NextResponse: {
        json(body, init) {
          return new Response(JSON.stringify(body), init);
        },
      },
    },
    "@/lib/db": {
      getSql() {
        throw new Error("A mismatched webhook must not access the database.");
      },
    },
    "@/lib/stripe": {
      expectedStripeLivemode: () => expectedLivemode,
      getStripe: () => ({
        webhooks: {
          constructEvent: () => ({
            id: "evt_mode_mismatch",
            livemode: eventLivemode,
            type: "unsupported.event",
            data: { object: {} },
          }),
        },
      }),
      getStripeWebhookSecret: () => "whsec_test",
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    console,
  });
  return exports;
}

test("Stripe webhook rejects a signed event from the wrong live/test mode before fulfillment", async () => {
  const { POST } = loadWebhook({ eventLivemode: true, expectedLivemode: false });
  const request = new Request("https://example.test/api/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": "test-signature" },
    body: "{}",
  });

  const response = await POST(request);
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "Stripe event mode does not match this environment.",
  });
});
