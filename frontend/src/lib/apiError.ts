export interface ApiErrorInfo {
  title: string;
  message: string;
  isUnavailable: boolean;
}

interface HttpErrorLike {
  name?: string;
  code?: string;
  isAxiosError?: boolean;
  response?: {
    status?: number;
  };
}

function asHttpError(err: unknown): HttpErrorLike | null {
  if (typeof err === 'object' && err !== null) {
    return err as HttpErrorLike;
  }
  return null;
}

/**
 * Returns true when a request failed because it was aborted or canceled.
 */
export function isRequestCanceled(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) {
    return true;
  }
  const httpErr = asHttpError(err);
  if (!httpErr) {
    return false;
  }
  return (
    httpErr.code === 'ERR_CANCELED' ||
    httpErr.name === 'CanceledError' ||
    httpErr.name === 'AbortError'
  );
}

/**
 * Extracts HTTP status code from an Axios or HTTP-like error if present.
 */
export function getErrorStatus(err: unknown): number | undefined {
  return asHttpError(err)?.response?.status;
}

/**
 * Converts an Axios or unknown error into a user-friendly message,
 * distinguishing unreachable/unavailable API states from other failures.
 */
export function getFriendlyApiError(
  err: unknown,
  fallbackAction = 'load data'
): ApiErrorInfo {
  const httpErr = asHttpError(err);
  if (httpErr && (httpErr.isAxiosError || 'response' in httpErr || 'code' in httpErr)) {
    const status = httpErr.response?.status;

    if (!httpErr.response || httpErr.code === 'ERR_NETWORK' || httpErr.code === 'ECONNABORTED') {
      return {
        title: 'Service unavailable',
        message:
          'We cannot reach the library server right now. Please check your connection or try again in a moment.',
        isUnavailable: true,
      };
    }

    if (status && status >= 500) {
      return {
        title: 'Server is having trouble',
        message:
          'The library service is temporarily unavailable. Please try again shortly.',
        isUnavailable: true,
      };
    }

    if (status === 404) {
      return {
        title: 'Not found',
        message: 'The requested item could not be found.',
        isUnavailable: false,
      };
    }
  }

  return {
    title: 'Something went wrong',
    message: `Unable to ${fallbackAction} right now. Please try again.`,
    isUnavailable: false,
  };
}
