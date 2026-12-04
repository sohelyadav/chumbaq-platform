import type { BillingAccountState, SegmentStatus } from '@chumbaq/shared';
import type { NotificationStatus } from '@/hooks/use-push-notifications';
import type { MessageStatus } from '@/hooks/use-in-app-messages';
import type { JourneyStatus } from '@/hooks/use-journeys';
import type { MixpanelCohort } from '@/hooks/use-mixpanel-cohorts';
import { humanise } from './labels';
import { BILLING_STATE_LABELS } from './billing-format';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export type StatusKind =
  | 'campaign'
  | 'inApp'
  | 'journey'
  | 'audience'
  | 'widget'
  | 'link'
  | 'cohort'
  | 'widgetItem'
  | 'cohortMember'
  | 'apiKey'
  | 'person'
  | 'provider'
  | 'billing'
  | 'invoice'
  | 'webhook'
  | 'integration';

type Entry = { label: string; tone: Tone };

const campaign = {
  scheduled: { label: 'Scheduled', tone: 'info' },
  queued: { label: 'Queued', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'info' },
  sent: { label: 'Sent', tone: 'success' },
  partial: { label: 'Partial', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
  expanded: { label: 'By timezone', tone: 'info' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
} satisfies Record<NotificationStatus, Entry>;

const inApp = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Completed', tone: 'neutral' },
  archived: { label: 'Archived', tone: 'neutral' },
} satisfies Record<MessageStatus, Entry>;

const journey = {
  draft: { label: 'Draft', tone: 'neutral' },
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  archived: { label: 'Archived', tone: 'neutral' },
} satisfies Record<JourneyStatus, Entry>;

const audience = {
  draft: { label: 'Draft', tone: 'neutral' },
  active: { label: 'Active', tone: 'success' },
  error: { label: 'Error', tone: 'danger' },
} satisfies Record<SegmentStatus, Entry>;

const widget = {
  draft: { label: 'Draft', tone: 'neutral' },
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
} satisfies Record<string, Entry>;

const link = {
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'warning' },
} satisfies Record<string, Entry>;

// `failed` is not in the cohort type today; it is accepted so a rename on the API shows up as Failed, not a raw word.
const cohort = {
  synced: { label: 'Synced', tone: 'success' },
  pending: { label: 'Pending', tone: 'neutral' },
  syncing: { label: 'Syncing', tone: 'info' },
  error: { label: 'Failed', tone: 'danger' },
  failed: { label: 'Failed', tone: 'danger' },
} satisfies Record<MixpanelCohort['status'] | 'failed', Entry>;

const widgetItem = {
  scheduled: { label: 'Scheduled', tone: 'info' },
  live: { label: 'Live', tone: 'success' },
  expired: { label: 'Expired', tone: 'warning' },
} satisfies Record<string, Entry>;

const cohortMember = {
  resolved: { label: 'Resolved', tone: 'success' },
  unresolved: { label: 'Unresolved', tone: 'neutral' },
} satisfies Record<string, Entry>;

const apiKey = {
  active: { label: 'Active', tone: 'success' },
  revoked: { label: 'Revoked', tone: 'neutral' },
} satisfies Record<string, Entry>;

const person = {
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
} satisfies Record<string, Entry>;

const provider = {
  active: { label: 'Active', tone: 'success' },
} satisfies Record<string, Entry>;

// An account's billing state, worded in one place; only a payment that is failing or being retried needs attention.
const billing = Object.fromEntries(
  (Object.keys(BILLING_STATE_LABELS) as BillingAccountState[]).map((state) => [
    state,
    { label: BILLING_STATE_LABELS[state], tone: state === 'past_due' || state === 'halted' ? 'danger' : 'neutral' },
  ]),
) as Record<BillingAccountState, Entry>;

// Razorpay's invoice statuses; any other is shown humanised.
const invoice = {
  paid: { label: 'Paid', tone: 'success' },
  issued: { label: 'Issued', tone: 'info' },
  partially_paid: { label: 'Partially paid', tone: 'warning' },
} satisfies Record<string, Entry>;

const webhook = {
  on: { label: 'On', tone: 'success' },
  off: { label: 'Off', tone: 'neutral' },
} satisfies Record<string, Entry>;

const integration = {
  configured: { label: 'Configured', tone: 'success' },
  not_configured: { label: 'Not configured', tone: 'neutral' },
} satisfies Record<string, Entry>;

const TABLE: Record<StatusKind, Record<string, Entry>> = {
  campaign,
  inApp,
  journey,
  audience,
  widget,
  link,
  cohort,
  widgetItem,
  cohortMember,
  apiKey,
  person,
  provider,
  billing,
  invoice,
  webhook,
  integration,
};

export function statusOf(kind: StatusKind, status: string): Entry {
  const table = TABLE[kind];
  return Object.prototype.hasOwnProperty.call(table, status) ? table[status] : { label: humanise(status), tone: 'neutral' };
}
