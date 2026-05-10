import "dotenv/config";
import express from "express";
import cors from "cors";
import { chatHandler } from "./chat.js";

const PORT = Number(process.env.PORT ?? 8787);

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json({ limit: "256kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/chat", chatHandler);

app.listen(PORT, () => {
  console.log(JSON.stringify({ event: "server.listen", port: PORT }));
});
