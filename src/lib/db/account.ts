import { queryClient } from "@/lib/data-cache";
import { categoryToRow, questionToRow } from "./rows";
import { DEFAULT_DAY_START_HOUR, QUESTION_BANK_VERSION, buildQuestionBank } from "./seed";
import { SETTINGS_KEY, loadSettings } from "./settings";
import { supabase, unwrap } from "./supabase";

/**
 * Makes sure the signed-in account has its settings and, for a brand-new
 * account, the built-in question bank, then loads the settings into the
 * cache (every screen needs them to know "today"). Runs once per session
 * before the app renders.
 *
 * `bootstrap_user` is idempotent and only seeds questions into an account
 * that has none, so a second tab racing this call can't duplicate anything.
 */
export async function ensureAccount(): Promise<true> {
  const existing = unwrap(await supabase().from("user_settings").select("user_id").maybeSingle());
  if (!existing) {
    const { categories, questions } = buildQuestionBank(Date.now());
    unwrap(
      await supabase().rpc("bootstrap_user", {
        p_categories: categories.map(categoryToRow),
        p_questions: questions.map(questionToRow),
        p_settings: {
          day_start_hour: DEFAULT_DAY_START_HOUR,
          week_starts_on: 1, // Monday
          question_bank_version: QUESTION_BANK_VERSION,
        },
      })
    );
  }
  await queryClient.fetchQuery({ queryKey: SETTINGS_KEY, queryFn: loadSettings, staleTime: 0 });
  return true;
}
