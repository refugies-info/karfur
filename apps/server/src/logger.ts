import winston from "winston";
import { redact } from "./redact";

const transports = [new winston.transports.Console()];

const redactSensitiveKeys = winston.format((info) => {
  const { level, message, ...meta } = info;
  return Object.assign(info, redact(meta) as object, { level, message });
});

const formatter = winston.format.combine(
  redactSensitiveKeys(),
  process.env.NODE_ENV !== "production" ? winston.format.simple() : winston.format.json(),
);

const winstonLogger = winston.createLogger({
  exitOnError: false,
  format: formatter,
  transports,
});

const logger = {
  info: (message: string, params?: object | string): void => {
    winstonLogger.info(`${message}`, params || "");
  },
  warn: (message: string, params?: object | string): void => {
    winstonLogger.warn(`${message}`, params || "");
  },
  error: (message: string, params?: object | string): void => {
    winstonLogger.error(`${message}`, params || "");
  },
};

export = logger;
