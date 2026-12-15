"use client";

import { useActionState, useState } from "react";
import { Button, Card, Hint, Input, Label, Notice } from "@/components/ui";
import { initialResult } from "@/server/actions-result";
import { signIn, signUp } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginState, loginAction, loginPending] = useActionState(signIn, initialResult);
  const [signupState, signupAction, signupPending] = useActionState(signUp, initialResult);
  const state = mode === "login" ? loginState : signupState;
  const pending = loginPending || signupPending;

  return (
    <Card>
      <div role="tablist" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-bg p-1 text-sm">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-10 rounded-lg ${mode === m ? "bg-surface-2 text-fg" : "text-muted"}`}
          >
            {m === "login" ? "Entrar" : "Crear cuenta"}
          </button>
        ))}
      </div>

      <form action={mode === "login" ? loginAction : signupAction} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div>
          <Label htmlFor="email">Correo</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
          {mode === "signup" ? <Hint>Mínimo 8 caracteres, con letras y números.</Hint> : null}
        </div>
        {!state.ok ? <Notice tone="danger">{state.error}</Notice> : null}
        {state.ok && state.message ? <Notice tone="ok">{state.message}</Notice> : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Un momento…" : mode === "login" ? "Entrar" : "Crear cuenta"}
        </Button>
      </form>
    </Card>
  );
}
