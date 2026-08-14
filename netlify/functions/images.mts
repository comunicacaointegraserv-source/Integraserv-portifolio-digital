import type { Config } from "@netlify/functions";
import { getImageStore, checkAdminPassword, jsonResponse } from "./_shared.mts";

// Limite de segurança para o tamanho de cada imagem enviada (bytes, ~6MB em base64 já decodificado).
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

function randomId(): string {
  return `img_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export default async (req: Request) => {
  const store = getImageStore();
  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";

  if (req.method === "GET") {
    if (!id) return jsonResponse({ error: "Parâmetro id é obrigatório." }, 400);
    const result = await store.getWithMetadata(id, { type: "arrayBuffer" });
    if (!result || !result.data) return jsonResponse({ error: "Imagem não encontrada." }, 404);
    const contentType = (result.metadata as any)?.contentType || "application/octet-stream";
    return new Response(result.data as ArrayBuffer, {
      status: 200,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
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
    const { dataBase64, contentType } = body || {};
    if (!dataBase64 || !contentType) {
      return jsonResponse({ error: "dataBase64 e contentType são obrigatórios." }, 400);
    }
    const binary = Uint8Array.from(atob(dataBase64), (c) => c.charCodeAt(0));
    if (binary.byteLength > MAX_IMAGE_BYTES) {
      return jsonResponse({ error: "Imagem muito grande. Envie uma imagem menor que 6MB." }, 413);
    }
    const newId = randomId();
    await store.set(newId, binary.buffer, { metadata: { contentType } });
    return jsonResponse({ id: newId, url: `/api/images?id=${newId}` });
  }

  if (req.method === "DELETE") {
    if (!checkAdminPassword(req)) {
      return jsonResponse({ error: "Senha administrativa inválida." }, 401);
    }
    if (!id) return jsonResponse({ error: "Parâmetro id é obrigatório." }, 400);
    await store.delete(id);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: "Método não permitido." }, 405);
};

export const config: Config = {
  path: "/api/images",
};
