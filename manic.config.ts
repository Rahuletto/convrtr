import { defineConfig } from "manicjs/config";

export default defineConfig({
  app: {
    name: "convrtr",
  },

  mode: "fullstack",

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
