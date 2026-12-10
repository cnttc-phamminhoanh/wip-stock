interface ApiErrorPayload {
  error?: {
    message?: string;
    fieldErrors?: Record<string, string[]>;
  };
}

/** Backend errors live under `error.message`; fall back to the first field error. */
export const apiErrorMessage = (error: unknown, fallback: string): string => {
  const payload = (error as { response?: { data?: ApiErrorPayload } })?.response?.data;
  const message = payload?.error?.message;
  if (message) return message;

  const fieldErrors = payload?.error?.fieldErrors;
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    if (first?.length) return first[0];
  }

  return fallback;
};
