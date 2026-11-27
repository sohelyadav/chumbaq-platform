import axios from 'axios';

/** The API's own message for a failed request, or 'Unknown error'. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.message;
    if (typeof message === 'string') return message;
  }
  return 'Unknown error';
}
