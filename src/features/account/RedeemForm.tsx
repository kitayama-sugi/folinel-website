import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { errorMessage } from "../../lib/api";
import * as m from "../../paraglide/messages.js";
import { retrySeconds, useResendCountdown } from "../auth/hooks";
import { redeemMembership } from "./api";

export function RedeemForm() {
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const countdown = useResendCountdown();
  const redemption = useMutation({ mutationFn: () => redeemMembership(code) });
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (redemption.isPending || countdown.remaining || !code.trim()) return;
    setNotice("");
    try {
      const result = await redemption.mutateAsync();
      queryClient.setQueryData(["account", "memberships"], result);
      void queryClient.invalidateQueries({
        queryKey: ["account", "memberships"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["account", "ai-points"],
      });
      setCode("");
      setNotice(result.replayed ? m.redeem_replayed() : m.redeem_success());
    } catch (error) {
      countdown.start(retrySeconds(error));
    }
  }
  return (
    <div className="account-panel">
      <h2>{m.redeem_title()}</h2>
      <p className="panel-desc">{m.redeem_desc()}</p>
      <form
        className="inline-form"
        onSubmit={handleSubmit}
        aria-busy={redemption.isPending}
      >
        <input
          type="text"
          aria-label={m.redeem_input_aria()}
          required
          maxLength={128}
          autoComplete="off"
          placeholder={m.redeem_input_placeholder()}
          value={code}
          disabled={redemption.isPending}
          onChange={(event) => setCode(event.target.value)}
        />
        <button
          type="submit"
          className="cta-primary"
          disabled={redemption.isPending || countdown.remaining > 0}
        >
          {redemption.isPending
            ? m.redeem_submitting()
            : countdown.remaining
              ? m.auth_retry_in({ seconds: countdown.remaining })
              : m.redeem_submit()}
        </button>
      </form>
      {notice && (
        <p className="form-notice" role="status">
          {notice}
        </p>
      )}
      {redemption.error && (
        <p className="form-notice" role="alert">
          {errorMessage(redemption.error)}
        </p>
      )}
    </div>
  );
}
