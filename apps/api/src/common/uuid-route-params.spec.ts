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

/**
 * A malformed id must be a 400 from the pipe, not a 500 from Postgres refusing the cast.
 * Every route param of these controllers that names a row by its uuid primary key goes
 * through ParseUUIDPipe.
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
      const parsed = (arg.pipes ?? []).some((pipe) => pipe === ParseUUIDPipe || pipe instanceof ParseUUIDPipe);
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
});
