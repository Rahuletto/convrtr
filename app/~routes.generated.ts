export const routes = {
  "/": () => import("./routes/index"),
  "/compress": () => import("./routes/compress/index"),
  "/compress/ready": () => import("./routes/compress/ready"),
  "/convert": () => import("./routes/convert/index"),
  "/convert/ready": () => import("./routes/convert/ready"),
};

export const notFoundPage = undefined;
export const errorPage = undefined;
