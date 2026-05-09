// app/globalLogger.ts
import { logErrorToServer as _logErrorToServer } from "@lib/errorLogger";

// Pasang ke global (React Native pakai "global")
(globalThis as any).logErrorToServer = _logErrorToServer;

// TypeScript: deklarasi global biar ga merah
declare global {
  // eslint-disable-next-line no-var
  var logErrorToServer: typeof _logErrorToServer;
}

export default {};
