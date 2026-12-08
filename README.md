**Projeto de extensão curricular - UNISANTA 2025**

Visão geral do projeto estático criado para apresentar conteúdo, gráficos (Chart.js) e um formulário do Google embutido na página de comentários.

**Arquivos principais**
- `index.html` — estrutura da página e embed do Google Forms.
- `styles.css` — estilos modernos, responsivos e variantes de glassmorphism.
- `app.js` — JavaScript: navegação por seções, acordeões (subtópicos) e inicialização dos gráficos.
- `data/urban.csv`, `data/agriculture.csv` — dados CSV usados pelos gráficos (carregados via `fetch`).

**Tecnologias utilizadas**
- HTML5 — marcação semântica para seções, artigos e cabeçalhos.
- CSS3 — layout responsivo com Grid e Flexbox, variáveis CSS, transições e efeitos de glassmorphism.
- JavaScript (ES6+) — lógica de navegação, acordeões acessíveis, parsing de CSV e inicialização dos gráficos.
- Chart.js (incluído via CDN) — gráficos de linha das séries históricas do uso da terra.
- Fetch API — carregamento assíncrono dos arquivos CSV em `data/`.
- Google Forms — formulário embutido via iframe na seção de comentários.
- Acessibilidade (ARIA, suporte a teclado) — acordeões e controles interativos preparados para navegação por teclado e leitores de tela.
- Fontes: `Inter` (configurada no CSS quando disponível) — tipografia moderna e legível.
- Git — controle de versão local (push para GitHub opcional).
- Servidor local leve (recomendado para testes) — `python -m http.server` ou `npx http-server` para servir os arquivos e permitir o `fetch` dos CSVs.


**Como rodar localmente**

Abra o terminal na pasta do repositório, onde está o `index.html`. Inicie um servidor HTTP com um dos comandos abaixo para que os gráficos possam carregar os CSVs.

Com Python 3

```powershell
python -m http.server 8000
```

Com Node.js

```powershell
npx http-server . -p 8000
```

Depois, abra `http://localhost:8000` no navegador e navegue até a seção **Análise histórica do uso da terra** para ver os gráficos.


