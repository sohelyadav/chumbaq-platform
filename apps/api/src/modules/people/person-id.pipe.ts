import { NotFoundException, ParseUUIDPipe } from '@nestjs/common';

/**
 * A person id that is not a uuid names nobody: answered as an unknown person, 404 "Person not found",
 * so the dashboard and the person routes treat it like any id that matches no one.
 */
export const PersonIdPipe = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException('Person not found') });
