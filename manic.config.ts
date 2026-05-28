import { defineConfig } from "manicjs/config";

export default defineConfig({
  app: {
    name: "convrtr",
  },

  mode: "fullstack",

  server: {
    port: 6070,
  },

  router: {
    viewTransitions: true,
  },

  swagger: false,
});
