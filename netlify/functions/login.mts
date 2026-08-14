import type { Config } from "@netlify/functions";
import { jsonResponse } from "./_shared.mts";

export default async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "JSON inválido." }, 400);
  }
  const password = (body?.password || "").toString();
  const real = Netlify.env.get("ADMIN_PASSWORD") || "integraserv2026";
  if (password && password === real) {
    return jsonResponse({ ok: true });
  }
  return jsonResponse({ ok: false }, 401);
};

export const config: Config = {
  path: "/api/login",
};
