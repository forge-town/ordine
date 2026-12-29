import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@repo/ui/form";
import { Input } from "@repo/ui/input";
import { useAuth } from "../../auth";
import { AuthShell } from "../../components/AuthShell";
import { GoogleIcon, SiGitHubIcon } from "../../components/icons";

type LoginFormValues = { email: string; password: string };

export const LoginPageContent = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { signInWithEmail, signInWithGitHub, signInWithGoogle } = useAuth();
  const [error, setError] = useState("");
  const loginSchema = useMemo(
    () =>
      z.object({
        email: z.email(t("auth.invalidEmail")),
        password: z.string().min(1, t("auth.passwordRequired")),
      }),
    [t],
  );

  const handleGitHubClick = () => signInWithGitHub("/");
  const handleGoogleClick = () => signInWithGoogle("/");

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const loading = form.formState.isSubmitting;

  const handleSubmit = async (values: LoginFormValues) => {
    setError("");
    const result = await signInWithEmail({ ...values, callbackURL: "/" });
    result.match(
      () => navigate({ to: "/" }),
      (submitError) => setError(submitError.message),
    );
  };

  return (
    <AuthShell>
      <Card className="w-full rounded-2xl py-6" variant="surface">
        <CardHeader className="px-6 pb-2 text-center">
          <CardTitle className="text-[19px] font-semibold tracking-[-0.025em]">
            {t("auth.signIn")}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6">
          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(handleSubmit)}>
              {error && (
                <div className="rounded-lg bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                  {error}
                </div>
              )}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs text-muted-foreground">
                      {t("auth.email")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="email"
                        className="h-10 rounded-lg"
                        placeholder="you@example.com"
                        type="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs text-muted-foreground">
                      {t("auth.password")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="current-password"
                        className="h-10 rounded-lg"
                        type="password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button className="mt-1 h-10 w-full rounded-lg" disabled={loading} type="submit">
                {loading ? t("auth.signingIn") : t("auth.signIn")}
              </Button>
            </form>
          </Form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] text-muted-foreground/75">
              {t("auth.or", { defaultValue: "or" })}
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              aria-label="GitHub"
              className="h-10 rounded-lg"
              title="GitHub"
              type="button"
              variant="outline"
              onClick={handleGitHubClick}
            >
              <SiGitHubIcon className="size-[18px] text-foreground" />
            </Button>
            <Button
              aria-label="Google"
              className="h-10 rounded-lg"
              title="Google"
              type="button"
              variant="outline"
              onClick={handleGoogleClick}
            >
              <GoogleIcon className="size-[18px]" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        {t("auth.noAccount")}{" "}
        <a
          className="font-medium text-foreground underline-offset-4 hover:underline"
          href="/sign-up"
        >
          {t("auth.signUp")}
        </a>
      </p>
    </AuthShell>
  );
};
