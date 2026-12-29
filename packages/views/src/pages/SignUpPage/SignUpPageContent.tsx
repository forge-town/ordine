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

type SignUpFormValues = { name: string; email: string; password: string };

export const SignUpPageContent = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { signUpWithEmail } = useAuth();
  const [error, setError] = useState("");
  const signUpSchema = useMemo(
    () =>
      z.object({
        name: z.string().min(1, t("auth.nameRequired")),
        email: z.email(t("auth.invalidEmail")),
        password: z.string().min(8, t("auth.passwordMin")),
      }),
    [t],
  );

  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const loading = form.formState.isSubmitting;

  const handleSubmit = async (values: SignUpFormValues) => {
    setError("");
    const result = await signUpWithEmail({ ...values, callbackURL: "/" });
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
            {t("auth.createAccount")}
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
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs text-muted-foreground">
                      {t("auth.name")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="name"
                        className="h-10 rounded-lg"
                        placeholder={t("auth.namePlaceholder")}
                        type="text"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                        autoComplete="new-password"
                        className="h-10 rounded-lg"
                        placeholder={t("auth.passwordPlaceholder")}
                        type="password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button className="mt-1 h-10 w-full rounded-lg" disabled={loading} type="submit">
                {loading ? t("auth.creatingAccount") : t("auth.createAccount")}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        {t("auth.hasAccount")}{" "}
        <a className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">
          {t("auth.signIn")}
        </a>
      </p>
    </AuthShell>
  );
};
