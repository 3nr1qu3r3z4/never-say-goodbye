"use client";

import { useEffect } from "react";
import { errorMessages } from "@/lib/locales/errors";
import { supportedLanguages } from "@/lib/language";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[app] Could not render the root layout.", error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>Never Say Goodbye</title>
        <meta name="robots" content="noindex" />
      </head>
      <body style={{ margin: 0, background: "#111827", color: "#f8fafc", fontFamily: "sans-serif" }}>
        <main style={{ maxWidth: "42rem", margin: "0 auto", padding: "4rem 1.5rem" }}>
          <h1>Never Say Goodbye</h1>
          {supportedLanguages.map((language) => {
            const messages = errorMessages[language];
            return (
              <section key={language} lang={language} style={{ marginTop: "2rem" }}>
                <h2>{messages.errorTitle}</h2>
                <p>{messages.errorDescription}</p>
                <button type="button" onClick={retry} style={{ padding: "0.75rem", cursor: "pointer" }}>
                  {messages.retry}
                </button>{" "}
                {/* Use a full navigation when the app router or root layout has failed. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href="/" style={{ color: "#c4b5fd", padding: "0.75rem" }}>{messages.home}</a>
              </section>
            );
          })}
        </main>
      </body>
    </html>
  );
}
