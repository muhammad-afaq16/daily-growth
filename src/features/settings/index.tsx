"use client";

import { Section } from "@/components/layout/page";
import { Account } from "./account";
import { Preferences } from "./preferences";
import { QuestionBank } from "./question-bank";

export default function SettingsFeature() {
  return (
    <div className="flex flex-col gap-10">
      <Section id="questions">
        <QuestionBank />
      </Section>
      <Section
        id="preferences"
        title="Preferences"
        description="How the app looks and how it counts your days."
      >
        <Preferences />
      </Section>
      <Section
        id="account"
        title="Account"
      >
        <Account />
      </Section>
    </div>
  );
}
