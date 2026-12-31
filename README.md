# SyntheticOnyx - site

Site em [Astro](https://astro.build). Inglês em `/`, português em `/pt/`. Quem chega de fora por um endereço em inglês vai para a mesma página no idioma do navegador, se o site tiver; a escolha feita no seletor vale mais e fica lembrada.

## Painel de admin

Endereço: `/admin/`.

Entra quem pode gravar no repositório `SyntheticOnyx/SyntheticOnyx.github.io`, com um token do GitHub:

- **Dono:** token *fine-grained*, só neste repositório, com *Contents: Read and write*.
- **Colaborador:** token *classic* com o escopo *public_repo*. Atenção: esse token grava em todos os repositórios públicos da pessoa.

Defina validade no token. O painel não o guarda: ao recarregar a página é preciso colar de novo.
Para tirar o acesso de alguém, remova a pessoa dos colaboradores do repositório.

O que o painel grava (textos e imagens) vai direto para o repositório, e o site é atualizado sozinho em poucos minutos.
Antes de editar no computador, traga essas mudanças (no GitHub Desktop: Fetch e Pull).

## Publicação

Cada envio para a branch `main` monta e publica o site (`.github/workflows/deploy.yml`).
No repositório, em *Settings > Pages*, a origem precisa ser **GitHub Actions**.

## Onde ficam os textos

| O que | Arquivo |
|---|---|
| Notícias | `src/content/news/en/` e `src/content/news/pt/` (um arquivo por publicação) |
| Projetos | `src/content/projects/en/` e `src/content/projects/pt/` |
| Anúncios | `src/data/content/announcements.json` |
| Sobre mim e habilidades | `src/data/content/about.json` |
| Menu e botões | `src/data/content/texts.json` |
| Páginas detalhadas dos projetos | `src/data/content/showcase/` |
| Cores e layout | `src/styles/global.css` |

Use o mesmo nome de arquivo em `en` e `pt`, para a troca de idioma funcionar.
Se editar à mão o topo de um arquivo `.md`, mantenha uma linha por campo (`chave: "valor"`).

## Comandos

- `npm run dev`: abre o site no computador enquanto você edita.
- `npm run build`: gera o site final na pasta `dist`.
