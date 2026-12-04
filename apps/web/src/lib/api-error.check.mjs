/**
 * Checks for `api-error.ts`: the message the dashboard shows for a failed request.
 *
 *     npm run test:logic -w @chumbaq/web
 */
import { createJiti } from 'jiti';
import path from 'path';
import { fileURLToPath } from 'url';
import { AxiosError } from 'axios';

const here = path.dirname(fileURLToPath(import.meta.url));
const jiti = createJiti(import.meta.url, { interopDefault: true });
const { errorMessage } = await jiti.import(path.join(here, 'api-error.ts'));

const failures = [];
const check = (label, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failures.push(label);
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${label}${ok ? '' : `\n          got ${JSON.stringify(actual)}`}`);
};
const refusal = (message) => new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, { status: 400, data: { message } });

check('a string message', errorMessage(refusal('Name is taken')), 'Name is taken');
check('a validation array, joined', errorMessage(refusal(['name must be a string', 'steps must be an array'])), 'name must be a string; steps must be an array');
check('an empty array is unknown', errorMessage(refusal([])), 'Unknown error');
check('an array with a non-string is unknown', errorMessage(refusal(['a', { b: 1 }])), 'Unknown error');
check('no message', errorMessage(refusal(undefined)), 'Unknown error');
check('not a request error', errorMessage(new Error('boom')), 'Unknown error');

console.log(`\n${6 - failures.length} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
