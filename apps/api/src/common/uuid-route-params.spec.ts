import 'reflect-metadata';
import { ParseUUIDPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { AttributionController } from '../modules/attribution/attribution.controller';
import { IdentityController } from '../modules/identity/identity.controller';
import { InAppMessagesController } from '../modules/in-app-messages/in-app-messages.controller';
import { MessageAnalyticsController } from '../modules/in-app-messages/message-analytics.controller';
import { JourneysController } from '../modules/journeys/journeys.controller';
import { PeopleController } from '../modules/people/people.controller';
import { PushNotificationsController } from '../modules/push-notifications/push-notifications.controller';
import { PushTemplatesController } from '../modules/push-notifications/push-templates.controller';
import { SegmentsController } from '../modules/segments/segments.controller';
import { PersonIdPipe } from '../modules/people/person-id.pipe';

/**
 * A malformed id must be a 400 from the pipe, not a 500 from Postgres refusing the cast.
 * Every route param of these controllers that names a row by its uuid primary key goes
 * through ParseUUIDPipe. A person id goes through PersonIdPipe instead, which answers a
 * malformed one as an unknown person (404 "Person not found").
 */
const ID_PARAMS = new Set(['id', 'personId', 'campaignId', 'conversionId']);
const CONTROLLERS = [
  AttributionController,
  IdentityController,
  InAppMessagesController,
  MessageAnalyticsController,
  JourneysController,
  PeopleController,
  PushNotificationsController,
  PushTemplatesController,
  SegmentsController,
];

type RouteArg = { index: number; data?: unknown; pipes?: unknown[] };

function idParams(controller: new (...args: never[]) => unknown) {
  const found: Array<{ route: string; name: string; parsed: boolean }> = [];
  for (const method of Object.getOwnPropertyNames(controller.prototype)) {
    const args: Record<string, RouteArg> = Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, method) ?? {};
    for (const [key, arg] of Object.entries(args)) {
      if (Number(key.split(':')[0]) !== RouteParamtypes.PARAM || typeof arg.data !== 'string' || !ID_PARAMS.has(arg.data)) continue;
      const pipes = arg.pipes ?? [];
      const parsed =
        arg.data === 'personId'
          ? pipes.includes(PersonIdPipe)
          : pipes.some((pipe) => pipe === ParseUUIDPipe || pipe instanceof ParseUUIDPipe);
      found.push({ route: `${controller.name}.${method}`, name: arg.data, parsed });
    }
  }
  return found;
}

describe('uuid route params', () => {
  const all = CONTROLLERS.flatMap((controller) => idParams(controller));

  it('finds the id params (33 across the nine controllers)', () => {
    expect(all).toHaveLength(33);
  });

  it('parses every one of them as a uuid', () => {
    expect(all.filter((p) => !p.parsed).map((p) => `${p.route} :${p.name}`)).toEqual([]);
  });

  it('answers a malformed person id as an unknown person', async () => {
    expect(all.filter((p) => p.name === 'personId')).toHaveLength(5);
    await expect(PersonIdPipe.transform('abc', { type: 'param', data: 'personId' })).rejects.toMatchObject({
      status: 404,
      message: 'Person not found',
    });
    const id = 'a1111111-0000-4000-8000-000000000001';
    await expect(PersonIdPipe.transform(id, { type: 'param', data: 'personId' })).resolves.toBe(id);
  });
});
