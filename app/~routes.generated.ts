export const routes = {
  "/": () => import("./routes/index"),
  "/compress": () => import("./routes/compress/index"),
  "/compress/ready": () => import("./routes/compress/ready"),
  "/convert": () => import("./routes/convert/index"),
  "/convert/formats": () => import("./routes/convert/formats"),
  "/convert/ready": () => import("./routes/convert/ready"),
  "/test-harness": () => import("./routes/test-harness"),
};

export const notFoundPage = undefined;
export const errorPage = undefined;
