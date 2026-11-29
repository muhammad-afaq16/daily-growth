/**
 * Built-in question bank, transcribed from Question.txt.
 *
 * All 89 questions are seeded; only the 41 marked `active: true` are asked at
 * first. The rest stay in the bank and can be activated from Settings.
 * IDs are stable slugs so the bank can be matched/re-applied later.
 * Every question is phrased so that "yes" is the good answer.
 */
export const QUESTION_BANK_VERSION = 1;

export interface SeedQuestion {
  text: string;
  active?: boolean;
}

export interface SeedCategory {
  id: string;
  name: string;
  questions: SeedQuestion[];
}

export const QUESTION_BANK: readonly SeedCategory[] = [
  {
    id: "deen-salah",
    name: "Deen & Salah",
    questions: [
      { text: "Did I perform all five obligatory prayers today?", active: true },
      { text: "Did I perform Fajr on time?", active: true },
      { text: "Did I perform my prayers with concentration (Khushu)?", active: true },
      { text: "Did I pray in congregation whenever reasonably possible?" },
      { text: "Did I read the Holy Quran today?", active: true },
      { text: "Did I practice correct Quran pronunciation or Tajweed?" },
      { text: "Did I recite my morning and evening Adhkar?", active: true },
      { text: "Did I make sincere Dua today?" },
      { text: "Did I remember Allah throughout my day?" },
      { text: "Did I avoid intentionally delaying my prayers?" },
    ],
  },
  {
    id: "haya-character",
    name: "Haya & Character",
    questions: [
      { text: "Did I lower my gaze from inappropriate things?", active: true },
      { text: "Did I maintain modesty in my thoughts and actions?" },
      { text: "Did I avoid looking at inappropriate content?", active: true },
      { text: "Did I avoid unnecessary interaction with non-Mahram women?" },
      { text: "Did I maintain appropriate boundaries?" },
      { text: "Did I avoid backbiting (Gheebah)?", active: true },
      { text: "Did I avoid lying, even in small matters?", active: true },
      { text: "Did I speak respectfully to everyone?" },
      { text: "Did I control my anger?", active: true },
      { text: "Did I avoid judging or mocking others?" },
      { text: "Did I maintain humility instead of showing off?" },
      { text: "Did I protect other people's privacy and dignity?" },
    ],
  },
  {
    id: "self-control",
    name: "Self-Control & Discipline",
    questions: [
      { text: "Did I control my desires and temptations?" },
      { text: "Did I avoid unnecessary scrolling on social media?", active: true },
      { text: "Did I avoid wasting time on useless activities?" },
      { text: "Did I control my impulsive reactions?" },
      { text: "Did I avoid procrastination?", active: true },
      { text: "Did I stay away from habits I am trying to quit?", active: true },
      { text: "Did I maintain discipline even when I didn't feel motivated?" },
      { text: "Did I use my free time productively?" },
      { text: "Did I avoid making excuses for my mistakes?" },
      { text: "Did I take responsibility for my actions?" },
    ],
  },
  {
    id: "career-coding",
    name: "Career & Coding",
    questions: [
      { text: "Did I give my best effort at work today?", active: true },
      { text: "Did I learn something new technically?", active: true },
      { text: "Did I improve my programming skills?" },
      { text: "Did I understand the concepts behind the code I wrote?" },
      { text: "Did I solve a problem independently?" },
      { text: "Did I avoid blindly copying code without understanding it?" },
      { text: "Did I work on my personal development project?", active: true },
      { text: "Did I read technical documentation or explore something new?" },
      { text: "Did I use my working hours productively?" },
      { text: "Did I take responsibility for the quality of my work?" },
    ],
  },
  {
    id: "time-management",
    name: "Time Management",
    questions: [
      { text: "Did I wake up at my intended time?", active: true },
      { text: "Did I start my day without unnecessary delays?" },
      { text: "Did I follow my daily routine?" },
      { text: "Did I complete my most important tasks?", active: true },
      { text: "Did I avoid unnecessary distractions?" },
      { text: "Did I manage my time wisely?" },
      { text: "Did I maintain consistency in my commitments?" },
      { text: "Did I prepare for tomorrow?" },
      { text: "Did I avoid staying awake unnecessarily late?", active: true },
      { text: "Did I maintain a healthy balance between work and personal life?" },
    ],
  },
  {
    id: "parents-family",
    name: "Parents & Family",
    questions: [
      { text: "Did I speak respectfully to my parents?", active: true },
      { text: "Did I help my parents whenever needed?", active: true },
      { text: "Did I avoid raising my voice at my parents?" },
      { text: "Did I spend quality time with my family?" },
      { text: "Did I check whether my parents needed anything?" },
      { text: "Did I show patience with family members?" },
      { text: "Did I avoid unnecessary arguments?" },
      { text: "Did I make Dua for my parents?", active: true },
    ],
  },
  {
    id: "health",
    name: "Health & Physical Well-being",
    questions: [
      { text: "Did I eat healthy and nutritious food?" },
      { text: "Did I drink enough water?", active: true },
      { text: "Did I avoid unnecessary junk food?" },
      { text: "Did I exercise or engage in physical activity?", active: true },
      { text: "Did I maintain proper personal hygiene?" },
      { text: "Did I get sufficient sleep?", active: true },
      { text: "Did I take care of my physical appearance?" },
      { text: "Did I avoid neglecting my health?" },
    ],
  },
  {
    id: "honesty-accountability",
    name: "Honesty & Accountability",
    questions: [
      { text: "Was I honest in everything I said and did?", active: true },
      { text: "Did I fulfill my promises?", active: true },
      { text: "Did I complete my responsibilities sincerely?" },
      { text: "Did I admit my mistakes instead of hiding them?", active: true },
      { text: "Did I treat everyone fairly?" },
      { text: "Did I avoid taking advantage of anyone?" },
      { text: "Did I respect other people's time?" },
      { text: "Did I fulfill any financial or other obligations due today?" },
    ],
  },
  {
    id: "career-backend",
    name: "Backend Engineering (2 hours)",
    questions: [
      { text: "Did I study a backend engineering topic today?", active: true },
      { text: "Did I explain the topic in my own words?", active: true },
      { text: "Did I practise it with a small coding example?", active: true },
    ],
  },
  {
    id: "career-javascript",
    name: "JavaScript & Problem Solving (1.5 hours)",
    questions: [
      { text: "Did I practise JavaScript concepts today?", active: true },
      { text: "Did I solve coding problems independently?", active: true },
      { text: "Did I understand the logic behind my solutions?", active: true },
    ],
  },
  {
    id: "career-flowdeck",
    name: "Flowdeck Project (2 hours)",
    questions: [
      { text: "Did I make meaningful progress on Flowdeck today?", active: true },
      { text: "Did I write or improve code independently?", active: true },
      {
        text: "Did I understand the implementation rather than just copying it?",
        active: true,
      },
    ],
  },
  {
    id: "career-communication",
    name: "Communication & Interviews (30 minutes)",
    questions: [
      { text: "Did I practise speaking in English?", active: true },
      { text: "Did I answer technical or HR mock interview questions?", active: true },
    ],
  },
  {
    id: "career-job-search",
    name: "Job Search (30 minutes)",
    questions: [
      { text: "Did I search and apply for relevant job opportunities?", active: true },
      { text: "Did I follow up on any previous applications?", active: true },
    ],
  },
];
