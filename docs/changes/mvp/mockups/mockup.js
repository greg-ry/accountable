/* global location, document, addEventListener */
if (location.search.includes("dark"))
  document.documentElement.dataset.theme = "dark";
const view = location.hash.slice(1) || "dashboard";
const money = (n) => "$" + n.toLocaleString("en-US");
const stages = [
  ["new", "New", 10],
  ["qualified", "Qualified", 25],
  ["proposal", "Proposal", 50],
  ["negotiation", "Negotiation", 75],
  ["won", "Won", 100],
  ["lost", "Lost", 0],
];
const deals = [
  ["new", "Warehouse sensors", "Northwind Freight", 48000, "Mar 28"],
  ["new", "Clinic booking pilot", "Harbor Health", 22500, "Apr 9"],
  ["new", "Seasonal packaging", "Fern & Field", 9800, "Apr 16"],
  ["qualified", "Solar monitoring", "Brightline Energy", 86000, "Apr 2"],
  [
    "qualified",
    "Store refit, phase 2",
    "Oak Street Books",
    31000,
    "Mar 3",
    true,
  ],
  ["proposal", "Fleet tracking", "Northwind Freight", 124000, "Mar 24"],
  ["proposal", "Patient records move", "Harbor Health", 67500, "Apr 11"],
  ["negotiation", "Annual support", "Calder Engineering", 54000, "Mar 19"],
  [
    "negotiation",
    "Grid storage study",
    "Brightline Energy",
    142000,
    "Feb 26",
    true,
  ],
  ["won", "Till replacement", "Oak Street Books", 18400, "Mar 6"],
  ["won", "Safety training", "Calder Engineering", 27500, "Mar 2"],
  ["lost", "Loyalty app", "Fern & Field", 36000, "Feb 20"],
];
const tabs = {
  dashboard: "Dashboard",
  organizations: "Organizations",
  contacts: "Contacts",
  deals: "Deals",
  pipeline: "Pipeline",
};
const current = view === "deal" || view === "form" ? "deals" : view;
document.getElementById("nav").innerHTML = Object.entries(tabs)
  .map(
    ([id, label]) =>
      `<a href="#${id}" ${id === current ? 'aria-current="page"' : ""}>${label}</a>`,
  )
  .join("");
addEventListener("hashchange", () => location.reload());

function funnel() {
  const values = [918000, 742000, 561000, 338000, 214000];
  const names = ["new", "qualified", "proposal", "negotiation", "won"];
  const h = values.map((v) => (v / values[0]) * 180);
  const shapes = values
    .map((_, i) => {
      const x = i * 200;
      const top = 92 - h[i] / 2;
      const next = h[i + 1];
      const slope = next
        ? `<path d="M${x + 150} ${top} L${x + 198} ${92 - next / 2} V${92 + next / 2} L${x + 150} ${top + h[i]}Z" fill="var(--stage-${names[i]})" opacity=".35"/>`
        : "";
      return `<rect x="${x}" y="${top}" width="${next ? 150 : 170}" height="${h[i]}" rx="6" fill="var(--stage-${names[i]})"/>${slope}`;
    })
    .join("");
  const labels = values
    .map(
      (v, i) =>
        `<li><strong>${stages[i][1]}</strong><span class="num">${money(v)}</span><br><span class="soft">${i ? Math.round((v / values[0]) * 100) + "% of New" : "All deals"}</span></li>`,
    )
    .join("");
  return `<section class="panel funnel"><div>
    <div class="figure"><h2>Open pipeline</h2><span class="big num">$584,800</span><span class="soft">in 9 open deals</span></div>
    <div class="figure"><h2>Expected revenue</h2><span class="mid num">$280,030</span><span class="soft">value times chance of closing</span></div>
    </div><div><h2>Value reaching each stage</h2>
    <svg viewBox="0 0 1000 184" preserveAspectRatio="none" aria-hidden="true">${shapes}</svg><ol>${labels}</ol></div></section>`;
}
const months = [
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
  "Feb",
  "Mar",
];
function line() {
  const v = [12, 31, 24, 42, 38, 27, 55, 61, 40, 48, 72, 45.9];
  const x = (i) => 50 + i * 58;
  const y = (n) => 170 - n * 2;
  const pts = v.map((n, i) => `${x(i)},${y(n)}`).join(" L");
  return `<svg class="chart" viewBox="0 0 720 208" role="img" aria-label="Revenue won by month">
    ${[0, 25, 50, 75].map((g) => `<path d="M50 ${y(g)}H700" stroke="var(--line)"/><text x="40" y="${y(g) + 4}" text-anchor="end">$${g ? g + "k" : 0}</text>`).join("")}
    <path d="M${pts} V170 H50Z" fill="var(--chart-area)"/><path d="M${pts}" fill="none" stroke="var(--chart)" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${x(11)}" cy="${y(45.9)}" r="6" fill="var(--accent)" stroke="var(--chart)" stroke-width="2.5"/>
    <text class="now" x="${x(11)}" y="${y(45.9) + 26}" text-anchor="middle">$45,900</text>
    ${months.map((m, i) => `<text x="${x(i)}" y="196" text-anchor="middle" class="${i === 11 ? "now" : ""}">${m}</text>`).join("")}</svg>`;
}
function bars() {
  const v = [1, 2, 1, 3, 2, 2, 3, 4, 2, 3, 4, 2];
  return `<svg class="chart" viewBox="0 0 440 208" role="img" aria-label="Deals won by month">
    ${v.map((n, i) => `<rect x="${8 + i * 36}" y="${170 - n * 34}" width="24" height="${n * 34}" rx="4" fill="var(${i === 11 ? "--chart" : "--chart-past"})"/><text class="${i === 11 ? "now" : ""}" x="${20 + i * 36}" y="${162 - n * 34}" text-anchor="middle">${n}</text><text class="${i === 11 ? "now" : ""}" x="${20 + i * 36}" y="196" text-anchor="middle">${months[i]}</text>`).join("")}</svg>`;
}
const follow = (text, link, when, late) =>
  `<li><input type="checkbox" aria-label="Done: ${text}"><p>${text}<br><a href="#deal">${link}</a></p><span class="when ${late ? "late" : ""}">${when}</span></li>`;
const entry = (text, sub, when, cls = "") =>
  `<li><p><span class="${cls}">${text}</span><br><span class="soft">${sub}</span></p><span class="when">${when}</span></li>`;

const dashboard =
  () => `<div class="page-head"><h1>Dashboard</h1></div>${funnel()}
  <div class="row charts"><section class="panel"><h2>Revenue won by month</h2>${line()}</section><section class="panel"><h2>Deals won by month</h2>${bars()}</section></div>
  <div class="row lists"><section class="panel follow"><h2>Follow-ups</h2><h3>Overdue</h3><ul class="entries">
  ${follow("Send the revised quote", "Grid storage study", "Mar 6, 4 days late", true)}${follow("Check the site visit date", "Priya Nair", "Mar 8, 2 days late", true)}</ul>
  <h3>Upcoming</h3><ul class="entries">${follow("Call about the contract terms", "Annual support", "Today")}${follow("Share the training outline", "Tom Calder", "Mar 13")}${follow("Agree the rollout plan", "Fleet tracking", "Mar 17")}</ul></section>
  <section class="panel"><h2>Recent activity</h2><ul class="entries">
  ${entry("Moved from Proposal to Negotiation", "<a href='#deal'>Annual support</a>, by Ada Example", "Today, 10:42 AM", "move")}
  ${entry("Call: Agreed the scope and the start date", "<a href='#deal'>Fleet tracking</a>, by Sam Rowe", "Today, 9:15 AM")}
  ${entry("Moved from Negotiation to Won", "<a href='#deal'>Till replacement</a>, by Ada Example", "Mar 6, 4:30 PM", "move")}
  ${entry("Email: Sent the case study", "<a href='#deal'>Priya Nair</a>, by Sample data", "Mar 5, 11:20 AM")}
  ${entry("Note: Prefers to talk in the mornings", "<a href='#deal'>Tom Calder</a>, by Sample data", "Mar 4, 2:05 PM")}</ul></section></div>`;

const card = ([, name, org, value, date, late], p, lifted) =>
  `<article class="card ${lifted ? "lifted" : ""}"><a href="#deal">${name}</a><p class="soft">${org}</p><p class="money num"><b>${money(value)}</b><span>${p}%</span></p><p class="${late ? "late" : "soft"}">${late ? "Late, was due" : p === 100 || p === 0 ? "Closed" : "Closes"} ${date}</p></article>`;
const pipeline =
  () => `<div class="page-head"><h1>Pipeline</h1><dl class="totals"><div><dt>Open deals</dt><dd class="num">9</dd></div><div><dt>Value</dt><dd class="num">$584,800</dd></div><div><dt>Expected revenue</dt><dd class="num">$280,030</dd></div></dl></div>
  <div class="board">${stages
    .map(([id, label, p]) => {
      const mine = deals.filter((d) => d[0] === id);
      const total = mine.reduce((s, d) => s + d[3], 0);
      return `<section aria-label="${label}"><div class="stage-head" style="--stage:var(--stage-${id}-head, var(--stage-${id}));--stage-ink:var(--stage-${id}-ink, #073b4c)"><h2>${label}<span>${mine.length}</span></h2><span class="num value">${money(total)}</span><span class="num">${money(Math.round((total * p) / 100))} expected</span></div>
      <button class="outlined add">Add deal</button><div class="cards">${mine.map((d, i) => card(d, p, id === "proposal" && i === 1)).join("")}</div></section>`;
    })
    .join("")}</div>`;

const stageName = (id) =>
  `<span class="stage-name" style="--stage:var(--stage-${id})">${stages.find((s) => s[0] === id)[1]}</span>`;
const table =
  () => `<div class="page-head"><h1>Deals</h1></div><section class="panel"><div class="table-tools"><input type="search" aria-label="Search deals" placeholder="Search deals"><button>Add deal</button></div>
  <table><thead><tr><th><button>Name ↑</button></th><th><button>Organization</button></th><th><button>Stage</button></th><th class="right"><button>Value</button></th><th class="right"><button>Chance</button></th><th><button>Close date</button></th><th><button>Added by</button></th><th></th></tr></thead><tbody>
  ${[...deals]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(
      ([s, name, org, value, date, late], i) =>
        `<tr><td><a href="#deal">${name}</a></td><td>${org}</td><td>${stageName(s)}</td><td class="right num">${money(value)}</td><td class="right num">${stages.find((x) => x[0] === s)[2]}%</td><td class="${late ? "late" : ""}">${date}, 2026${late ? ", late" : ""}</td><td class="soft">${i === 0 ? "Ada Example" : "Sample data"}</td><td><button class="quiet">Edit</button><button class="quiet">Delete</button></td></tr>`,
    )
    .join("")}</tbody></table></section>`;

const deal =
  () => `<div class="page-head"><h1>Grid storage study</h1><div class="end"><button class="outlined">Edit</button><button class="outlined">Delete</button></div></div>
  <div class="record"><section class="panel"><h2>Details</h2><dl class="facts"><dt>Stage</dt><dd>${stageName("negotiation")}</dd><dt>Value</dt><dd class="num">$142,000</dd><dt>Chance of closing</dt><dd class="num">75%</dd><dt>Close date</dt><dd class="late">Feb 26, 2026, late</dd><dt>Organization</dt><dd><a href="#deal">Brightline Energy</a></dd><dt>Contact</dt><dd><a href="#deal">Priya Nair</a></dd><dt>Added</dt><dd>Sample data, Dec 4, 2025</dd><dt>Last changed</dt><dd>Ada Example, today, 10:42 AM</dd></dl></section>
  <div class="stack"><section class="panel follow-none"><div class="panel-head"><h2>Timeline</h2><button>Log activity</button></div><ul class="entries">
  ${entry("Moved from Proposal to Negotiation", "By Ada Example", "Today, 10:42 AM", "move")}
  ${entry("Call: They want delivery split over two quarters. Finance is happy with the total.", "By Sam Rowe. <span class='late'>Follow up Mar 6, 4 days late</span>", "Mar 3, 3:10 PM")}
  ${entry("Email: Sent the proposal", "By Sample data. Follow-up done", "Feb 11, 9:00 AM")}</ul></section>
  <section class="panel"><h2>History</h2><ul class="entries">
  ${entry("Ada Example changed the deal", "Stage from Proposal to Negotiation<br>Chance of closing from 50% to 75%", "Today, 10:42 AM")}
  ${entry("Sam Rowe added an activity", "Call: They want delivery split over two quarters.", "Mar 3, 3:12 PM")}
  ${entry("Sample data added the deal", "", "Dec 4, 2025, 8:00 AM")}</ul></section></div></div>`;

const form = () =>
  `${table()}<dialog><h2>Add deal</h2><div class="fields"><label class="wide">Name<input></label><label>Organization<select><option>None</option></select></label><label>Contact<select><option>None</option></select></label><label>Stage<select><option>New</option></select></label><label>Value in US dollars<input class="num" value="0"></label><label>Chance of closing, %<input class="num" value="10"></label><label>Close date<input type="date" value="2026-04-09"></label></div><div class="buttons"><button class="outlined">Cancel</button><button>Save deal</button></div></dialog>`;

const views = { dashboard, pipeline, deals: table, deal, form };
document.getElementById("main").innerHTML = (
  views[view] ?? (() => "<h1>Same layout as Deals</h1>")
)();
document.querySelector("dialog")?.showModal();
