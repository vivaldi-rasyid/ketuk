"use client";
import { useState } from "react";
import { login, register } from "@/app/actions";
import { Field, Form } from "@/components/forms";
export function Entry({ next }: { next: string }) {
  const [neu, set] = useState(false);
  return <>
    <h1>{neu ? "Create your account" : "Sign in"}</h1>
    <Form key={String(neu)} action={neu ? register : login} submit={neu ? "Create account" : "Sign in"}>
      <input type="hidden" name="next" value={next} />
      {neu && <Field label="Your name" name="name" autoComplete="name" required maxLength={60} />}
      <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={200} />
      <Field label="Password" name="password" type="password" autoComplete={neu ? "new-password" : "current-password"} minLength={neu ? 8 : undefined} hint={neu ? "At least 8 characters." : undefined} required />
    </Form>
    <p>{neu ? "Already have an account? " : "New here? Your first five leads are free. "}<button type="button" className="link" onClick={() => set(!neu)}>{neu ? "Sign in" : "Create an account"}</button></p>
  </>;
}
