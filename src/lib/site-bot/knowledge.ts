import { CONTACT_PHONE } from "@/lib/contact";

/**
 * What the site assistant knows. Only public facts about Student Pass: no personal data,
 * no admin or partner-internal details. Keep answers short; links must be in SITE_LINKS.
 */
export const SITE_LINKS = {
  home: { label: "Home", href: "/" },
  signup: { label: "Create your pass", href: "/signup" },
  login: { label: "Sign in", href: "/login" },
  pass: { label: "My Pass", href: "/pass" },
  offers: { label: "Student offers", href: "/offers" },
  coffee: { label: "Coffee Redeem", href: "/coffee" },
  shop: { label: "Student Shop", href: "/shop" },
  pay: { label: "Pay", href: "/pay" },
  rewards: { label: "Pass Points", href: "/rewards" },
  campus: { label: "Campus Life", href: "/campus" },
  life: { label: "Jobs, housing & more", href: "/life" },
  institutions: { label: "Brain OS", href: "/for-institutions" },
  pathfinder: { label: "Path finder", href: "/pathfinder" },
  account: { label: "Account", href: "/account" },
  privacy: { label: "Privacy", href: "/privacy" },
  call: { label: `Call ${CONTACT_PHONE}`, href: "tel:+94773439429" },
} as const;
export type LinkKey = keyof typeof SITE_LINKS;

export interface Faq { id: string; title: string; keywords: string[]; answer: string; links: LinkKey[] }

export const FAQ: Faq[] = [
  {
    id: "about", title: "What is Student Pass?",
    keywords: ["student pass", "about", "super app", "what is", "company", "who runs", "who are you", "tell me"],
    answer: "Student Pass is Sri Lanka’s student super app. One verified pass gets you student offers, student prices in the Student Shop, fee payments, Pass Points rewards and Campus Life, wherever you study in Sri Lanka. It’s run by Student Pass (Pvt) Ltd.",
    links: ["signup", "offers"],
  },
  {
    id: "signup", title: "How do I sign up?",
    keywords: ["sign up", "signup", "register", "join", "create an account", "create account", "get a pass", "get started", "how to start"],
    answer: "Tap “Create your pass”, choose your institution, add your student number (as shown on your student ID), then your name, email and a password. Your institution then checks you’re a student. Once they approve you, your pass is active.",
    links: ["signup", "login"],
  },
  {
    id: "verify", title: "Verification pending",
    keywords: ["pending", "verification", "verify", "approved", "approve", "waiting", "not active", "activate", "rejected"],
    answer: "“Verification pending” means your institution hasn’t approved your pass yet. Your institution’s staff review new students in their portal, and your pass activates as soon as they approve you. If it’s taking long, contact your institution or call us.",
    links: ["pass", "call"],
  },
  {
    id: "pass", title: "How does the pass work?",
    keywords: ["my pass", "qr", "qr code", "scan", "pass work", "digital pass", "student card"],
    answer: "Open My Pass and show the QR at a partner’s till. The QR refreshes every 30 seconds and never carries your name, institution or balances, so screenshots can’t be reused. Your pass works in the browser today.",
    links: ["pass"],
  },
  {
    id: "offers", title: "Student offers",
    keywords: ["offer", "offers", "discount", "discounts", "deal", "deals", "save", "cheap", "promo", "food", "movie", "cinema"],
    answer: "Student offers are discounts at partner merchants for verified students. Browse them on the Offers page, then show your pass at the till: one scan applies the offer.",
    links: ["offers"],
  },
  {
    id: "coffee", title: "Free or discounted Barista coffee",
    keywords: ["coffee", "barista", "free coffee", "latte", "cappuccino", "drink", "cafe", "café", "week"],
    answer: "Verified students of participating institutions get one Barista coffee a week (up to 4 a month and 48 a year). Open Coffee Redeem and show the QR at any Barista counter; it refreshes every 60 seconds, so screenshots won’t work. If your institution pays for the programme the coffee is free; otherwise you get 25% off.",
    links: ["coffee"],
  },
  {
    id: "shop", title: "Student Shop",
    keywords: ["shop", "buy", "laptop", "product", "products", "reserve", "reservation", "student price", "student prices"],
    answer: "The Student Shop lists products from partner merchants at student prices. Reserve an item in the app, then pay and collect it at the merchant, who scans your pass. There’s no online payment in the shop.",
    links: ["shop"],
  },
  {
    id: "pay", title: "Paying fees",
    keywords: ["pay", "fee", "fees", "invoice", "payment", "card", "payhere", "tuition"],
    answer: "Pay shows the invoices your institution issues to you and lets you pay them. Card payments are handled securely by PayHere; Student Pass never sees or stores your card number.",
    links: ["pay"],
  },
  {
    id: "rewards", title: "Pass Points",
    keywords: ["points", "rewards", "reward", "pass points", "earn", "redeem points"],
    answer: "You earn Pass Points for every offer you redeem at the till, every fee you pay (per LKR 1,000) and every shop order you collect (per LKR 100). Spend them on rewards on the Pass Points page.",
    links: ["rewards"],
  },
  {
    id: "campus", title: "Campus Life",
    keywords: ["campus", "campus life", "timetable", "class", "classes", "assignment", "assignments", "grades", "notices", "events", "clubs", "lms"],
    answer: "Campus Life brings your timetable, classes, assignments, grades, notices, events and clubs into one place, for students of partner institutions.",
    links: ["campus"],
  },
  {
    id: "life", title: "Jobs and housing",
    keywords: ["job", "jobs", "internship", "housing", "boarding", "room", "accommodation", "part time"],
    answer: "Jobs, housing & more lists part-time work that fits your timetable and places to live near campus, posted by your institution and partners. When you apply, your name, email and institution are shared with the poster.",
    links: ["life"],
  },
  {
    id: "pathfinder", title: "Career path finder",
    keywords: ["career", "careers", "path", "pathway", "future", "after o/l", "after a/l", "o/l", "a/l", "what should i study", "become", "quiz", "aptitude"],
    answer: "The path finder is for students after O/L or A/L. Answer five quick questions about your results and what you enjoy, and it shows careers that could suit you and the skills to start building. It’s free, with no sign-up.",
    links: ["pathfinder"],
  },
  {
    id: "loans", title: "Student loans",
    keywords: ["loan", "loans", "borrow", "finance", "insurance", "wallet"],
    answer: "Student loans, the wallet and insurance are coming with licensed partners. They aren’t available yet; we’ll announce them in the app when they launch.",
    links: [],
  },
  {
    id: "institutions", title: "For institutions",
    keywords: ["brain os", "brain", "inspire brain", "institution", "institutions", "university", "college", "school", "campus partner", "crm", "admissions", "white label", "institution os", "partner with"],
    answer: "Brain OS is the intelligent system that runs a whole campus, powered by Inspire Brain. It gives every role AI recommendations with reasons, plus Campus Life, LMS, CRM, admissions, fees and a management board, all under the institution’s own brand. Institutions license only what they need and can request a demo on the Brain OS page.",
    links: ["institutions", "call"],
  },
  {
    id: "merchants", title: "For merchants",
    keywords: ["merchant", "a merchant", "as a merchant", "my business", "business", "list my", "become a partner", "sell", "advertise", "restaurant", "own a", "shop owner", "partner with you"],
    answer: "Merchants can reach every verified student in Sri Lanka. One scan applies your offer at the till, with clear reconciliation and no rosters or fraud. Call us to become a partner.",
    links: ["call"],
  },
  {
    id: "app", title: "Mobile app",
    keywords: ["android", "ios", "iphone", "play store", "app store", "download", "mobile app", "install"],
    answer: "The Student Pass iOS and Android apps are coming soon. You can start today on the web: your pass works in your phone’s browser.",
    links: ["signup"],
  },
  {
    id: "password", title: "Password and account",
    keywords: ["password", "forgot", "reset", "change password", "login problem", "can't sign in", "cannot login", "email change"],
    answer: "You can change your password under Account once you’re signed in. If you can’t sign in, contact your institution or call us and we’ll help.",
    links: ["account", "call"],
  },
  {
    id: "privacy", title: "Privacy and data",
    keywords: ["privacy", "data", "safe", "secure", "security", "personal", "delete", "information"],
    answer: "We don’t sell personal data or use it for third-party advertising. Merchants only see your first name, institution and the benefit being redeemed. The full details are in our privacy policy.",
    links: ["privacy"],
  },
  {
    id: "contact", title: "Contact us",
    keywords: ["contact", "phone", "call", "number", "support", "talk to", "human", "hotline", "whatsapp", "customer care"],
    answer: `You can call Student Pass on ${CONTACT_PHONE}.`,
    links: ["call"],
  },
];
