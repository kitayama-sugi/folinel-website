import { createFileRoute } from "@tanstack/react-router";
import { validateExtensionCode } from "../features/extension-login/api";
import { ExtensionAuthorization } from "../features/extension-login/ExtensionAuthorization";
import { useSessionToken } from "../features/auth/session";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/extension-authorize")({
  validateSearch: (search: Record<string, unknown>) => ({
    user_code: validateExtensionCode(search.user_code),
  }),
  head: () => ({
    meta: [
      { title: m.extension_title() },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ExtensionAuthorizePage,
});

function ExtensionAuthorizePage() {
  const { user_code } = Route.useSearch();
  const token = useSessionToken();
  // 账号或授权码变化时隔离全部请求和决定状态，不复用旧账号的结果。
  return (
    <ExtensionAuthorization
      key={`${token ?? ""}:${user_code ?? ""}`}
      userCode={user_code}
      token={token}
    />
  );
}
