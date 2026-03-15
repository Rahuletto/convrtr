export const routes = {
  "/compress": () => import("./routes/compress.tsx"),
  "/": () => import("./routes/index.tsx"),
};
