import { getStore } from "@netlify/blobs";

// Loja global (persiste entre deploys) para o conteúdo do site e para as imagens.
export function getContentStore() {
  return getStore({ name: "integraserv-content", consistency: "strong" });
}

export function getImageStore() {
  return getStore({ name: "integraserv-images", consistency: "strong" });
}

export function checkAdminPassword(req: Request): boolean {
  const provided = req.headers.get("x-admin-password") || "";
  const real = Netlify.env.get("ADMIN_PASSWORD") || "integraserv2026";
  return provided.length > 0 && provided === real;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export const DEFAULT_CONTENT = {
  meta: { updatedAt: new Date().toISOString() },
  brand: { logoImageId: null, coverImageId: null },
  hero: {
    eyebrow: "Catálogo de Serviços · 2026",
    title: "Soluções completas para sua casa, empresa e condomínio.",
    subtitle:
      "A IntegraServ conecta você a profissionais qualificados para manutenção, reformas e serviços especializados — tudo em um único lugar.",
  },
  stats: [
    { value: "500+", label: "Serviços concluídos" },
    { value: "12", label: "Especialidades" },
    { value: "9 anos", label: "De experiência" },
    { value: "4.9", label: "Avaliação média" },
  ],
  about: {
    main:
      "A IntegraServ nasceu para resolver um problema simples: encontrar profissionais confiáveis para cada tipo de manutenção costuma dar trabalho. Reunimos especialistas qualificados em um único contato, para que você não precise procurar um eletricista aqui, um pintor ali e um pedreiro em outro lugar.",
    mission:
      "Simplificar a manutenção de casas, empresas e condomínios, conectando clientes a profissionais qualificados com agilidade e transparência.",
    vision:
      "Ser a primeira opção de quem precisa de serviços técnicos e de manutenção em nossa região.",
    values: ["Confiança", "Agilidade", "Qualidade técnica", "Transparência no orçamento"],
  },
  services: [
    { id: "svc-eletrica", icon: "⚡", name: "Elétrica", description: "Instalações, manutenção e reparos elétricos residenciais e comerciais.", imageId: null },
    { id: "svc-hidraulica", icon: "🔧", name: "Hidráulica", description: "Reparo de vazamentos, instalação de encanamentos e manutenção preventiva.", imageId: null },
    { id: "svc-pintura", icon: "🎨", name: "Pintura", description: "Pintura interna, externa e texturizada, com acabamento profissional.", imageId: null },
    { id: "svc-construcao", icon: "🏗️", name: "Construção e Reforma", description: "Reformas completas, ampliações e pequenas construções.", imageId: null },
    { id: "svc-condominio", icon: "🏢", name: "Manutenção Condominial", description: "Contratos de manutenção preventiva e corretiva para condomínios.", imageId: null },
    { id: "svc-jardinagem", icon: "🌿", name: "Jardinagem e Paisagismo", description: "Cuidado de jardins, poda e projetos de paisagismo.", imageId: null },
  ],
  gallery: {
    categories: [
      { id: "svc-eletrica", name: "Elétrica" },
      { id: "svc-hidraulica", name: "Hidráulica" },
      { id: "svc-pintura", name: "Pintura" },
      { id: "svc-construcao", name: "Construção e Reforma" },
    ],
    photos: [],
  },
  process: [
    { title: "Contato inicial", description: "Você nos chama pelo WhatsApp ou formulário e conta o que precisa." },
    { title: "Visita e orçamento", description: "Avaliamos o serviço no local e enviamos um orçamento claro, sem surpresas." },
    { title: "Execução", description: "Nossa equipe técnica realiza o serviço no prazo combinado." },
    { title: "Garantia", description: "Todo serviço sai com garantia e acompanhamento pós-entrega." },
  ],
  coverage: {
    intro: "Atendemos toda a região com equipes próprias e parceiros credenciados.",
    places: ["Joinville", "São Francisco do Sul", "Araquari", "Garuva", "Jaraguá do Sul"],
  },
  testimonials: [
    { name: "Marina Silva", role: "Síndica de condomínio", text: "A IntegraServ resolveu um problema elétrico que já durava semanas em menos de dois dias. Recomendo muito.", rating: 5 },
    { name: "Carlos Eduardo", role: "Proprietário de loja", text: "Contratei para reformar minha loja e o resultado ficou excelente, dentro do prazo combinado.", rating: 5 },
    { name: "Fernanda Costa", role: "Cliente residencial", text: "Atendimento rápido e transparente. Já é a segunda vez que chamo a equipe.", rating: 5 },
  ],
  contact: {
    whatsapp: "5547999999999",
    phone: "(47) 99999-9999",
    instagram: "@integraserv",
    email: "contato@integraserv.com.br",
    address: "Joinville - SC",
    hours: "Segunda a Sábado, 8h às 18h",
  },
};
