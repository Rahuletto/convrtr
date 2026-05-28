import { createManicServer } from "manicjs/server";
import app from "./app/index.html";

await createManicServer({ html: app, mode: "fullstack" });

// ~manic-touch: 1779970971999