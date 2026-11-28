import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft, MapPin, Clock, Search, Calendar, Copy, Check,
  ChevronDown, ChevronRight, Smartphone, Eye, Filter, Users,
  Bell, BellOff, Send, MousePointerClick, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useUserMemberDetail } from '@/hooks/use-users';
import { usePersonPushHistory, type PersonCampaign } from '@/hooks/use-push-notifications';
import { PersonPrivacyActions } from '@/components/person-privacy-actions';
import { Page, PageHeader } from '@/components/page';
import { StatGrid, StatCard } from '@/components/stat-card';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { PageLoading } from '@/components/loading';
import { formatDate, formatDateTime, formatDay, formatMoney, formatNumber, formatRelative } from '@/lib/format';
import { humanise } from '@/lib/labels';

/* ─── Utility: Copy to clipboard with feedback ─── */
function CopyableId({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="flex items-start gap-2.5 py-2.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted">
        <span className="text-xs font-bold text-muted-foreground">#</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <p className="truncate font-mono text-xs">{value}</p>
          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={handleCopy} aria-label={`Copy ${label}`} className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
              </button>
            </TooltipTrigger>
            <TooltipContent>{`Copy ${label}`}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

/* ─── Sidebar info row ─── */
function SidebarInfo({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xs">{value}</p>
      </div>
    </div>
  );
}

/* ─── Profile property card in sidebar ─── */
function ProfilePropertyCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/50 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xs break-all leading-snug">{value}</p>
    </div>
  );
}

/* ─── Property table row (inside event expansion) ─── */
function PropTableRow({ name, value }: { name: string; value: string }) {
  return (
    <div className="grid grid-cols-[180px_1fr] border-b border-border/40 last:border-b-0">
      <div className="px-3 py-2 text-xs font-medium text-muted-foreground">{name}</div>
      <div className="px-3 py-2 text-xs font-mono break-all">{value}</div>
    </div>
  );
}

/* ─── Event row with expandable tabbed properties ─── */
function EventRow({ event }: { event: any }) {
  const [expanded, setExpanded] = useState(false);

  // Classify properties
  const systemKeys = [
    'platform', 'country', 'city', 'ipAddress', 'ip_address', 'userAgent', 'user_agent',
    'sourceType', 'source_type', 'sourceId', 'source_id', 'deviceIdentityId', 'device_identity_id',
    'projectId', 'project_id', 'distinctId', 'distinct_id',
  ];

  const allProps: [string, string][] = [];
  const eventProps: [string, string][] = [];
  const sysProps: [string, string][] = [];

  // System-level fields from the event object itself
  const systemFields: Record<string, any> = {};
  if (event.platform) systemFields['Platform'] = event.platform;
  if (event.country) systemFields['Country'] = event.country;
  if (event.city) systemFields['City'] = event.city;
  if (event.ipAddress) systemFields['IP Address'] = event.ipAddress;
  if (event.userAgent) systemFields['User Agent'] = event.userAgent;
  if (event.sourceType) systemFields['Source Type'] = event.sourceType;

  Object.entries(systemFields).forEach(([k, v]) => {
    const val = String(v);
    allProps.push([k, val]);
    sysProps.push([k, val]);
  });

  // Custom properties from event.properties
  if (event.properties && typeof event.properties === 'object') {
    Object.entries(event.properties).forEach(([k, v]) => {
      const val = typeof v === 'object' ? JSON.stringify(v) : String(v);
      allProps.push([k, val]);
      if (systemKeys.includes(k)) {
        sysProps.push([k, val]);
      } else {
        eventProps.push([k, val]);
      }
    });
  }

  return (
    <div className="border-b border-border/40 last:border-b-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40"
      >
        <span className="w-[140px] shrink-0 text-xs tabular-nums text-muted-foreground">
          {formatDateTime(event.timestamp)}
        </span>
        <span className="flex-1 font-mono text-sm font-medium">{event.eventName}</span>
        {allProps.length > 0 && (
          <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
            {allProps.length} properties
          </span>
        )}
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {expanded && allProps.length > 0 && (
        <div className="border-t border-border/40 bg-muted/20 px-4 pb-3 pt-2">
          <Tabs defaultValue="all">
            <TabsList className="h-8 bg-muted/60">
              <TabsTrigger value="all" className="px-2.5 py-1 text-xs">
                All Event Properties ({allProps.length})
              </TabsTrigger>
              <TabsTrigger value="event" className="px-2.5 py-1 text-xs">
                Event Properties ({eventProps.length})
              </TabsTrigger>
              <TabsTrigger value="system" className="px-2.5 py-1 text-xs">
                System Properties ({sysProps.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="mt-3">
              <div className="rounded-lg border border-border/60 bg-card overflow-hidden">
                {allProps.map(([name, value]) => (
                  <PropTableRow key={name} name={name} value={value} />
                ))}
              </div>
            </TabsContent>

            <TabsContent value="event" className="mt-3">
              <div className="rounded-lg border border-border/60 bg-card overflow-hidden">
                {eventProps.length > 0 ? (
                  eventProps.map(([name, value]) => (
                    <PropTableRow key={name} name={name} value={value} />
                  ))
                ) : (
                  <p className="px-4 py-5 text-center text-xs text-muted-foreground">No custom event properties</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="system" className="mt-3">
              <div className="rounded-lg border border-border/60 bg-card overflow-hidden">
                {sysProps.length > 0 ? (
                  sysProps.map(([name, value]) => (
                    <PropTableRow key={name} name={name} value={value} />
                  ))
                ) : (
                  <p className="px-4 py-5 text-center text-xs text-muted-foreground">No system properties</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

/* ─── One stage of a push's delivery funnel.
   Dimmed + label-only when it hasn't happened, full opacity + timestamp when
   it has — never a bare dash. A dash next to "Delivered" would read as "no
   data", but here it means the device never reported it, most likely because
   the push never arrived. ─── */
function FunnelStep({ icon: Icon, label, at }: { icon: any; label: string; at: string | null }) {
  return (
    <div className={`flex items-center gap-1.5 ${at ? '' : 'opacity-40'}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="whitespace-nowrap">
        {label}
        {at && <span className="ml-1 text-muted-foreground">{formatDateTime(at)}</span>}
      </span>
    </div>
  );
}

/* ─── One campaign that reached this person, and how far it got ─── */
function PushCampaignRow({ campaign }: { campaign: PersonCampaign }) {
  const { title, sentAt, delivered, impression, clicked, dismissed } = campaign;

  // "Never arrived" requires that nothing at all came back, not merely that
  // no delivery receipt did.
  //
  // A delivery receipt is the least reliable event of the four. On iOS it is
  // reported from `willPresent`, which only fires while the app is in the
  // foreground — the ordinary case, a push arriving to a backgrounded app and
  // being tapped, reports a click and no delivery. Treating a missing receipt
  // as proof of non-delivery would tell someone the push never arrived while
  // showing the moment the user opened it, and it would do that most often on
  // exactly the complaint this page exists to settle.
  const nothingReported = !delivered && !impression && !clicked && !dismissed;

  if (nothingReported) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sentAt ? `Sent ${formatDateTime(sentAt)}` : 'Sent'}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 gap-1 font-normal text-muted-foreground">
          <BellOff className="h-3 w-3" /> Never arrived
        </Badge>
      </div>
    );
  }

  // Clicked and dismissed are alternate endings of the same last step, not
  // independent flags — a push is either opened or dismissed, never both.
  const finalStep = clicked
    ? { label: 'Clicked', at: clicked, icon: MousePointerClick }
    : dismissed
    ? { label: 'Dismissed', at: dismissed, icon: XCircle }
    : { label: 'No action yet', at: null, icon: MousePointerClick };

  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-sm font-medium">{title}</p>
        <span className="shrink-0 text-xs text-muted-foreground">
          {sentAt ? formatDateTime(sentAt) : ''}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        {/* Dimmed rather than absent when a later step fired: the receipt is
            missing, which is not the same as the push being. */}
        <FunnelStep icon={Send} label="Delivered" at={delivered} />
        <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/50" />
        <FunnelStep icon={Eye} label="Shown" at={impression} />
        <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/50" />
        <FunnelStep icon={finalStep.icon} label={finalStep.label} at={finalStep.at} />
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export default function UserMemberDetailPage() {
  const { projectId, personId } = useParams<{ projectId: string; personId: string }>();
  const { data: person, isLoading, error, refetch } = useUserMemberDetail(projectId, personId);
  const { data: pushHistory, isLoading: pushLoading, error: pushError, refetch: pushRefetch } = usePersonPushHistory(projectId, personId);
  const [propSearch, setPropSearch] = useState('');

  if (isLoading) return <PageLoading />;

  // A missing or foreign id is answered 404; anything else is a failed load.
  if (error && !person && !(axios.isAxiosError(error) && error.response?.status === 404)) {
    return (
      <Page>
        <QueryError error={error} onRetry={() => refetch()} what="this person" />
      </Page>
    );
  }

  if (!person) {
    return (
      <Page>
        <EmptyState
          icon={Users}
          title="Person not found"
          action={
            <Button variant="outline" asChild>
              <Link to={`/projects/${projectId}/users`}>
                <ArrowLeft /> Back to Users
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const currency = person.currency || 'USD';

  // ── Build profile properties ──
  const rawProps: [string, any][] = [];
  const addProp = (label: string, value: any) => {
    if (value !== null && value !== undefined && value !== '' && value !== 0 && value !== false) {
      rawProps.push([label, typeof value === 'boolean' ? (value ? 'true' : 'false') : String(value)]);
    }
  };

  // Custom traits first
  if (person.traits) {
    Object.entries(person.traits).forEach(([k, v]) => {
      if (!k.startsWith('$')) addProp(k, typeof v === 'object' ? JSON.stringify(v) : v);
    });
  }

  addProp('City', person.city);
  addProp('Country', person.country);
  addProp('Country Code', person.countryCode);
  addProp('Email', person.email);
  addProp('Phone', person.phone);
  addProp('First Name', person.firstName);
  addProp('Last Name', person.lastName);
  addProp('Locale', person.locale);
  addProp('Language', person.language);
  addProp('Region', person.region);
  addProp('Timezone', person.timezone);
  addProp('Operating System', person.os);
  addProp('OS Version', person.osVersion);
  addProp('Browser', person.browser);
  addProp('Browser Version', person.browserVersion);
  addProp('App Version', person.appVersion);
  addProp('App Build Number', person.appBuild);
  addProp('Manufacturer', person.manufacturer);
  addProp('Brand', person.brand);
  addProp('Model', person.model);
  addProp('Screen Width', person.screenWidth);
  addProp('Screen Height', person.screenHeight);
  addProp('Carrier', person.carrier);
  addProp('Platform', person.platform);
  addProp('Total Sessions', person.totalSessions);
  if (person.totalRevenue > 0) addProp('Total Revenue', formatMoney(Number(person.totalRevenue), currency));
  addProp('Initial Referrer', person.initialReferrer);
  addProp('Initial UTM Source', person.initialUtmSource);
  addProp('Initial UTM Medium', person.initialUtmMedium);
  addProp('Initial UTM Campaign', person.initialUtmCampaign);
  addProp('Initial UTM Content', person.initialUtmContent);
  addProp('Initial UTM Term', person.initialUtmTerm);
  addProp('Install Source', person.installSource);
  addProp('Install Campaign', person.installCampaign);
  addProp('Latest UTM Source', person.latestUtmSource);
  addProp('Latest UTM Medium', person.latestUtmMedium);
  addProp('Latest UTM Campaign', person.latestUtmCampaign);
  if (person.emailOptIn !== null) addProp('Email Opt-in', person.emailOptIn);
  if (person.smsOptIn !== null) addProp('SMS Opt-in', person.smsOptIn);
  if (person.whatsappOptIn != null) addProp('WhatsApp Opt-in', person.whatsappOptIn);
  if (person.pushOptIn !== null) addProp('Push Opt-in', person.pushOptIn);
  if (person.gdprConsent !== null) addProp('GDPR Consent', person.gdprConsent);
  if (person.doNotTrack) addProp('Do Not Track', person.doNotTrack);

  const filteredProps = propSearch
    ? rawProps.filter(([label, val]) =>
        label.toLowerCase().includes(propSearch.toLowerCase()) ||
        String(val).toLowerCase().includes(propSearch.toLowerCase()),
      )
    : rawProps;

  // ── Group events by date ──
  const eventsByDate = new Map<string, any[]>();
  (person.recentEvents || []).forEach((event: any) => {
    const dateKey = formatDate(event.timestamp);
    if (!eventsByDate.has(dateKey)) eventsByDate.set(dateKey, []);
    eventsByDate.get(dateKey)!.push(event);
  });

  // Newest first. sentAt is nullable in the contract even though a dispatched
  // campaign always has one — treat a missing one as oldest rather than crash.
  const sortedCampaigns = [...(pushHistory?.campaigns || [])].sort(
    (a, b) => (b.sentAt ? new Date(b.sentAt).getTime() : 0) - (a.sentAt ? new Date(a.sentAt).getTime() : 0),
  );

  const displayName = person.email || person.displayName;
  const updatedAgo = formatRelative(person.lastSeenAt);
  // The same count the events list shows; unknown when the API sent no counts.
  const eventTotal = person.eventCounts ? person.eventCounts.reduce((sum, ec) => sum + ec.count, 0) : null;

  return (
    <Page>
      <PageHeader
        title={displayName}
        description="User profile and event timeline"
        back={{ to: `/projects/${projectId}/users`, label: 'Users' }}
        actions={
          <PersonPrivacyActions
            projectId={projectId!}
            personId={person.id}
            confirmationText={person.externalUserId || person.distinctId}
            externalUserId={person.externalUserId}
          />
        }
      />

      <StatGrid>
        {person.totalSessions > 0 && <StatCard label="Sessions" icon={Eye} value={formatNumber(person.totalSessions)} />}
        {person.totalRevenue > 0 && (
          <StatCard label="Lifetime value" value={formatMoney(Number(person.totalRevenue), currency)} />
        )}
        <StatCard label="Period" value="Last 30 days" />
      </StatGrid>

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-4 xl:sticky xl:top-4 self-start">
          <Card>
            <CardHeader className="items-center text-center">
              {/* Initials, never the SDK-set avatar URL (see users-list.tsx). */}
              <div className="mx-auto mb-1 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-primary ring-2 ring-border">
                <span className="text-xl font-semibold">{(person.displayName || '?').charAt(0).toUpperCase()}</span>
              </div>
              <CardTitle>User Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border/40">
                <CopyableId label="Distinct ID" value={person.distinctId} />
                {person.externalUserId && <CopyableId label="External User ID" value={person.externalUserId} />}
                {(person.city || person.country) && (
                  <SidebarInfo
                    icon={MapPin}
                    label="Location"
                    value={[person.city, person.region, person.country].filter(Boolean).join(', ')}
                  />
                )}
                <SidebarInfo icon={Clock} label="Updated" value={updatedAgo} />
                {person.devices && person.devices.length > 1 && (
                  <SidebarInfo icon={Smartphone} label="Devices" value={`${person.devices.length} linked devices`} />
                )}
              </div>

              <Separator className="my-3" />

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md border border-border/60 px-2 py-1.5 text-center">
                  <p className="text-xs text-muted-foreground">Sessions</p>
                  <p className="text-sm font-semibold tabular-nums">{formatNumber(person.totalSessions)}</p>
                </div>
                <div className="rounded-md border border-border/60 px-2 py-1.5 text-center">
                  <p className="text-xs text-muted-foreground">Events</p>
                  <p className="text-sm font-semibold tabular-nums">{formatNumber(eventTotal)}</p>
                </div>
                <div className="rounded-md border border-border/60 px-2 py-1.5 text-center">
                  <p className="text-xs text-muted-foreground">Revenue</p>
                  <p className="text-sm font-semibold tabular-nums">
                    {person.totalRevenue > 0 ? formatMoney(Number(person.totalRevenue), currency) : '—'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card size="sm">
            <CardHeader>
              <CardTitle>Profile Properties</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative mb-2.5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search properties"
                  value={propSearch}
                  onChange={(e) => setPropSearch(e.target.value)}
                  className="h-8 pl-9 text-xs"
                />
              </div>
              <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                {filteredProps.map(([label, value], idx) => (
                  <ProfilePropertyCard key={`${label}-${idx}`} label={label} value={value} />
                ))}
                {filteredProps.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    {propSearch ? 'No matching properties' : 'No properties set'}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {person.devices && person.devices.length > 1 && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>Linked Devices</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {person.devices.map((d) => (
                    <div key={d.id} className="flex items-center gap-2.5 rounded-lg border border-border/60 p-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <Smartphone className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium">{humanise(d.platform)}{d.os ? ` · ${d.os}` : ''}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {[d.model, d.browser].filter(Boolean).join(' · ') || 'Unknown device'}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {d.lastSeenAt ? formatDay(d.lastSeenAt) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </aside>

        <main className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Events</CardTitle>
            </CardHeader>
            <CardContent>
              {person.eventCounts && person.eventCounts.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {person.eventCounts.map((ec) => (
                    <Badge key={ec.eventName} variant="outline" className="font-mono font-normal">
                      {ec.eventName}
                      <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground">
                        {formatNumber(ec.count)}
                      </span>
                    </Badge>
                  ))}
                </div>
              )}

              {eventsByDate.size === 0 ? (
                <EmptyState
                  icon={Filter}
                  title="No events recorded yet"
                  description="Events will appear here once the user interacts via the SDK."
                />
              ) : (
                <div className="space-y-5">
                  {Array.from(eventsByDate.entries()).map(([dateKey, events]) => (
                    <div key={dateKey}>
                      <div className="mb-2.5 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <h3 className="text-sm font-medium text-muted-foreground">{dateKey}</h3>
                      </div>
                      <div className="overflow-hidden rounded-lg border border-border/60">
                        {events.map((event: any) => (
                          <EventRow key={event.id} event={event} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Push Notifications</CardTitle>
              {pushHistory && pushHistory.deviceCount > 1 && (
                // This spans every device the person owns, so "Shown" or "Clicked"
                // may have happened on a different device than "Delivered" —
                // worth flagging up front for anyone debugging a complaint.
                <CardDescription>Merged across {pushHistory.deviceCount} of this person's devices.</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              {pushLoading ? (
                <div className="space-y-2" aria-busy="true">
                  <Skeleton className="h-14 rounded-lg" />
                  <Skeleton className="h-14 rounded-lg" />
                </div>
              ) : pushError && !pushHistory ? (
                <QueryError error={pushError} onRetry={() => pushRefetch()} what="push history" />
              ) : sortedCampaigns.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No campaigns have reached this person yet"
                  description="Push notifications sent to their devices will appear here."
                />
              ) : (
                <div className="divide-y divide-border/40 overflow-hidden rounded-lg border border-border/60">
                  {sortedCampaigns.map((c) => (
                    <PushCampaignRow key={c.campaignId} campaign={c} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    </Page>
  );
}
