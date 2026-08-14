
# IntegraServ — Site Online com Painel Administrativo

Site institucional pronto para publicar. Diferente da versão anterior (que
salvava tudo só no navegador de quem editava), **esta versão usa um banco de
dados na nuvem**: quando você edita algo no painel administrativo e clica em
salvar, a alteração fica visível na hora para **qualquer pessoa** que abrir o
link — em qualquer celular, computador ou navegador.

## O que tem aqui dentro

```
integraserv/
├── netlify.toml              → configuração do Netlify (não precisa mexer)
├── package.json               → dependências das funções
├── public/                     → o site em si
│   ├── index.html
│   ├── css/style.css
│   ├── css/admin.css
│   └── js/app.js
└── netlify/functions/           → o "banco de dados" (funções que rodam na nuvem)
    ├── content.mts               → salva e lê todos os textos/categorias/depoimentos
    ├── images.mts                 → salva e entrega as fotos enviadas no painel
    ├── login.mts                   → confere a senha do painel
    └── _shared.mts                  → conteúdo inicial de exemplo + configurações
```

Este site **precisa** ser publicado em um serviço que rode as funções da pasta
`netlify/functions` (não é um site 100% estático). Por isso, arrastar a pasta
direto no `app.netlify.com/drop` **não funciona neste caso** — é preciso um
dos métodos abaixo.

## Senha do painel administrativo

- **Senha padrão:** `integraserv2026`
- Para trocar, defina uma variável de ambiente chamada `ADMIN_PASSWORD` no
  Netlify com a senha que você quiser (veja o Passo 3 abaixo). Recomendo
  trocar antes de divulgar o link publicamente.

## Como publicar (passo a passo)

### Opção recomendada — Netlify CLI (mais simples de rodar sozinho)

1. Instale o [Node.js](https://nodejs.org) (versão 18 ou mais recente), se
   ainda não tiver.
2. Abra um terminal dentro da pasta `integraserv` e rode:
   ```bash
   npm install -g netlify-cli
   netlify login
   netlify init
   ```
   O `netlify init` vai perguntar se quer criar um site novo — escolha "Create
   & configure a new site" e siga as perguntas (pode aceitar as opções
   padrão: publish directory `public`, functions directory `netlify/functions`).
3. Defina a senha do painel:
   ```bash
   netlify env:set ADMIN_PASSWORD "sua-senha-aqui"
   ```
4. Publique:
   ```bash
   netlify deploy --prod
   ```
5. Ao final, o terminal mostra o link público (algo como
   `https://integraserv.netlify.app`). Esse é o link para colocar no
   Instagram e mandar para os clientes.

### Alternativa — GitHub + Netlify (se preferir sem usar terminal depois da configuração inicial)

1. Crie um repositório novo no [GitHub](https://github.com) e suba esta pasta
   inteira nele.
2. Entre em [app.netlify.com](https://app.netlify.com) → **Add new site** →
   **Import an existing project** → escolha o repositório.
3. Configurações de build: **Build command** pode ficar em branco, **Publish
   directory** = `public`, **Functions directory** = `netlify/functions`
   (o arquivo `netlify.toml` já define isso automaticamente).
4. Antes ou depois do primeiro deploy, vá em **Site configuration →
   Environment variables** e adicione `ADMIN_PASSWORD` com a senha desejada.
5. Clique em **Deploy site**. Depois de pronto, você recebe o link público.

## Depois de publicado

- O link do site (ex: `https://integraserv.netlify.app`) é o que vai no
  Instagram e é enviado aos clientes.
- Para editar o conteúdo, entre no próprio site e clique em **"Área
  Administrativa"** no rodapé.
- Toda alteração salva no painel aparece imediatamente para todos os
  visitantes — não precisa reenviar arquivo nem publicar de novo.
- Se quiser um domínio próprio (ex: `www.suaempresa.com.br`), isso é feito em
  **Site configuration → Domain management** dentro do Netlify, depois do
  primeiro deploy.

## Limites do plano gratuito do Netlify

O plano gratuito do Netlify já é suficiente para um site institucional como
este (funções e armazenamento incluídos). Se o site crescer muito (milhares
de acessos por mês ou centenas de fotos em alta resolução), vale conferir os
limites atualizados em netlify.com/pricing.
