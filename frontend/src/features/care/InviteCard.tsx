import type { InviteCode } from "@antenatogram/shared";
import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";
import { Alert } from "../../components/ui/Alert.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.tsx";
import { ApiError } from "../../lib/api.ts";
import { formatDateTime } from "../../lib/format.ts";
import { useApiMutation } from "../../lib/queries.ts";

/**
 * A one-time code the patient reads out or sends to their doctor. It's shown once: only a hash
 * is stored, so leaving the page means getting a new one (which cancels the old).
 */
export function InviteCard() {
  const [code, setCode] = useState<InviteCode | null>(null);
  const [copied, setCopied] = useState(false);
  const create = useApiMutation<void, InviteCode>(
    () => ({ path: "/me/invite-codes", method: "POST" }),
    () => [],
  );

  async function getCode() {
    setCopied(false);
    setCode(await create.mutateAsync());
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied(true);
    } catch {
      // Clipboard can be blocked; the code is on screen to copy by hand.
    }
  }

  return (
    <Card>
      <CardHeader
        title="Invite a doctor"
        description="Your doctor enters this code to see your records. It works once, for 24 hours."
      />
      <CardBody>
        {create.isError && (
          <Alert tone="danger" className="mb-4">
            {create.error instanceof ApiError
              ? create.error.message
              : "Couldn't create a code. Try again."}
          </Alert>
        )}
        {code ? (
          <div>
            <p className="text-sm text-ink-muted">Your code</p>
            <p
              className="mt-1 font-mono text-3xl font-semibold tracking-[0.15em] text-ink"
              aria-label={code.code.split("").join(" ")}
            >
              {code.code}
            </p>
            <p className="mt-1 text-sm text-ink-muted">Expires {formatDateTime(code.expiresAt)}</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" onClick={copy}>
                {copied ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copied ? "Copied" : "Copy code"}
              </Button>
              <Button variant="ghost" onClick={getCode} loading={create.isPending}>
                Get a new code
              </Button>
            </div>
            <p className="sr-only" aria-live="polite">
              {copied ? "Code copied" : ""}
            </p>
          </div>
        ) : (
          <Button onClick={getCode} loading={create.isPending}>
            <KeyRound className="size-4" aria-hidden />
            Get an invite code
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
