/** Messages written for people pass through; technical ones become a plain sentence. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  const message = error instanceof Error ? error.message : "";
  if (/unauthorized|jwt/i.test(message)) return "Your session has ended. Sign in again.";
  if (/failed to fetch|networkerror|load failed/i.test(message)) return "We couldn't connect. Check your connection and try again.";
  return message && message.length < 200 && !/^[[{<]|error:|undefined|null/i.test(message) ? message : fallback;
}
