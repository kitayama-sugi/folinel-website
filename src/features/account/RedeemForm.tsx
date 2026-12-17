import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { errorMessage } from "../../lib/api";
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
      setNotice(
        result.replayed
          ? "该兑换码已在当前账号核销，会员状态已刷新。"
          : "兑换成功，会员状态已更新。",
      );
    } catch (error) {
      countdown.start(retrySeconds(error));
    }
  }
  return (
    <div className="account-panel">
      <h2>核销会员兑换码</h2>
      <p className="panel-desc">
        兑换码仅限当前登录账号核销，权益与有效期以服务端确认结果为准。
      </p>
      <form
        className="inline-form"
        onSubmit={handleSubmit}
        aria-busy={redemption.isPending}
      >
        <input
          type="text"
          aria-label="会员兑换码"
          required
          maxLength={128}
          autoComplete="off"
          placeholder="输入会员兑换码"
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
            ? "正在核销…"
            : countdown.remaining
              ? `${countdown.remaining} 秒后重试`
              : "核销兑换码"}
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
