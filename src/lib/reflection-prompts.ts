import type { ReflectionField } from "@/types";

export interface ReflectionPrompt {
  key: ReflectionField;
  /** The question, shown as the field label (from Question.txt). */
  question: string;
  /** Short name for compact displays (History). */
  title: string;
  placeholder: string;
  hint?: string;
}

export interface ReflectionSection {
  id: string;
  title: string;
  description: string;
  prompts: ReflectionPrompt[];
}

/** Ordered sections for the nightly reflection. Every field is optional. */
export const REFLECTION_SECTIONS: readonly ReflectionSection[] = [
  {
    id: "looking-back",
    title: "Looking back",
    description: "An honest look at how the day went.",
    prompts: [
      {
        key: "achievement",
        question: "What was my biggest achievement today?",
        title: "Biggest achievement",
        placeholder: "Something I did well, however small",
      },
      {
        key: "failure",
        question: "What was my biggest failure today?",
        title: "Biggest failure",
        placeholder: "Where I fell short",
      },
      {
        key: "disappointment",
        question: "Where did I disappoint myself?",
        title: "Where I disappointed myself",
        placeholder: "A moment I'm not proud of",
      },
      {
        key: "couldDoBetter",
        question: "What could I have done better?",
        title: "What I could have done better",
        placeholder: "One thing I would do differently",
      },
    ],
  },
  {
    id: "understanding",
    title: "Understanding myself",
    description: "Notice the patterns behind what happened.",
    prompts: [
      {
        key: "triggers",
        question: "What triggered my negative behaviour?",
        title: "Triggers and temptations",
        placeholder: "Situations, feelings or people that led me off track",
      },
      {
        key: "hurtOthers",
        question: "Did I hurt anyone, knowingly or unknowingly?",
        title: "Did I hurt anyone?",
        placeholder: "Words or actions I should make right",
      },
      {
        key: "lessons",
        question: "What did I learn today?",
        title: "Lessons learned",
        placeholder: "Something I understand better now",
      },
    ],
  },
  {
    id: "gratitude",
    title: "Gratitude",
    description: "Alhamdulillah for what was given.",
    prompts: [
      {
        key: "gratitude",
        question: "What am I grateful for today?",
        title: "Gratitude",
        placeholder: "Blessings, people, moments",
      },
    ],
  },
  {
    id: "going-forward",
    title: "Going forward",
    description: "Turn today's lessons into action.",
    prompts: [
      {
        key: "stopDoing",
        question: "What is one thing I should stop doing?",
        title: "Stop doing",
        placeholder: "A habit to let go of",
      },
      {
        key: "startDoing",
        question: "What is one thing I should start doing?",
        title: "Start doing",
        placeholder: "A habit to build",
      },
      {
        key: "tomorrowGoal",
        question: "What is my main goal for tomorrow?",
        title: "Tomorrow's main goal",
        placeholder: "One clear, achievable goal",
        hint: "This appears on tomorrow's dashboard as your focus.",
      },
    ],
  },
];

export const REFLECTION_PROMPTS: readonly ReflectionPrompt[] = REFLECTION_SECTIONS.flatMap(
  (section) => section.prompts
);
