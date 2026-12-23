// Gera o cartão "Números" do README com as contribuições do ano atual.
import { mkdirSync, writeFileSync } from "node:fs";

const login = process.env.GITHUB_USER;
const token = process.env.GITHUB_TOKEN;
const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const ano = hoje.slice(0, 4);

const query = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const resposta = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query,
    variables: { login, from: `${ano}-01-01T00:00:00Z`, to: `${ano}-12-31T23:59:59Z` },
  }),
});
const json = await resposta.json();
if (!resposta.ok || json.errors) throw new Error(JSON.stringify(json));

const calendario = json.data.user.contributionsCollection.contributionCalendar;
const dias = calendario.weeks
  .flatMap((semana) => semana.contributionDays)
  .filter((dia) => dia.date.startsWith(ano) && dia.date <= hoje);

let sequencia = 0;
let maiorSequencia = 0;
for (const dia of dias) {
  sequencia = dia.contributionCount > 0 ? sequencia + 1 : 0;
  maiorSequencia = Math.max(maiorSequencia, sequencia);
}

const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const linhas = [
  ["Contribuições", calendario.totalContributions.toLocaleString("pt-BR")],
  ["Dias ativos", plural(dias.filter((dia) => dia.contributionCount > 0).length, "dia", "dias")],
  ["Maior sequência", plural(maiorSequencia, "dia", "dias")],
  ["Recorde em um dia", Math.max(0, ...dias.map((dia) => dia.contributionCount)).toLocaleString("pt-BR")],
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="165" viewBox="0 0 380 165" role="img" aria-label="Números de ${ano}: ${linhas.map((l) => l.join(" ")).join(", ")}">
  <style>
    text { font-family: 'Segoe UI', Ubuntu, 'Helvetica Neue', sans-serif; font-size: 14px; fill: #c9d1d9; }
    .titulo { font-size: 18px; font-weight: 600; fill: #58a6ff; }
    .valor { font-weight: 700; text-anchor: end; }
  </style>
  <rect width="380" height="165" rx="12" fill="#0d1117"/>
  <text class="titulo" x="25" y="35">Meus números em ${ano}</text>
${linhas
  .map(([nome, valor], i) => `  <text x="25" y="${67 + i * 25}">${nome}</text><text class="valor" x="355" y="${67 + i * 25}">${valor}</text>`)
  .join("\n")}
</svg>
`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/numeros.svg", svg);
console.log(linhas);
