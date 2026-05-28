import { createManicServer } from "manicjs/server";
import app from "./app/index.html";

await createManicServer({ html: app });

// ~manic-touch: 1779963545321