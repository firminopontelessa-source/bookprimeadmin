# BOOK PRIME ADMIN — atualização da seção Livros

Atualização React + Vite com navegação por rotas:
- `/` Dashboard
- `/livros` catálogo
- `/livros/novo` cadastro em página separada
- `/livros/editar/:id` edição (para registros criados no navegador)

A lista de livros cadastrados nesta etapa é salva no `localStorage` do navegador. Os livros de demonstração continuam exibidos. Ainda não há persistência multiusuário nem integração Supabase/armazenamento; isso será conectado em uma etapa posterior.

Após substituir os arquivos:
```bash
npm install
npm run build
```
Cloudflare Pages:
- Build command: `npm run build`
- Build output directory: `dist`
