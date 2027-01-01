/** Content for the Brain OS page. Example data only; labelled as such on the page. */

export const ROLES: [role: string, rec: string, why: string][] = [
  ["Students", "Take the Unit 4 practice test tonight.", "Your last two quiz scores dropped, and the next assignment covers the same topic."],
  ["Lecturers", "Spend 10 minutes on funding before round 3.", "Most teams run out of cash at this point in the simulator."],
  ["Counsellors", "Call this lead first.", "The enquiry came in today, and interest fades quickly after 24 hours."],
  ["Finance", "Offer a three-part instalment plan.", "This student is 41 days overdue and is starting to miss classes."],
  ["HR", "Plan a 30-day support check-in.", "Marking is running late, and the workload is above the team average."],
  ["Leadership", "Run a catch-up week for evening cohorts.", "Attendance fell after a lecturer change, and retention is at risk."],
];

export const ASK: [q: string, a: string][] = [
  ["Why did attendance drop this week?", "Two evening cohorts caused most of it. Both changed lecturer in the middle of a unit. Start with the nine students who missed three classes."],
  ["Will we reach our student goal?", "At the current pace you finish just short. Faster first calls to new enquiries would close most of the gap."],
  ["Which fees are at risk?", "Six students are overdue and missing classes. An instalment offer before the 15th is the best first step."],
];

export type Row = [title: string, sub: string, action: string, act?: boolean];
export interface Module {
  name: string; tag: string; soon?: boolean; img?: string; alt?: string;
  features: string[]; window: { title: string; kpis?: [string, string][]; bars?: number[]; rows: Row[] };
}

export const MODULES: Module[] = [
  {
    name: "Inspire Brain", tag: "The intelligence that connects everything.", img: "office", alt: "Team reviewing a dashboard together",
    features: ["Ask anything across your data", "AI briefing for every role", "Recommendations with reasons", "Signals when something changes", "Enrolment and revenue forecasts", "Insight on every page", "AI assistant for students and enquiries"],
    window: { title: "Morning briefing", rows: [["Growth", "Enquiries are up. First calls are slow.", "Act", true], ["Retention", "Two evening cohorts need attention", "Act", true], ["Finance", "Collections are on track", "Fine"], ["People", "One lecturer is over capacity", "Review", true]] },
  },
  {
    name: "Student LMS", tag: "Learning that students want to open.", img: "campus", alt: "Students on campus",
    features: ["Campus Life app with a daily plan", "Courses, lessons and progress", "Classes, timetable and calendar", "Assignments and grades", "Attendance", "Pass Points, perks and the Student Shop", "Fee payments", "Notices, events and clubs", "Digital student ID"],
    window: { title: "Today", rows: [["Watch the class recap", "12 minutes", "Done"], ["Practice test, Unit 4", "15 minutes", "Start", true], ["Submit your draft", "Assignment 2, due Friday", "Upload", true], ["Marketing essentials", "78% complete", "Distinction"]] },
  },
  {
    name: "Lecturer LMS", tag: "Less admin. More teaching.",
    features: ["Course studio with lessons and content", "Assignments with marking from Fail to Distinction", "Class lists and live attendance", "Award points to students", "Announcements to your classes"],
    window: { title: "Lecturer studio", rows: [["Online class", "Today, 6:30 PM", "Start", true], ["Assignment 2", "42 of 48 submitted", "Mark", true], ["Attendance, Cohort B", "44 of 48 present", "Saved"]] },
  },
  {
    name: "Academic admin", tag: "Programmes, classes and records in order.",
    features: ["Programmes and courses", "Student verification and records", "Staff and roles", "Academic calendar and events", "Attendance reports", "Announcements by audience", "White-label branding and settings"],
    window: { title: "This term", kpis: [["18", "Classes"], ["12", "Lecturers"], ["96%", "Timetabled"]], rows: [["New students", "32 waiting for verification", "Review", true], ["Attendance alert", "4 students below 70%", "View", true]] },
  },
  {
    name: "CRM and admissions", tag: "From first enquiry to first class.", img: "family", alt: "Counsellor talking with a student and her family",
    features: ["Lead inbox and pipeline board", "AI lead priority and next best action", "Applications and offers", "Enquiry form and AI assistant on your site", "Counsellor targets", "Funnel and market insight"],
    window: { title: "Admissions pipeline", kpis: [["64", "Enquiries"], ["28", "Applied"], ["17", "Enrolled"]], rows: [["New computing enquiry", "Came in today", "Call first", true], ["Asked about fees twice", "Warm lead", "Book call", true]] },
  },
  {
    name: "Finance", tag: "Know what is paid, due and at risk.",
    features: ["Student invoices and instalments", "Payment links and card payments", "Overdue fees and payment risk", "Partner settlements, like Barista coffee", "Revenue forecast"],
    window: { title: "Fees this month", kpis: [["92%", "Collected"], ["41", "Due soon"], ["6", "Overdue"]], rows: [["Instalment 2", "Reminder sent", "Due in 3 days"], ["Overdue fees", "6 students", "Follow up", true]] },
  },
  {
    name: "Management board", tag: "The whole campus on one screen.",
    features: ["Command centre for leadership", "Progress to student goal", "Dropout early warning", "Enrolment funnel and finance", "Academic trends", "Decision queue"],
    window: { title: "Command centre", kpis: [["412", "Students"], ["84%", "Attendance"], ["76%", "Retention"]], bars: [42, 50, 57, 66, 78, 92], rows: [["Evening cohort falling behind", "Suggested: catch-up week", "Decide", true]] },
  },
  {
    name: "HR and payroll", tag: "Look after your people properly.", soon: true,
    features: ["Staff directory and attendance", "Leave management", "Payroll with EPF, ETF and APIT", "Performance and workload view"],
    window: { title: "HR overview", kpis: [["14", "In office"], ["6", "Remote"], ["3", "On leave"]], rows: [["Monthly payroll", "EPF, ETF and APIT calculated", "Review", true], ["Leave requests", "2 waiting", "Open", true]] },
  },
];

export const FAQ: [q: string, a: string][] = [
  ["What is Brain OS?", "A campus management system with AI at its centre. Inspire Brain is the intelligence inside it. The LMS, CRM, admissions, finance and management board all connect to it."],
  ["How does a campus get it?", "Request a demo below. Brain OS is set up under your institution’s own name and brand, and you license only the modules you need."],
  ["Does the AI make decisions?", "No. It recommends the next step and explains why. Your people decide."],
  ["What do students get?", "Campus Life: their timetable, classes, assignments, grades, fees, notices and events, plus a verified Student Pass for offers and rewards."],
];
