/** Flatten thrown values into a string we can classify. Never shown to the user as-is. */
function loginErrorText(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name} ${error.message}`;
  }
  if (typeof error === "string") {
    return error;
  }
  try {
    return JSON.stringify(error) ?? "";
  } catch {
    return String(error ?? "");
  }
}

function isNetworkFailure(error: unknown, text: string): boolean {
  if (error instanceof TypeError) return true;
  return /failed to fetch|networkerror|network request failed|load failed|err_network|econnrefused|enotfound|etimedout|backend.*not|无法连接|网络/i.test(
    text,
  );
}

function isInvalidCredentials(text: string): boolean {
  return /invalid credentials|unauthorized|\b401\b|statuscode"?\s*:\s*401/i.test(text);
}

/**
 * Map login API / network failures to short Chinese copy.
 * Wrong password is a fixed sentence; never dump JSON or status codes.
 */
export function formatLoginError(error: unknown): string {
  const text = loginErrorText(error);
  if (isNetworkFailure(error, text)) {
    return "网络异常，请稍后重试";
  }
  if (isInvalidCredentials(text)) {
    return "账号或密码错误，请重试";
  }
  return "登录失败，请稍后重试";
}
