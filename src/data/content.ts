/* Everything the site says about Shashwat. Edit here, not in the components. */

export const PERSON = {
  name: "Shashwat Karn",
  first: "SHASHWAT",
  last: "KARN",
  line: "I build software that shows its working.",
  intro:
    "Computer science at VIT Vellore, class of 2028. This is one lap of a circuit: every turn is something I made, and most of them run right here on the page.",
  email: "shashwat.karn@icloud.com",
  linkedin: "https://www.linkedin.com/in/karnshashwat/",
  github: "https://github.com/SHASHWATKARN26",
  portraitAlt: "Shashwat Karn, in a navy suit and blue-framed glasses",
};

export type Demo = "pole" | "stats" | "routing" | "optimizer" | "worlds" | "legal" | "tracker";

export type Chapter = {
  id: string;
  turn: string;
  kicker: string;
  title: string;
  lede: string;
  body?: string[];
  points?: { b: string; t: string }[];
  numbers?: { v: string; l: string }[];
  stack?: string;
  note?: string;
  links?: { label: string; href: string }[];
  demo?: Demo;
  shot?: { src: string; alt: string; w: number; h: number; href: string };
};

export const CHAPTERS: Chapter[] = [
  {
    id: "real-lap",
    turn: "T1",
    kicker: "Cold open · Yas Marina",
    title: "A real pole lap, measured",
    lede: "Abu Dhabi, 5 December 2026. Isack Hadjar took his first Formula 1 pole by 0.117 seconds from Kimi Antonelli. Here are both laps, released from the start line together.",
    body: [
      "Antonelli was quicker to the first timing point and had the higher top speed, 328 km/h to 323. Hadjar won it in the last sector. Reading laps like this is what my two Formula 1 projects are for.",
    ],
    note: "Timing and car data from OpenF1, sampled about four times a second, so positions between samples are estimated. An unofficial student project, not associated with Formula 1.",
    links: [{ label: "OpenF1", href: "https://openf1.org/" }],
    demo: "pole",
  },
  {
    id: "lap-statistics",
    turn: "T2",
    kicker: "Data · Statistics",
    title: "F1 Probability and Statistics",
    lede: "Pick a season, a race, two drivers and two teams. The app downloads the real lap data, runs the statistics and prints the key formulas beside the results, so each number can be traced back to its method.",
    body: [
      "It fits four distributions: normal to lap times, binomial to podiums, Poisson to pit stops and exponential to the gaps between mechanical failures. Data comes from FastF1, seasons 2018 to 2025.",
    ],
    stack: "Python, FastAPI, pandas, SciPy, scikit-learn, React, Plotly.js. Built with Aryan Anand, 2026.",
    links: [{ label: "Read the code", href: "https://github.com/SHASHWATKARN26/F1_PROBABILITY" }],
    demo: "stats",
  },
  {
    id: "driver-comparison",
    turn: "T3",
    kicker: "Full stack · AI routing",
    title: "F1 Statistics Analyzer",
    lede: "Compares two drivers or two constructors across a season: points, wins, podiums, average finish and retirements, race by race. Its chatbot asks an AI model only when nothing cheaper can answer.",
    body: [
      "The API key stays on the server and never reaches the browser. Repeated questions are answered from a cache in the browser, and for five minutes on the server.",
    ],
    stack: "React 19, Recharts, Node.js, Express 5, Jolpica F1 API. Built with Aryan Anand, 2026.",
    links: [{ label: "Read the code", href: "https://github.com/SHASHWATKARN26/F1VITE" }],
    demo: "routing",
  },
  {
    id: "code-optimizer",
    turn: "T4",
    kicker: "Systems · Compilers",
    title: "Mutation Optimizer",
    lede: "A small compiler that improves arithmetic programs by trying changes, running each new version against the original, and throwing away any that alter the output.",
    numbers: [
      { v: "252 of 252", l: "programs matched the original on stored inputs" },
      { v: "1,924", l: "candidate programs generated and checked" },
      { v: "30.83%", l: "average cut in weighted cost" },
    ],
    note: "Results from the saved benchmark of the full project. Matching outputs is evidence, not proof, that two programs are the same.",
    stack: "Python. Team of four, Compiler Design lab.",
    links: [{ label: "Read the code", href: "https://github.com/SHASHWATKARN26/mutation-optimizer" }],
    demo: "optimizer",
  },
  {
    id: "recourse-research",
    turn: "T5",
    kicker: "Research · Causal ML",
    title: "Advice that still works in the real world",
    lede: "When a model turns down a loan, the usual explanation names the smallest change that would flip the answer. But changing one thing moves others, so the advice can fail. This work tests each plan across many plausible versions of cause and effect, then attaches a certificate of how often it holds.",
    body: [
      "“Beyond Counterfactual Validity: Certified Causal Recourse for Actionability and Reliability Under Model Uncertainty”. Second of six authors, manuscript for IEEE Access, 2026. The study covers three public datasets and 240 completed runs.",
    ],
    stack: "With Rishabh Kumar, Vicky Kumar Singh, Priyadharsini M, Naga Priyadarsini R and Bhawana Tyagi, VIT Vellore.",
    links: [{ label: "Read the code and paper", href: "https://github.com/rishbCLN/cac-blackbox-to-action" }],
    demo: "worlds",
  },
  {
    id: "legal-assistant",
    turn: "T6",
    kicker: "Live client work",
    title: "AI Legal Assistant",
    lede: "A live website for an advocate at the Patna High Court, with a chatbot that answers general questions about Indian law and court procedure. Write to it in Hindi and it replies in Hindi.",
    points: [
      { b: "It knows when to stop.", t: "Specific cases are referred to the chamber, not answered by the bot." },
      { b: "It is built to be left online.", t: "The API key stays on the server, requests are checked for size and format, and messages are escaped before they appear." },
      { b: "It takes enquiries.", t: "A form sends consultation requests to the chamber, and says so if one fails." },
    ],
    stack: "HTML, CSS, JavaScript, Node.js serverless function, Netlify, OpenRouter. December 2025 to March 2026.",
    links: [
      { label: "Visit the live site", href: "https://drbidhuranjan.netlify.app/" },
      { label: "Read the code", href: "https://github.com/SHASHWATKARN26/advocate-website" },
    ],
    shot: { src: "/legal.jpg", alt: "Home page of the advocate's website, with a photograph of the Patna High Court", w: 1100, h: 825, href: "https://drbidhuranjan.netlify.app/" },
  },
  {
    id: "placement-tracker",
    turn: "T7",
    kicker: "Product · Adaptive testing",
    title: "Placement Preparation Tracker",
    lede: "Most placement prep is a spreadsheet of solved problems. This app measures how ready you are with adaptive tests, plans the week around your gaps, and keeps every application in one place.",
    body: [
      "Ability and question difficulty share one scale, as in item response theory, and update after every answer. The roadmap never puts a topic before its prerequisites, and 32 tests check rules like that one.",
    ],
    stack: "HTML, CSS, JavaScript, Node.js, SQLite, with no packages to install. The test here is a small version made for this page; the screenshot shows sample data.",
    links: [{ label: "Read the code", href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker" }],
    demo: "tracker",
    shot: { src: "/tracker.jpg", alt: "Dashboard showing 65% readiness for software engineer roles, a skill sheet of filled bubbles and this week's study tasks, with sample data", w: 1100, h: 726, href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker" },
  },
];

export const JOBS = [
  { when: "Feb to Mar 2026", what: "Python Programming Intern, Decodelabs", note: "Wrote automation scripts and reusable utilities in Python, and made existing code more efficient." },
  { when: "May 2024 to Jul 2025", what: "Code Mentor Intern, Clarify Knowledge", note: "Taught data structures, algorithms and programming fundamentals in regular coding sessions." },
  { when: "2024 to 2028", what: "B.Tech Computer Science, VIT Vellore", note: "CGPA 8.53." },
  { when: "2022 to 2024", what: "Class XII, St. Michael's High School, Patna", note: "86%." },
];

export const KIT = [
  { k: "Languages", v: "Java, Python, C, C++, JavaScript" },
  { k: "Web", v: "React, Django, HTML, CSS" },
  { k: "Backend", v: "Node.js, REST APIs, SQL, MongoDB" },
  { k: "Foundations", v: "Data structures and algorithms, object-oriented programming" },
  { k: "Everyday", v: "Git, GitHub, Postman, VS Code" },
];

export const REEL = [
  { img: "/tracker.jpg", alt: "Tracker dashboard with a skill sheet of filled bubbles", h: "Know how ready you are", p: "The Placement Preparation Tracker turns test results into one readiness score and a skill sheet.", href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker", cta: "See the project" },
  { img: "/s-test.jpg", alt: "An assessment question about the order letters are printed", h: "Every answer picks the next question", p: "138 questions on 23 topics. The test moves to the difficulty that tells it the most about you.", href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker", cta: "See the project" },
  { img: "/s-roadmap.jpg", alt: "A twelve week roadmap with reasons for each topic", h: "A plan that explains itself", p: "Each week fits the hours you have, respects prerequisites and says why a topic is there.", href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker", cta: "See the project" },
  { img: "/s-analytics.jpg", alt: "Analytics page in the dark theme with charts of study time and readiness", h: "Progress you can see", p: "Study time, readiness and accuracy, in charts written by hand with no chart library.", href: "https://github.com/SHASHWATKARN26/placement-preparation-tracker", cta: "See the project" },
  { img: "/legal.jpg", alt: "Home page of the advocate website", h: "A live site for a Patna advocate", p: "Built for a practising lawyer at the High Court, with an enquiry form that reaches the chamber.", href: "https://drbidhuranjan.netlify.app/", cta: "Visit the site" },
  { img: "/s-chat.jpg", alt: "The legal assistant greeting a visitor", h: "Legal answers in two languages", p: "The assistant explains Indian law in English or Hindi and passes specific cases to the chamber.", href: "https://drbidhuranjan.netlify.app/", cta: "Visit the site" },
];

export const BRIEF = [
  { b: "Research", t: "Second of six authors on a causal recourse manuscript for IEEE Access." },
  { b: "Live client work", t: "Website and bilingual AI assistant for a Patna High Court advocate." },
  { b: "Data and full-stack", t: "Two Formula 1 analysis apps, in Python with FastAPI and in React with Node.js." },
  { b: "Product", t: "Placement Preparation Tracker: adaptive tests, personal roadmaps and an application board." },
  { b: "Systems", t: "A code optimizer that checks every rewrite: 252 of 252 benchmark programs matched the original on stored inputs." },
  { b: "Experience", t: "Python intern at Decodelabs, 2026. Code mentor at Clarify Knowledge, 2024 to 2025." },
  { b: "Skills", t: "Java, Python, C, C++, JavaScript, React, Django, Node.js, SQL, MongoDB, data structures and algorithms." },
];

/* The end credits: only people and sources named elsewhere on the site. */
export const CREDITS: { role: string; names: string[] }[] = [
  { role: "Written, designed and built by", names: ["Shashwat Karn"] },
  { role: "Formula 1 projects, with", names: ["Aryan Anand"] },
  { role: "Certified causal recourse, with", names: ["Rishabh Kumar", "Vicky Kumar Singh", "Priyadharsini M", "Naga Priyadarsini R", "Bhawana Tyagi"] },
  { role: "Mutation Optimizer", names: ["A team of four, Compiler Design lab"] },
  { role: "Timing and car data", names: ["OpenF1", "FastF1", "Jolpica F1 API"] },
  { role: "Shot on", names: ["Next.js", "React Three Fiber", "WebGL"] },
];
