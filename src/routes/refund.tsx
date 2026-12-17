import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "../features/legal/LegalPage";

export const Route = createFileRoute("/refund")({
  head: () => ({
    meta: [
      { title: "退款政策 · Lateron" },
      {
        name: "description",
        content: "Lateron 会员订阅、一次性购买与兑换码的取消及退款政策说明。",
      },
    ],
  }),
  component: RefundPage,
});

function RefundPage() {
  return (
    <LegalPage
      title="退款政策"
      updatedAt="2026 年 12 月 17 日"
      summary="我们希望每一笔付费都透明、安心。本政策说明 Lateron 会员的取消续费方式、退款适用范围及处理流程。"
      active="refund"
    >
      <section>
        <h2>1. 适用范围</h2>
        <p>
          本退款政策适用于通过 Lateron
          官网或指定官方渠道购买的数字化会员服务。如您所在地区法律规定了更有利于消费者的强制性退货或冷静期权利，我们将优先遵守当地法律规定。
        </p>
      </section>

      <section>
        <h2>2. 官网直接购买的退款说明</h2>
        <ul>
          <li>
            <strong>退款申请期限：</strong>
            在订单支付成功后的 <code>[待填写：例如 7 天 / 14 天]</code>{" "}
            内，如服务不符合您的预期或遇到我们无法解决的技术故障，您可联系官方邮箱申请全额退款。
          </li>
          <li>
            <strong>服务异常与重复扣款：</strong>
            因系统故障导致的重复扣款，或因我们原因造成服务长时间无法正常使用，不受上述期限限制，核实后将原路退回对应款项。
          </li>
          <li>
            <strong>续费取消：</strong>
            如您购买了周期性订阅，可随时在下次扣款日前取消自动续费；取消后不会产生新的扣费，当期已生效的会员权益仍可使用至周期结束。
          </li>
        </ul>
      </section>

      <section>
        <h2>3. 应用商店内购（App Store / Google Play）</h2>
        <p>
          若您通过 Apple App Store、Google Play
          或其他第三方应用商店完成应用内购买，付款与结算由对应平台直接管理。请通过对应应用商店的订单与退款入口提交取消订阅或退款申请，我们无法绕过平台直接退回应用商店代收款项。
        </p>
      </section>

      <section>
        <h2>4. 会员兑换码与不可退款情形</h2>
        <ul>
          <li>
            <strong>兑换码：</strong>
            已核销至账号的会员兑换码一般不支持退款或逆向退还；通过第三方渠道获得的兑换码请先联系原发放方处理。
          </li>
          <li>
            <strong>不予退款情形：</strong>
            超过退款申请期限的常规订阅；因违反服务条款（如滥用接口、恶意刷取 AI
            额度或转售共享账号）而被封禁或限制权益的账号；或已经大量消耗官方 AI
            计费额度的订单（我们将视具体情况按实际使用比例协商处理）。
          </li>
        </ul>
      </section>

      <section>
        <h2>5. 如何申请退款与到账时间</h2>
        <p>
          如需就官网直接支付的订单申请退款，请发送邮件至{" "}
          <code>[待填写：退款与支持邮箱，如 support@example.com]</code>
          ，并在邮件中提供：
        </p>
        <ul>
          <li>您的 Lateron 注册邮箱；</li>
          <li>支付渠道订单号或付款凭证截图；</li>
          <li>简要退款原因（可选，用于帮助我们改进产品）。</li>
        </ul>
        <p>
          我们通常会在 <code>[待填写：例如 3 个工作日]</code>{" "}
          内审核并回复。退款批准后，款项将按原支付路径退回，具体到账时间取决于银行或支付机构处理速度（一般为
          3–10 个工作日）。退款完成后，对应订单授予的会员时长将被回收。
        </p>
      </section>
    </LegalPage>
  );
}
