import { getConfig } from "@/lib/config/env";

type Level = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      // Stacks are local debugging aids; production logs stay compact.
      ...(getConfig().nodeEnv === "production" ? {} : { stack: err.stack }),
    };
  }
  return { message: String(err) };
}

function emit(level: Level, event: string, fields: Fields, err?: unknown): void {
  const entry: Fields = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...fields,
    ...(err === undefined ? {} : { error: serializeError(err) }),
  };

  if (getConfig().nodeEnv === "production") {
    const line = JSON.stringify(entry);
    if (level === "error" || level === "warn") process.stderr.write(`${line}\n`);
    else process.stdout.write(`${line}\n`);
    return;
  }

  const context = Object.entries(fields)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(" ");
  const suffix = context ? ` ${context}` : "";
  if (level === "error" || level === "warn") {
    console.error(`[${event}]${suffix}`, err ?? "");
  } else {
    console.log(`[${event}]${suffix}`);
  }
}

// Backend logs are structured in production (JSON lines) and readable in dev.
export const logger = {
  debug(event: string, fields: Fields = {}) {
    emit("debug", event, fields);
  },
  info(event: string, fields: Fields = {}) {
    emit("info", event, fields);
  },
  warn(event: string, fields: Fields = {}, err?: unknown) {
    emit("warn", event, fields, err);
  },
  error(event: string, fields: Fields = {}, err?: unknown) {
    emit("error", event, fields, err);
  },
};
