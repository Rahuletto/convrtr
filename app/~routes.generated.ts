export const routes = {
  "/": () => import("./routes/index.tsx"),
  "/convert/ready": () => import("./routes/convert/ready.tsx"),
  "/compress": () => import("./routes/compress/index.tsx"),
  "/compress/ready": () => import("./routes/compress/ready.tsx"),
};
