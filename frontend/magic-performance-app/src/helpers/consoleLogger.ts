import { LogType } from "./constants";

export const consoleLog = (type: LogType, message: string, details?: unknown): void => {
  if (import.meta.env.NODE_ENV === "development") {
    switch (type) {
      case LogType.ERROR:
        console.error(`❌ ${message}`, details);
        break;
      case LogType.INFO:
        console.info(`ℹ️ ${message}`, details);
        break;
      case LogType.WARN:
        console.warn(`⚠️ ${message}`, details);
        break;
      case LogType.SUCCESS:
        console.log(`✅ ${message}`, details);
        break;
      default:
        console.log(`🔍 ${message}`, details);
    }
  }
};
