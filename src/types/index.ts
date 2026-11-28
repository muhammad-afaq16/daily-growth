export interface Category {
  id: string;
  name: string;
  icon: string;
  order: number;
  archived: boolean;
}

export interface Question {
  id: string;
  categoryId: string;
  text: string;
  goodAnswer: "yes" | "no"; 
  active: boolean;
  order: number;
}

export interface DailyResponse {
  id: string;
  date: string; // "2026-11-28"
  questionId: string;
  // us din ki copy, taake history change na ho
  questionText: string;
  categoryId: string;
  categoryName: string;
  goodAnswer: "yes" | "no";
  status: "yes" | "no" | "na";
}

export interface DailyJournal {
  id: string;
  date: string;
  achievement: string;
  failure: string;
  triggers: string;
  lessons: string;
  gratitude: string;
  tomorrowGoal: string;
}