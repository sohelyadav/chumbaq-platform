import axios from 'axios';

/**
 * The API's own message for a failed request, or 'Unknown error'. A validation refusal (`class-validator`) sends
 * its reasons as an array, shown joined.
 */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.length > 0 && message.every((m) => typeof m === 'string')) return message.join('; ');
  }
  return 'Unknown error';
}
