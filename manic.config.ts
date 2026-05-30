import { defineConfig } from "manicjs/config";
import { cloudflare } from "@manicjs/providers";
import { seo } from "@manicjs/seo";
import { sitemap } from "@manicjs/sitemap";

export default defineConfig({
  app: {
    name: "convrtr",
  },

  mode: "fullstack",

  providers: [cloudflare()],

  plugins: [
    seo({
      hostname: "https://convrtr.pages.dev",
      title: "convrtr | local-first conversion",
      description: "Convert and compress files entirely on-device. Privacy-friendly, fast, offline-first image, video, audio, document and archive conversion.",
      author: "convrtr",
      twitter: {
        card: "summary_large_image",
      },
      openGraph: {
        type: "website",
        locale: "en_US",
        siteName: "convrtr",
      },
      rules: [
        {
          userAgent: "*",
          allow: ["/"],
        }
      ],
      contentSignals: {
        "ai-train": "no",
        "search": "yes",
      }
    }),
    sitemap({
      hostname: "https://convrtr.pages.dev",
      changefreq: "weekly",
      priority: 0.8,
      exclude: ["/test-harness"],
    }),
  ],

  // SVGO's package main points at Node; force the browser build everywhere.
  resolve: {
    alias: {
      svgo: "svgo/browser",
    },
  },

  server: {
    port: 6070,
  },

  router: {
    viewTransitions: true,
  },

  swagger: false,
});
