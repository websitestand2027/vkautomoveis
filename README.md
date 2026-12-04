# VK Automóveis

Site estático (`public/index.html`, sem build) com dados no Supabase, publicado no Cloudflare Workers com static assets (`wrangler.jsonc`, `worker.js`).
Escondido dos motores de busca (`robots.txt`, `_headers` e meta robots) até o dono decidir.

- Gestão: `/#gestao` (sem link visível). Só a primeira conta criada tem acesso.
- Base de dados: correr `sql/1-estrutura.sql` e depois `sql/2-carros.sql` no SQL Editor do Supabase.
- Configuração: `CFG` no início do script do `index.html` e as duas constantes em `worker.js`.
- Partilha: `/carro/<id>` devolve o site com a pré-visualização da viatura.
- Pedidos (informação, test drive, retoma): tabela `leads`; avisos "O que procuras?": tabela `wishes`; vistas: `car_stats`. Emails ao dono via FormSubmit.
- `tools/carros-standvirtual.json`: dados importados do Standvirtual (dez. 2026).
