import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { mainRouter } from "./router.js";
import { env } from "./src/config/env.ts";

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json());
app.use("/", mainRouter);

app.listen(env.PORT, () => console.log(`Server running on port ${env.PORT}`));
