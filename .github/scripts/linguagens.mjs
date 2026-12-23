// Gera o cartão de linguagens somando os repositórios públicos e privados.
// O GITHUB_TOKEN do Actions não enxerga os privados: sem o secret LINGUAGENS_TOKEN,
// publica a última versão salva em assets/linguagens.svg.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";

const token = process.env.LINGUAGENS_TOKEN;
const saida = process.argv[2] ?? "dist/linguagens.svg";
mkdirSync("dist", { recursive: true });

if (!token) {
  copyFileSync("assets/linguagens.svg", saida);
  console.log("Sem LINGUAGENS_TOKEN: usando assets/linguagens.svg");
  process.exit(0);
}

const query = `query($cursor: String) {
  viewer {
    repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false) {
      pageInfo { hasNextPage endCursor }
      nodes { languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } }
    }
  }
}`;

const repositorios = [];
let cursor = null;
do {
  const resposta = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { cursor } }),
  });
  const json = await resposta.json();
  if (!resposta.ok || json.errors) throw new Error(JSON.stringify(json));
  const pagina = json.data.viewer.repositories;
  repositorios.push(...pagina.nodes);
  cursor = pagina.pageInfo.hasNextPage ? pagina.pageInfo.endCursor : null;
} while (cursor);

// Cópias do mesmo projeto têm exatamente os mesmos tamanhos e contam uma vez só.
const unicos = new Map(repositorios.map((repo) => [JSON.stringify(repo.languages.edges), repo]));
const totais = new Map();
for (const repo of unicos.values()) {
  for (const { size, node } of repo.languages.edges) {
    const atual = totais.get(node.name) ?? { nome: node.name, cor: node.color ?? "#8b949e", bytes: 0 };
    atual.bytes += size;
    totais.set(node.name, atual);
  }
}

const todas = [...totais.values()].sort((a, b) => b.bytes - a.bytes);
const soma = todas.reduce((total, l) => total + l.bytes, 0);
const linguagens = todas.slice(0, 6).map((l) => ({ ...l, fracao: l.bytes / soma }));
const pct = (n) => n.toLocaleString("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

let x = 25;
const barra = linguagens.map((l) => {
  const largura = l.fracao * 330;
  const parte = `    <rect x="${x.toFixed(2)}" y="52" width="${largura.toFixed(2)}" height="8" fill="${l.cor}"/>`;
  x += largura;
  return parte;
});
const legenda = linguagens.map((l, i) => {
  const cx = i < 3 ? 30 : 205;
  const y = 87 + (i % 3) * 25;
  return `  <circle cx="${cx}" cy="${y - 4}" r="5" fill="${l.cor}"/><text x="${cx + 12}" y="${y}">${l.nome} ${pct(l.fracao)}</text>`;
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="165" viewBox="0 0 380 165" role="img" aria-label="Linguagens mais usadas: ${linguagens.map((l) => `${l.nome} ${pct(l.fracao)}`).join(", ")}">
  <style>
    text { font-family: 'Segoe UI', Ubuntu, 'Helvetica Neue', sans-serif; font-size: 13px; fill: #c9d1d9; }
    .titulo { font-size: 18px; font-weight: 600; fill: #58a6ff; }
  </style>
  <clipPath id="barra"><rect x="25" y="52" width="330" height="8" rx="4"/></clipPath>
  <rect width="380" height="165" rx="12" fill="#0d1117"/>
  <text class="titulo" x="25" y="35">Linguagens mais usadas</text>
  <g clip-path="url(#barra)">
    <rect x="25" y="52" width="330" height="8" fill="#30363d"/>
${barra.join("\n")}
  </g>
${legenda.join("\n")}
</svg>
`;
writeFileSync(saida, svg);
console.log(linguagens.map((l) => `${l.nome} ${pct(l.fracao)}`).join(", "));
