"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";

/** Card used by every auth screen while the session is being checked. */
export function AuthLoading({ label = "Checking your session…" }: { label?: string }) {
  return (
    <Card aria-busy>
      <CardContent className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Spinner /> {label}
      </CardContent>
    </Card>
  );
}

/** A finished state (success or failure) with one way forward. */
export function AuthMessage({
  icon,
  title,
  description,
  href,
  action,
  role,
}: {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  href: string;
  action: string;
  role?: "alert" | "status";
}) {
  return (
    <Card role={role}>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          <Link href={href} className={buttonVariants({ size: "sm" })}>
            {action}
          </Link>
        }
      />
    </Card>
  );
}

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
}

export function Field({
  id,
  label,
  hint,
  ...input
}: React.ComponentProps<"input"> & { id: string; label: string; hint?: string }) {
  const isPassword = input.type === "password";
  const [visible, setVisible] = useState(false);
  const field = (
    <Input
      id={id}
      name={id}
      aria-describedby={hint ? `${id}-hint` : undefined}
      required
      {...input}
      type={isPassword && visible ? "text" : input.type}
      className={cn(isPassword && "pr-10", input.className)}
    />
  );
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {isPassword ? (
        <div className="relative">
          {field}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
      ) : (
        field
      )}
      {hint && (
        <p id={`${id}-hint`} className="type-caption text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Reads a text field from a submitted form. */
export function formValue(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
