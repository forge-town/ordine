import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Result, ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";

const parseServerUrl = Result.fromThrowable(
  (raw: string) => {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }

    return parsed.origin;
  },
  () => "invalid",
);

export const RemoteWorkspaceForm = () => {
  const { t } = useTranslation();
  const [serverUrl, setServerUrl] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleServerUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    setServerUrl(event.target.value);
    if (error) setError(null);
    if (notice) setNotice(null);
  };
  const handleEmailChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
    if (error) setError(null);
  };
  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
    if (error) setError(null);
  };
  const handleTogglePasswordVisibility = () => setShowPassword((current) => !current);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const origin = parseServerUrl(serverUrl.trim());
    if (origin.isErr()) {
      setError(t("executionUi.remoteInvalidUrl"));

      return;
    }
    if (!email.trim() || !password) {
      setError(t("executionUi.remoteMissingCredentials"));

      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    void ResultAsync.fromPromise(
      fetch(`${origin.value}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(t("executionUi.remoteSignInFailed"));
        }

        return response;
      }),
      (failure) =>
        failure instanceof Error ? failure.message : t("executionUi.remoteSignInFailed"),
    ).match(
      () => {
        setPending(false);
        setNotice(t("executionUi.remoteSignInSucceeded"));
      },
      (message) => {
        setPending(false);
        setError(message);
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-balance text-foreground">
          {t("executionUi.remoteWorkspaceTitle")}
        </h2>
        <p className="text-[13.5px] leading-relaxed text-pretty text-muted-foreground">
          {t("executionUi.remoteWorkspaceDesc")}
        </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label className="text-[13px] font-medium text-foreground" htmlFor="remote-server-url">
            {t("executionUi.remoteServerUrlLabel")}
          </Label>
          <Input
            autoComplete="url"
            className="h-10.5 rounded-xl border-input bg-surface-2/65 px-3.5 font-mono text-[13px] placeholder:font-sans placeholder:text-muted-foreground/70 focus-visible:bg-surface"
            id="remote-server-url"
            placeholder={t("executionUi.remoteServerUrlPlaceholder")}
            spellCheck={false}
            type="url"
            value={serverUrl}
            onChange={handleServerUrlChange}
          />
        </div>

        <div className="space-y-2">
          <Label className="text-[13px] font-medium text-foreground" htmlFor="remote-email">
            {t("executionUi.remoteEmailLabel")}
          </Label>
          <Input
            autoComplete="email"
            className="h-10.5 rounded-xl border-input bg-surface-2/65 px-3.5 text-[13.5px] placeholder:text-muted-foreground/70 focus-visible:bg-surface"
            id="remote-email"
            placeholder={t("executionUi.remoteEmailPlaceholder")}
            type="email"
            value={email}
            onChange={handleEmailChange}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-[13px] font-medium text-foreground" htmlFor="remote-password">
              {t("executionUi.remotePasswordLabel")}
            </Label>
            <Button
              className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
              size="xs"
              type="button"
              variant="ghost"
              onClick={handleTogglePasswordVisibility}
            >
              {showPassword ? t("executionUi.hideUrl") : t("executionUi.showUrl")}
            </Button>
          </div>
          <Input
            autoComplete="current-password"
            className="h-10.5 rounded-xl border-input bg-surface-2/65 px-3.5 text-[13.5px] placeholder:text-muted-foreground/70 focus-visible:bg-surface"
            id="remote-password"
            placeholder={t("executionUi.remotePasswordPlaceholder")}
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={handlePasswordChange}
          />
        </div>

        <div className="space-y-3 pt-2">
          <Button
            className="desktop-cta-btn h-10.5 w-full rounded-xl text-[13.5px] font-medium shadow-soft"
            disabled={pending || !serverUrl.trim() || !email.trim() || !password}
            type="submit"
          >
            {pending ? t("executionUi.remoteSigningIn") : t("executionUi.remoteSignInAction")}
          </Button>
          {error ? (
            <p
              className="text-center text-xs leading-relaxed break-words text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="text-center text-xs leading-relaxed text-success" role="status">
              {notice}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
};
