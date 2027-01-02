// Lấy số liệu công khai của bạn từ GitHub GraphQL API và lưu vào profile/data/github.json
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(await fs.readFile(path.join(here, "config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("Không có GITHUB_TOKEN, bỏ qua bước lấy số liệu. Các thẻ sẽ dùng dữ liệu mẫu.");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount date } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { login: cfg.username } }),
});
const json = await res.json();
if (json.errors || !json.data?.user) {
  console.error("Lỗi GraphQL:", JSON.stringify(json.errors ?? json));
  process.exit(1);
}

const u = json.data.user;
const cc = u.contributionsCollection;
const repos = u.repositories.nodes;

const languages = {};
let stars = 0;
for (const r of repos) {
  stars += r.stargazerCount;
  for (const e of r.languages.edges) {
    languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;
  }
}

const weeks = cc.contributionCalendar.weeks.map((w) => w.contributionDays.map((d) => d.contributionCount));
const days = weeks.flat();
let longest = 0, run = 0;
for (const c of days) {
  run = c > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}
let current = 0;
for (let i = days.length - 1; i >= 0 && days[i] > 0; i--) current++;

const out = {
  commits: cc.totalCommitContributions,
  prs: cc.totalPullRequestContributions,
  issues: cc.totalIssueContributions,
  stars,
  repos: u.repositories.totalCount,
  total: cc.contributionCalendar.totalContributions,
  languages,
  weeks,
  longest,
  current,
  fetchedAt: new Date().toISOString(),
};

await fs.mkdir(path.join(here, "data"), { recursive: true });
await fs.writeFile(path.join(here, "data", "github.json"), JSON.stringify(out, null, 2));
console.log("Đã lưu số liệu thật vào profile/data/github.json");
