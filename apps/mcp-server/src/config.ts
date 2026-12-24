/** HTTP listener settings. Never mix config parsing with server initialization. */
export interface ServerConfig {
  host: string;
  port: number;
}

const LOCAL_HOST = "127.0.0.1";
const LOCAL_PORT = 8787;

export function loadServerConfig(
  env: Readonly<Record<string, string | undefined>> = process.env
): ServerConfig {
  const host = env.HOST === undefined ? LOCAL_HOST : env.HOST.trim();
  if (!host || /[\s/:]/u.test(host)) {
    throw new Error("Invalid HOST: expected a hostname or IP address, without protocol or port");
  }

  const input = env.PORT === undefined ? String(LOCAL_PORT) : env.PORT.trim();
  if (!/^[0-9]+$/u.test(input)) {
    throw new Error("Invalid PORT: expected an integer from 1 to 65535");
  }
  const port = Number(input);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid PORT: expected an integer from 1 to 65535");
  }
  return { host, port };
}
