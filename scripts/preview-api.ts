import { diagnosticsRoutes } from "../../folinel-server/apps/api/src/routes/diagnostics";
import { configure } from "../../folinel-server/apps/api/src/diagnostics/state";

// 只挂载诊断路由，联调进程不启动数据库、管理后台或邮件服务。
configure({ page: true, enabled: true, sse: true, durationMinutes: 60 });
diagnosticsRoutes.listen({ hostname: "127.0.0.1", port: 18078 });
