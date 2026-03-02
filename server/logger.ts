const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const;
type Level = keyof typeof LEVELS;

const configuredLevel: Level =
  (process.env.LOG_LEVEL as Level) in LEVELS
    ? (process.env.LOG_LEVEL as Level)
    : 'info';

// ANSI color codes
const COLORS: Record<Level, string> = {
  debug: '\x1b[2m',   // dim
  info:  '\x1b[36m',  // cyan
  warn:  '\x1b[33m',  // yellow
  error: '\x1b[31m',  // red
};
const RESET = '\x1b[0m';

export interface Logger {
  debug(msg: string, ...args: unknown[]): void;
  info(msg: string, ...args: unknown[]): void;
  warn(msg: string, ...args: unknown[]): void;
  error(msg: string, ...args: unknown[]): void;
}

export function createLogger(tag: string): Logger {
  function emit(level: Level, msg: string, args: unknown[]): void {
    if (LEVELS[level] < LEVELS[configuredLevel]) return;

    const timestamp = new Date().toISOString();
    const label = level.toUpperCase().padEnd(5);
    const prefix = `${COLORS[level]}${timestamp} ${label} [${tag}]${RESET}`;

    const out = level === 'error' || level === 'warn' ? console.error : console.log;
    out(prefix, msg, ...args);
  }

  return {
    debug: (msg, ...args) => emit('debug', msg, args),
    info:  (msg, ...args) => emit('info', msg, args),
    warn:  (msg, ...args) => emit('warn', msg, args),
    error: (msg, ...args) => emit('error', msg, args),
  };
}
