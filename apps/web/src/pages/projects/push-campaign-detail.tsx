import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, AlertTriangle, Ban, BellOff, ExternalLink, Eye, EyeOff, MousePointerClick,
  CheckCheck, Percent, Server, Globe, Layers, Smartphone, FlaskConical,
  Trophy, Users, Mail, MailX, MessageCircle, XCircle, Megaphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableHeader, TableBody, TableHead, TableRow, TableCell,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  useCampaign,
  useCampaignReport,
  useCancelScheduledPush,
  useExperimentReport,
  type PushRecurrence,
} from '@/hooks/use-push-notifications';
import { useSegments } from '@/hooks/use-segments';
import { toast } from '@/components/ui/use-toast';
import { isNotFound } from '@/lib/api';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading } from '@/components/loading';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { sectionFor } from '@/lib/nav';
import { cn } from '@/lib/utils';

/** Fallback glosses, keyed by FCM/googleapis status code, used only when a
 * failure's own JSON envelope didn't carry a human message. A code missing
 * from this map is still shown as-is — this is decoration, not the source of
 * truth. */
const FCM_ERROR_LABELS: Record<string, string> = {
  UNREGISTERED: 'Token no longer valid — app was uninstalled or the token expired',
  NOT_FOUND: 'Token no longer valid — app was uninstalled or the token expired',
  INVALID_ARGUMENT: 'Malformed request or invalid token format',
  SENDER_ID_MISMATCH: 'Token belongs to a different Firebase project',
  QUOTA_EXCEEDED: 'Rate limited by Firebase',
  UNAVAILABLE: 'Firebase Cloud Messaging was temporarily unavailable',
  INTERNAL: 'Internal error at Firebase',
  THIRD_PARTY_AUTH_ERROR: 'APNs certificate or key was rejected',
  UNAUTHENTICATED: 'The stored service account credentials were rejected',
  PERMISSION_DENIED: 'The service account does not have permission to send',
};

/**
 * Turns one persisted failure's `error` string into a code + message pair.
 *
 * `PushCampaignProcessor` stores the raw `FCM error <status>: <response
 * body>` string (see FcmProvider), where the body is FCM v1's JSON error
 * envelope — a `details[].errorCode` (e.g. `UNREGISTERED`) when FCM supplies
 * one, else a googleapis `error.status` (e.g. `NOT_FOUND`). Older or
 * synthetic data (tests, the seed script) may just be a bare code instead;
 * that isn't JSON, so it falls through and is shown as-is.
 */
function describeFailure(raw: string): { code: string; message?: string } {
  const match = raw.match(/^FCM error \d+: (.*)$/s);
  if (!match) return { code: raw };
  try {
    const parsed = JSON.parse(match[1]);
    const details = parsed?.error?.details;
    let code: string | undefined;
    if (Array.isArray(details)) {
      for (const detail of details) {
        if (typeof detail?.errorCode === 'string') {
          code = detail.errorCode;
          break;
        }
      }
    }
    code ??= typeof parsed?.error?.status === 'string' ? parsed.error.status : undefined;
    const message = typeof parsed?.error?.message === 'string' ? parsed.error.message : undefined;
    return code ? { code, message } : { code: raw };
  } catch {
    return { code: raw };
  }
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Renders a recurrence rule as one sentence a marketer reads at a glance
 * ("Every 2 weeks on Mon, Thu at 09:00 UTC, until 3 Nov 2026") rather than
 * exposing the underlying frequency/interval/atTime fields as-is.
 */
function formatRecurrence(recurrence: PushRecurrence): string {
  const { frequency, interval, atTime, daysOfWeek, timezone, endsAt } = recurrence;
  const unit = frequency === 'daily' ? 'day' : frequency === 'weekly' ? 'week' : 'month';
  let sentence = interval > 1 ? `Every ${interval} ${unit}s` : `Every ${unit}`;

  if (frequency === 'weekly' && daysOfWeek && daysOfWeek.length > 0) {
    const days = [...daysOfWeek].sort((a, b) => a - b).map((day) => WEEKDAY_LABELS[day]).join(', ');
    sentence += ` on ${days}`;
  }

  sentence += ` at ${atTime} ${timezone ?? 'UTC'}`;
  // `endsAt: null` is a real, common case — "runs until cancelled" — not a
  // missing value, so it earns its own clause instead of being dropped.
  sentence += endsAt ? `, until ${formatDate(endsAt)}` : ', until cancelled';
  return sentence;
}

/** Why a rate is a dash: nothing to divide yet. Shown beside the dash, not in a tooltip. */
const NO_RATE = 'No delivery reported yet. The app SDK reports these.';

/**
 * A failure's full value and its error as reported, opened on a click or tap rather than on hover. Escape is
 * closed here as well: Radix's own Escape handling (DismissableLayer) intermittently ignored these popovers,
 * leaving one open with focus inside it, so the key is handled where the focus is.
 */
function FailureDetails({ value, error, valueLabel, errorLabel }: { value: string; error: string; valueLabel: string; errorLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="link" className="h-auto p-0 font-mono text-xs text-muted-foreground">
          …{value.slice(-10)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 space-y-2 text-xs"
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          setOpen(false);
        }}
      >
        <p className="font-medium">{valueLabel}</p>
        <p className="break-all font-mono">{value}</p>
        <p className="font-medium">{errorLabel}</p>
        <p className="break-all font-mono">{error}</p>
      </PopoverContent>
    </Popover>
  );
}

export default function PushCampaignDetailPage() {
  const { projectId, campaignId } = useParams<{ projectId: string; campaignId: string }>();
  const backToList = `/projects/${projectId}/push-notifications`;
  const [showCancel, setShowCancel] = useState(false);

  // Fetched by id rather than found in the paginated list: at the list's
  // default limit of 50, any older campaign rendered as "not found" despite
  // existing, and this page held the whole list to show one row.
  const { data: campaign, isLoading: logsLoading, error: campaignError, refetch: refetchCampaign } = useCampaign(
    projectId,
    campaignId,
  );

  const campaignReport = useCampaignReport(projectId, campaignId ?? null);
  const experimentReport = useExperimentReport(projectId, campaignId);
  const { data: segments, isLoading: segmentsLoading } = useSegments(projectId);
  const cancelScheduled = useCancelScheduledPush(projectId!);

  const failureGroups = useMemo(() => {
    const groups = new Map<string, { count: number; message?: string }>();
    for (const failure of campaign?.failureDetails ?? []) {
      const { code, message } = describeFailure(failure.error);
      const existing = groups.get(code);
      if (existing) existing.count += 1;
      else groups.set(code, { count: 1, message });
    }
    return [...groups.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [campaign?.failureDetails]);

  if (logsLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  if (campaignError && !campaign && !isNotFound(campaignError)) {
    return (
      <Page>
        <QueryError error={campaignError} onRetry={() => refetchCampaign()} what="this campaign" />
      </Page>
    );
  }

  if (!campaign) {
    return (
      <Page>
        <EmptyState
          icon={Megaphone}
          title="Campaign not found."
          description="It may have been deleted, or it may simply be older than the most recent campaigns shown on the list page."
          action={
            <Button variant="outline" asChild>
              <Link to={backToList}>
                <ArrowLeft /> Back to campaigns
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const isScheduledTiming = campaign.status === 'scheduled' && !!campaign.scheduledAt;
  const timingLabel = isScheduledTiming ? 'Scheduled for' : 'Sent';
  const timingDate = isScheduledTiming ? campaign.scheduledAt! : campaign.sentAt;

  const handleCancel = () => {
    cancelScheduled.mutate(campaign.id, {
      onSuccess: () => {
        toast({ title: 'Campaign cancelled' });
        setShowCancel(false);
      },
      onError: (err: any) => {
        toast({
          title: 'Error',
          description: err?.response?.data?.message ?? 'Could not cancel',
          variant: 'destructive',
        });
      },
    });
  };

  const report = campaignReport.data;
  // These four are raw counts, not a claim about the campaign's health — a
  // brand-new campaign genuinely has zero of everything until the SDK
  // reports back. Only when every one of them is still zero do we call that
  // out; a nonzero delivered count alongside 0 clicks is just "nobody has
  // tapped it yet", not an empty report.
  const engagementStillEmpty =
    !!report && report.delivered === 0 && report.impressions === 0 &&
    report.clicks === 0 && report.dismissed === 0;

  // Email and SMS campaigns share this page: same row, same report. What
  // differs is who reports engagement (the provider, not the app SDK) and
  // which numbers mean anything — an email cannot be dismissed, a push cannot
  // bounce, and a text reports only whether it reached the phone.
  const isEmail = campaign.channel === 'email';
  const isSms = campaign.channel === 'sms';
  const isWhatsApp = campaign.channel === 'whatsapp';
  const isAddressed = isSms || isWhatsApp;
  const providerName = isSms
    ? 'Twilio'
    : isWhatsApp
      ? 'your WhatsApp provider'
      : isEmail
        ? 'your email provider'
        : 'Firebase';
  const failureNoun = isAddressed ? 'Number' : isEmail ? 'Address' : 'Token';
  const failureErrorLabel = isSms ? 'Twilio error' : isEmail || isWhatsApp ? 'Provider error' : 'FCM error';
  const listPath = isEmail
    ? `/projects/${projectId}/email`
    : isSms
      ? `/projects/${projectId}/sms`
      : isWhatsApp
        ? `/projects/${projectId}/whatsapp`
        : backToList;
  const listLabel = sectionFor(listPath)?.title ?? 'Campaigns';
  const engagementCards: Array<{ label: string; value: number | undefined; icon: typeof Eye }> = isWhatsApp
    ? [
        { label: 'Delivered', value: report?.delivered, icon: CheckCheck },
        { label: 'Read', value: report?.impressions, icon: Eye },
        { label: 'Failed', value: report?.bounced, icon: XCircle },
      ]
    : isSms
    ? [
        { label: 'Delivered', value: report?.delivered, icon: CheckCheck },
        { label: 'Undelivered', value: report?.bounced, icon: XCircle },
      ]
    : isEmail
    ? [
        { label: 'Delivered', value: report?.delivered, icon: CheckCheck },
        { label: 'Opened', value: report?.impressions, icon: Eye },
        { label: 'Clicks', value: report?.clicks, icon: MousePointerClick },
        { label: 'Bounced', value: report?.bounced, icon: MailX },
      ]
    : [
        { label: 'Delivered', value: report?.delivered, icon: CheckCheck },
        { label: 'Impressions', value: report?.impressions, icon: Eye },
        { label: 'Clicks', value: report?.clicks, icon: MousePointerClick },
        { label: 'Dismissed', value: report?.dismissed, icon: EyeOff },
      ];

  const segmentName = campaign.targetType === 'segment' && campaign.segmentId
    ? segments?.find((s) => s.id === campaign.segmentId)?.name
    : undefined;

  const experiment = experimentReport.data;

  const deliveryOptions = campaign.deliveryOptions;
  const hasAndroidDeliveryOptions = !!deliveryOptions?.android?.channelId || !!deliveryOptions?.android?.sound;
  const hasIosDeliveryOptions =
    !!deliveryOptions?.ios?.sound || deliveryOptions?.ios?.badge != null || !!deliveryOptions?.ios?.threadId;
  // Omitting the whole object means FCM's own defaults were used; a null
  // object is not the same claim as a set of deliberately-chosen defaults,
  // so this only turns on when at least one concrete key is present.
  const hasDeliveryOptions =
    !!deliveryOptions?.priority || deliveryOptions?.ttlSeconds != null || !!deliveryOptions?.collapseKey ||
    hasAndroidDeliveryOptions || hasIosDeliveryOptions;

  const hasActions = (campaign.actions?.length ?? 0) > 0 || !!campaign.iosCategory;
  const translationEntries = campaign.translations ? Object.entries(campaign.translations) : [];
  const hasTranslations = translationEntries.length > 0;

  // An optimised send has no single local time to show — displaying the
  // configured `localSendTime` here would claim a fixed hour that was never
  // actually used, since the real hour is chosen per recipient.
  const sendTimingNote = campaign.sendTimeOptimised
    ? "Each recipient's send hour was chosen from their own past click activity and delivered on their own clock — there is no single fixed local time."
    : campaign.deliverInRecipientTimezone && campaign.localSendTime
      ? `Delivered at ${campaign.localSendTime} on each recipient's own clock, not one fixed instant.`
      : null;

  const hasConfiguration =
    !!campaign.recurrence || hasActions || hasTranslations || hasDeliveryOptions || !!sendTimingNote;

  return (
    <Page>
      <PageHeader
        title={campaign.title}
        back={{ to: listPath, label: listLabel }}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            {isEmail && (
              <Badge variant="outline">
                <Mail /> Email
              </Badge>
            )}
            {isSms && (
              <Badge variant="outline">
                <Smartphone /> SMS
              </Badge>
            )}
            {isWhatsApp && (
              <Badge variant="outline">
                <MessageCircle /> WhatsApp
              </Badge>
            )}
            <StatusBadge kind="campaign" status={campaign.status} />
            {campaign.silent && (
              <Badge variant="outline">
                <BellOff /> Silent
              </Badge>
            )}
            {campaign.variantKey && (
              <Badge variant="outline">
                <FlaskConical /> Variant {campaign.variantKey}
              </Badge>
            )}
          </div>
        }
        description={
          <>
            {timingLabel} {formatDateTime(timingDate)}
            {campaign.completedAt && campaign.status !== 'scheduled' && (
              <> · completed {formatDateTime(campaign.completedAt)}</>
            )}
            {campaign.deepLinkUrl && (
              <span className="mt-1 flex items-center gap-1 text-xs">
                <ExternalLink className="size-3" />
                Opens <span className="font-mono">{campaign.deepLinkUrl}</span>
              </span>
            )}
            {campaign.silent && (
              <span className="mt-1 block text-xs">
                Data-only push: nothing was shown to the person directly; the app handled it in the background.
              </span>
            )}
            {campaign.variantKey && (
              <span className="mt-1 block text-xs">
                One arm of an A/B experiment
                {campaign.parentCampaignId && (
                  <>
                    {' '}·{' '}
                    <Link
                      to={`/projects/${projectId}/push-notifications/${campaign.parentCampaignId}`}
                      className="underline underline-offset-4 hover:text-foreground"
                    >
                      Open the parent campaign
                    </Link>
                  </>
                )}
              </span>
            )}
          </>
        }
        actions={
          campaign.status === 'scheduled' && (
            <Button variant="outline" onClick={() => setShowCancel(true)}>
              <Ban /> Cancel campaign
            </Button>
          )
        }
      />

      {campaign.errorMessage && (
        <Card className="border-destructive/40">
          <CardContent className="flex items-center gap-2 text-sm">
            <XCircle className="h-4 w-4 shrink-0 text-destructive" />
            {campaign.errorMessage}
          </CardContent>
        </Card>
      )}

      {isEmail && campaign.emailContent && (
        <Card>
          <CardHeader>
            <CardTitle>Email</CardTitle>
            <CardDescription>
              {campaign.emailContent.subject}
              {campaign.emailContent.preheader && <> — {campaign.emailContent.preheader}</>}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* No sandbox permissions: authored HTML must not run here. */}
            <iframe
              title="Email content"
              sandbox=""
              srcDoc={campaign.emailContent.html}
              className="h-96 w-full rounded-md border"
              // An email is written for a white page, whatever the dashboard theme.
              style={{ colorScheme: 'light', backgroundColor: 'Canvas' }}
            />
          </CardContent>
        </Card>
      )}

      {isSms && campaign.body && (
        <Card>
          <CardHeader>
            <CardTitle>Text</CardTitle>
            <CardDescription>As written; personalised and given the opt-out line per person.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-w-md whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm border bg-muted/40 px-3 py-2 text-sm">
              {campaign.body}
            </div>
          </CardContent>
        </Card>
      )}

      {isWhatsApp && campaign.whatsappContent && (
        <Card>
          <CardHeader>
            <CardTitle>Template</CardTitle>
            <CardDescription>
              {campaign.whatsappContent.template.name} · {campaign.whatsappContent.template.language}
              {campaign.whatsappContent.template.category && ` · ${campaign.whatsappContent.template.category.toLowerCase()}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {campaign.body && (
              <div className="max-w-md whitespace-pre-wrap break-words rounded-lg rounded-tl-none border bg-muted/40 px-3 py-2 text-sm">
                {campaign.body}
              </div>
            )}
            {campaign.whatsappContent.headerMediaUrl && (
              <p className="text-xs text-muted-foreground">Header: {campaign.whatsappContent.headerMediaUrl}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Engagement ───────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement</CardTitle>
          <CardDescription>
            {isWhatsApp
              ? "Reported by your WhatsApp provider's webhook. Read needs the person's read receipts on."
              : isSms
              ? "Reported by Twilio's delivery callbacks. Texts have no opens or clicks to report."
              : isEmail
              ? 'Reported by your email provider through its delivery webhook.'
              : 'Reported by the Chumbaq SDK running in your app — not by Firebase.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {campaignReport.error && !report ? (
            <QueryError error={campaignReport.error} onRetry={() => campaignReport.refetch()} what="the engagement report" />
          ) : (
            <StatGrid className="lg:grid-cols-5">
              {engagementCards.map(({ label, value, icon }) => (
                <StatCard
                  key={label}
                  label={label}
                  icon={icon}
                  value={campaignReport.isLoading ? <Skeleton className="h-8 w-12" /> : formatNumber(value)}
                />
              ))}
              {!isAddressed && (
                <StatCard
                  label="Click-through rate"
                  icon={Percent}
                  value={
                    campaignReport.isLoading ? (
                      <Skeleton className="h-8 w-12" />
                    ) : report?.clickThroughRate === null || report?.clickThroughRate === undefined ? (
                      '—'
                    ) : (
                      `${formatNumber(report.clickThroughRate, 1)}%`
                    )
                  }
                  hint={!campaignReport.isLoading && report?.clickThroughRate == null && NO_RATE}
                />
              )}
            </StatGrid>
          )}
          {!campaignReport.isLoading && engagementStillEmpty && (
            <p className="mt-4 text-xs text-muted-foreground">
              {isAddressed
                ? `Nothing reported yet. ${providerName === 'Twilio' ? 'Twilio' : 'Your provider'} reports deliveries to this API, which it can only reach on a public URL.`
                : isEmail
                ? 'Nothing reported yet. Deliveries, opens and clicks come from your provider\'s webhook — check it is set up under Email settings.'
                : <>Nothing reported yet. Delivery, impressions and clicks are
              reported by the Chumbaq SDK in your app — if that isn&apos;t
              wired up, this stays empty even for a campaign that sent
              perfectly.</>}
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── Delivery ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Delivery</CardTitle>
          <CardDescription>
            {isWhatsApp
              ? 'Accepted is what your provider took from us; Delivered above is what WhatsApp confirmed reached the phone.'
              : isSms
              ? 'Accepted is what Twilio took from us; Delivered above is what the carrier confirmed reached the phone.'
              : isEmail
              ? 'Accepted is what your email provider took from us; Delivered above is what the receiving mail server confirmed.'
              : <>Accepted is what Firebase took from us; Delivered above is what a
            handset confirmed. A campaign can score full marks here and still
            reach nobody.</>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <StatGrid className="lg:grid-cols-2">
            <StatCard
              label={isSms ? 'Accepted by Twilio' : isEmail || isWhatsApp ? 'Accepted by provider' : 'Accepted by Firebase'}
              icon={Server}
              value={
                <>
                  {formatNumber(campaign.successCount)}{' '}
                  <span className="text-base font-normal text-muted-foreground">/ {formatNumber(campaign.totalTokens)}</span>
                </>
              }
              hint={
                (campaign.status === 'queued' || campaign.status === 'sending') &&
                `Still delivering — ${campaign.processedTokens}/${campaign.totalTokens} processed so far.`
              }
            />
            <StatCard label="Failed" icon={AlertTriangle} value={formatNumber(campaign.failureCount)} />
          </StatGrid>

          {failureGroups.length > 0 && (
            <div className="space-y-3">
              <ul className="space-y-1.5">
                {failureGroups.map(([code, { count, message }]) => (
                  <li key={code} className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="destructive" className="font-mono">
                      {code} × {count}
                    </Badge>
                    <span className="text-muted-foreground">
                      {message ?? FCM_ERROR_LABELS[code] ?? `Reported by ${providerName}`}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="max-h-64 overflow-y-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{failureNoun}</TableHead>
                      <TableHead>{failureErrorLabel}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaign.failureDetails!.map((failure, i) => {
                      const { code, message } = describeFailure(failure.error);
                      const gloss = message ?? FCM_ERROR_LABELS[code];
                      return (
                        <TableRow key={`${failure.token}-${i}`}>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            <FailureDetails
                              value={failure.token}
                              error={failure.error}
                              valueLabel={failureNoun}
                              errorLabel={failureErrorLabel}
                            />
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-mono">{code}</span>
                            {gloss && <span className="ml-2 text-muted-foreground">— {gloss}</span>}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {campaign.failureCount > campaign.failureDetails!.length && (
                <p className="text-xs text-muted-foreground">
                  Showing {formatNumber(campaign.failureDetails!.length)} of {formatNumber(campaign.failureCount)} failures — the rest were not sampled.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Experiment results ───────────────────────────────────── */}
      {/* Only rendered for a campaign that was actually split into variants —
          an ordinary campaign's page is untouched by any of this. */}
      {!experiment && experimentReport.error && (!!campaign.variantKey || (campaign.variants?.length ?? 0) > 0) && (
        <QueryError error={experimentReport.error} onRetry={() => experimentReport.refetch()} what="the experiment results" />
      )}
      {experiment && experiment.isExperiment && (
        <Card>
          <CardHeader>
            <CardTitle>Experiment results</CardTitle>
            <CardDescription>
              This campaign was split into variants sent to disjoint slices of
              the audience, so their engagement can be compared head-to-head.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* The verdict is the honest summary and is always present — it is
                the one thing on this card that must never be more confident
                than the data. Only decorate it as a win when the server named
                a leader; otherwise it stays neutral, even if one arm's CTR
                looks higher by eye. */}
            <div
              className={cn(
                'flex items-start gap-2 rounded-lg border p-4 text-sm font-medium',
                experiment.leader
                  ? 'border-success/30 bg-success/10'
                  : 'bg-muted/40',
              )}
            >
              {experiment.leader ? (
                <Trophy className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              {experiment.verdict}
            </div>

            <div className="flex items-start gap-2 rounded-lg border p-3 text-sm text-muted-foreground">
              <Users className="mt-0.5 h-4 w-4 shrink-0" />
              {experiment.controlSize > 0 ? (
                <span>
                  <span className="font-medium text-foreground">{formatNumber(experiment.controlSize)}</span>{' '}
                  {experiment.controlSize === 1 ? 'person was' : 'people were'} held back as a
                  control group — sent nothing on purpose, so this campaign&apos;s effect can be
                  measured against them. Control has no click-through rate by definition, not a
                  failed one.
                </span>
              ) : (
                <span>No control group was held back for this experiment.</span>
              )}
            </div>

            {experiment.arms.length === 0 ? (
              <EmptyState icon={FlaskConical} title="The variant arms haven't been created yet." />
            ) : (
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Variant</TableHead>
                      <TableHead className="text-right">Recipients</TableHead>
                      <TableHead className="text-right">Accepted</TableHead>
                      <TableHead className="text-right">Delivered</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead className="text-right">CTR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {experiment.arms.map((arm) => {
                      const isLeader = experiment.leader === arm.variantKey;
                      return (
                        <TableRow
                          key={arm.campaignId}
                          className={isLeader ? 'bg-success/10' : undefined}
                        >
                          <TableCell>
                            <Link
                              to={`/projects/${projectId}/push-notifications/${arm.campaignId}`}
                              className="inline-flex items-center gap-1.5 font-medium hover:underline"
                            >
                              {arm.variantKey}
                              {isLeader && (
                                <Badge variant="success">
                                  <Trophy /> Leading
                                </Badge>
                              )}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(arm.recipients)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(arm.accepted)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(arm.engagement.delivered)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(arm.engagement.clicks)}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {arm.engagement.clickThroughRate === null ? (
                              <span className="text-muted-foreground">—</span>
                            ) : (
                              `${formatNumber(arm.engagement.clickThroughRate, 1)}%`
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
            {experiment.arms.some((arm) => arm.engagement.clickThroughRate === null) && (
              <p className="text-xs text-muted-foreground">A dash in CTR means: {NO_RATE}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Configuration ────────────────────────────────────────── */}
      {/* How this campaign was set up. Most campaigns use none of these
          knobs, so each subsection is gated independently — a wall of
          "not set" rows would bury the ones that matter on the campaigns
          that do use them, and the whole card is skipped when none apply. */}
      {hasConfiguration && (
        <Card>
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
            <CardDescription>
              How this campaign was set up — for audit and reuse, not performance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {campaign.recurrence && (
              <div className="space-y-1">
                <p className="text-sm font-medium">Recurrence</p>
                <p className="text-sm">{formatRecurrence(campaign.recurrence)}</p>
              </div>
            )}

            {sendTimingNote && (
              <div className="space-y-1">
                <p className="text-sm font-medium">Send timing</p>
                <p className="text-sm text-muted-foreground">{sendTimingNote}</p>
              </div>
            )}

            {hasActions && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Action buttons</p>
                {/* Android builds these locally from the payload; iOS can only
                    show buttons from a category the app registered at launch,
                    so that category name belongs right here, not off on its
                    own elsewhere on the page. */}
                <p className="text-xs text-muted-foreground">
                  Android renders these from the payload. iOS shows them only
                  if the app registered a category named{' '}
                  {campaign.iosCategory ? (
                    <span className="font-mono">{campaign.iosCategory}</span>
                  ) : (
                    'here — none was set, so iOS shows none of these'
                  )}
                  .
                </p>
                {campaign.actions && campaign.actions.length > 0 && (
                  <div className="divide-y rounded-lg border">
                    {campaign.actions.map((action) => (
                      <div key={action.id} className="flex items-center justify-between gap-4 p-3 text-sm">
                        <div>
                          <p className="font-medium">{action.title}</p>
                          <p className="font-mono text-xs text-muted-foreground">{action.id}</p>
                        </div>
                        {/* A button with no link of its own opens the
                            campaign's — that inheritance is worth stating
                            rather than leaving the cell blank. */}
                        <p className="text-right font-mono text-xs text-muted-foreground">
                          {action.deepLinkUrl ?? `${campaign.deepLinkUrl ?? "app's own default"} (default)`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {hasTranslations && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Translations</p>
                {/* A language missing from this list isn't skipped — it just
                    falls through to the campaign's own title/body above. */}
                <p className="text-xs text-muted-foreground">
                  A language not listed here still gets this campaign&apos;s own title and body.
                </p>
                <div className="divide-y rounded-lg border">
                  {translationEntries.map(([lang, copy]) => (
                    <div key={lang} className="p-3 text-sm">
                      <p className="font-mono text-xs text-muted-foreground">{lang}</p>
                      {copy.title && <p className="font-medium">{copy.title}</p>}
                      {copy.body && <p className="text-muted-foreground">{copy.body}</p>}
                      {!copy.title && !copy.body && (
                        <p className="italic text-muted-foreground">No override for this language</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {hasDeliveryOptions && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Delivery options</p>
                <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  {deliveryOptions?.priority && (
                    <>
                      <dt className="text-muted-foreground">Priority</dt>
                      <dd>{deliveryOptions.priority}</dd>
                    </>
                  )}
                  {deliveryOptions?.ttlSeconds != null && (
                    <>
                      <dt className="text-muted-foreground">TTL</dt>
                      <dd>{deliveryOptions.ttlSeconds}s</dd>
                    </>
                  )}
                  {deliveryOptions?.collapseKey && (
                    <>
                      <dt className="text-muted-foreground">Collapse key</dt>
                      <dd className="font-mono">{deliveryOptions.collapseKey}</dd>
                    </>
                  )}
                  {deliveryOptions?.android?.channelId && (
                    <>
                      <dt className="text-muted-foreground">Android channel</dt>
                      <dd className="font-mono">{deliveryOptions.android.channelId}</dd>
                    </>
                  )}
                  {deliveryOptions?.android?.sound && (
                    <>
                      <dt className="text-muted-foreground">Android sound</dt>
                      <dd>{deliveryOptions.android.sound}</dd>
                    </>
                  )}
                  {deliveryOptions?.ios?.sound && (
                    <>
                      <dt className="text-muted-foreground">iOS sound</dt>
                      <dd>{deliveryOptions.ios.sound}</dd>
                    </>
                  )}
                  {deliveryOptions?.ios?.badge != null && (
                    <>
                      <dt className="text-muted-foreground">iOS badge</dt>
                      <dd>{deliveryOptions.ios.badge}</dd>
                    </>
                  )}
                  {deliveryOptions?.ios?.threadId && (
                    <>
                      <dt className="text-muted-foreground">iOS thread</dt>
                      <dd className="font-mono">{deliveryOptions.ios.threadId}</dd>
                    </>
                  )}
                </dl>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Audience ─────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Audience</CardTitle>
        </CardHeader>
        <CardContent>
          {campaign.targetType === 'segment' ? (
            <div className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-muted-foreground" />
              {segmentsLoading ? (
                <Skeleton className="h-4 w-32" />
              ) : segmentName ? (
                <span>
                  Audience <span className="font-medium">{segmentName}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">
                  An audience that no longer exists (id {campaign.segmentId})
                </span>
              )}
            </div>
          ) : campaign.targetType === 'devices' ? (
            <div className="flex items-center gap-2 text-sm">
              <Smartphone className="h-4 w-4 text-muted-foreground" />
              <span>Specific devices</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <span>Everyone in this project</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCancel} onOpenChange={setShowCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this campaign?</DialogTitle>
            <DialogDescription>
              "{campaign.title}" is scheduled for{' '}
              {campaign.scheduledAt && formatDateTime(campaign.scheduledAt)}.
              Cancelling now means it will never be sent. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancel(false)}>
              Keep it scheduled
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelScheduled.isPending}>
              {cancelScheduled.isPending ? 'Cancelling…' : 'Cancel campaign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
