import type { Config } from "@netlify/functions";
import { getContentStore, checkAdminPassword, jsonResponse, DEFAULT_CONTENT } from "./_shared.mts";

const CONTENT_KEY = "site";

export default async (req: Request) => {
  const store = getContentStore();

  if (req.method === "GET") {
    let content = await store.get(CONTENT_KEY, { type: "json" });
    if (!content) {
      content = DEFAULT_CONTENT;
      await store.setJSON(CONTENT_KEY, content);
    }
    return jsonResponse(content);
  }

  if (req.method === "POST") {
    if (!checkAdminPassword(req)) {
      return jsonResponse({ error: "Senha administrativa inválida." }, 401);
    }
    let body: any;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "JSON inválido." }, 400);
    }
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "Conteúdo inválido." }, 400);
    }
    body.meta = { ...(body.meta || {}), updatedAt: new Date().toISOString() };
    await store.setJSON(CONTENT_KEY, body);
    return jsonResponse(body);
  }

  return jsonResponse({ error: "Método não permitido." }, 405);
};

export const config: Config = {
  path: "/api/content",
};
