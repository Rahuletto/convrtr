import { defineConfig } from "manicjs/config";
import { cloudflare } from "@manicjs/providers";

export default defineConfig({
  app: {
    name: "convrtr",
  },

  mode: "fullstack",

  providers: [cloudflare()],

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
