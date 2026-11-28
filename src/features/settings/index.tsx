"use client";

import { Section } from "@/components/layout/page";
import { Account } from "./account";
import { DataSection } from "./data-section";
import { Preferences } from "./preferences";
import { QuestionBank } from "./question-bank";

export default function SettingsFeature() {
  return (
    <div className="flex flex-col gap-10">
      <Section
        id="questions"
        title="Checklist questions"
        description="Choose what you're asked each night. Turning a question off keeps it in your bank for later; your history never changes."
      >
        <QuestionBank />
      </Section>
      <Section id="preferences" title="Preferences" description="How the app looks and how it counts your days.">
        <Preferences />
      </Section>
      <Section id="data" title="Data & backup" description="Everything is stored privately in this browser.">
        <DataSection />
      </Section>
      <Section id="account" title="Account" description="Your sign-in details for this app.">
        <Account />
      </Section>
    </div>
  );
}
