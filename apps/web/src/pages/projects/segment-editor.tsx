import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Loader2, Plus, Trash2, Users2, Activity, UserCircle,
  AlertTriangle, Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Page, PageActionBar, PageHeader } from '@/components/page';
import { PageLoading } from '@/components/loading';
import { QueryError } from '@/components/query-error';
import { EmptyState } from '@/components/empty-state';
import { isNotFound } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from '@/components/ui/use-toast';
import {
  useSegment, useCreateSegment, useUpdateSegment, usePreviewSegment,
  useEventNames, ATTRIBUTE_FIELDS, OP_LABELS, OCCURRENCE_LABELS,
  opsFor, opTakesNoValue, MAX_WITHIN_DAYS,
  MIN_REFRESH_MINUTES, MAX_REFRESH_MINUTES,
  type AttributeKind, type SegmentAttributeOp, type SegmentOccurrence,
  type SegmentEvaluationMode,
} from '@/hooks/use-segments';
import {
  toDefinition, fromDefinition, describeProblem, countRules,
  newEventRule, newAttributeRule, newGroupRule, newPropertyFilter,
  type RuleForm, type LeafRuleForm, type EventRuleForm, type AttributeRuleForm,
  type GroupRuleForm, type PropertyFilterForm,
} from '@/lib/segment-form';
import { Tip } from '@/components/tip';
import { errorMessage } from '@/lib/api-error';

function kindOf(field: string): AttributeKind {
  return ATTRIBUTE_FIELDS.find((f) => f.field === field)?.kind ?? 'text';
}

/** The event names for the event pickers, with the state of the request that fetched them. */
interface EventNames {
  /** Undefined until the request has succeeded once. */
  names: string[] | undefined;
  isLoading: boolean;
  retry: () => void;
}

/** A trash button that names what it removes. */
function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Tip label={label}>
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={label} onClick={onClick}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </Tip>
  );
}

/** "2026-11-27" as a local day, or undefined when it is not one. */
function parseDay(value: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return undefined;
  const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(day.getTime()) ? undefined : day;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** A custom trait is anything not in the built-in list. */
const CUSTOM_FIELD = '__custom__';

// ─── Rule rows ────────────────────────────────────────────────────────────

function ValueInput({
  label, op, kind, value, onChange, placeholder,
}: {
  /** The rule's name, "Rule 2" or "Rule 2.1", so each row's controls have names of their own. */
  label: string;
  op: SegmentAttributeOp;
  kind: AttributeKind;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  // "is known" / "is unknown" compare against nothing, so offering a box to
  // type in would imply the value mattered.
  if (opTakesNoValue(op)) return null;

  if (kind === 'boolean') {
    return (
      <Select value={value || 'true'} onValueChange={onChange}>
        <SelectTrigger aria-label={`${label} value`} className="w-[120px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="true">Yes</SelectItem>
          <SelectItem value="false">No</SelectItem>
        </SelectContent>
      </Select>
    );
  }

  if (kind === 'date') {
    return (
      <DateTimePicker
        aria-label={`${label} date`}
        dateOnly
        className="w-[200px]"
        placeholder="Pick a date"
        value={parseDay(value)}
        onChange={(day) =>
          onChange(day ? `${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}` : '')
        }
      />
    );
  }

  return (
    <Input aria-label={`${label} value`}
      className="w-[200px]"
      type={kind === 'number' ? 'number' : 'text'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={
        placeholder ?? (op === 'in' ? 'india, nepal, sri lanka' : 'value')
      }
    />
  );
}

function PropertyFilterRow({
  label, filter, onChange, onRemove,
}: {
  label: string;
  filter: PropertyFilterForm;
  onChange: (next: PropertyFilterForm) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">where</span>
      <Input aria-label={`${label} property`}
        className="w-[160px]"
        value={filter.property}
        onChange={(e) => onChange({ ...filter, property: e.target.value })}
        placeholder="property name"
      />
      <Select
        value={filter.op}
        onValueChange={(op) => onChange({ ...filter, op: op as SegmentAttributeOp })}
      >
        <SelectTrigger aria-label={`${label} operator`} className="w-[150px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'exists', 'not_exists'] as SegmentAttributeOp[]).map((op) => (
            <SelectItem key={op} value={op}>{OP_LABELS[op]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* Typed as text: an event property is free-form jsonb, so the editor
          cannot know whether `amount` is a number until someone types one.
          The conversion coerces it for ordered comparisons. */}
      <ValueInput label={label} op={filter.op} kind="text" value={filter.value}
        onChange={(value) => onChange({ ...filter, value })} />
      <RemoveButton label="Remove filter" onClick={onRemove} />
    </div>
  );
}

function EventRow({
  label, rule, events, onChange, onRemove,
}: {
  label: string;
  rule: EventRuleForm;
  events: EventNames;
  onChange: (next: EventRuleForm) => void;
  onRemove: () => void;
}) {
  const never = rule.occurrence === 'none';

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <Badge variant="secondary" className="gap-1.5">
          <Activity className="h-3 w-3" /> {never ? 'Did not' : 'Did'}
        </Badge>
        <RemoveButton label="Remove event rule" onClick={onRemove} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {/* Controlled with "" rather than undefined: switching between the two
            makes React warn that the Select changed from uncontrolled to
            controlled, and Radix renders the placeholder for an empty root
            value anyway. (Only a SelectItem may not have an empty value.) */}
        {events.names ? (
          <Select
            value={rule.eventName}
            onValueChange={(eventName) => onChange({ ...rule, eventName })}
          >
            <SelectTrigger aria-label={`${label} event`} className="w-[230px]">
              <SelectValue placeholder="choose an event" />
            </SelectTrigger>
            <SelectContent>
              {events.names.length === 0 && (
                <SelectItem value="__none__" disabled>
                  No events recorded yet
                </SelectItem>
              )}
              {/* A saved rule may name an event that is no longer in the list. */}
              {(rule.eventName && !events.names.includes(rule.eventName)
                ? [rule.eventName, ...events.names]
                : events.names
              ).map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : events.isLoading ? (
          <Skeleton className="h-9 w-[230px]" />
        ) : (
          <div className="flex items-center gap-2">
            {rule.eventName && <span className="font-mono">{rule.eventName}</span>}
            <span className="text-destructive">Could not load events.</span>
            <Button variant="outline" size="sm" onClick={events.retry}>Retry</Button>
          </div>
        )}

        <Select
          value={rule.occurrence}
          onValueChange={(occurrence) =>
            onChange({ ...rule, occurrence: occurrence as SegmentOccurrence })
          }
        >
          <SelectTrigger aria-label={`${label} occurrence`} className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {(Object.keys(OCCURRENCE_LABELS) as SegmentOccurrence[]).map((o) => (
              <SelectItem key={o} value={o}>{OCCURRENCE_LABELS[o]}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* "never" needs no count — a count of zero is the only thing it can
            mean, and an editable box would invite a contradiction. */}
        {!never && (
          <>
            <Input aria-label={`${label} count`}
              className="w-[80px]" type="number" min={0} value={rule.count}
              onChange={(e) => onChange({ ...rule, count: e.target.value })}
            />
            <span className="text-muted-foreground">
              {rule.count === '1' ? 'time' : 'times'}
            </span>
          </>
        )}

        <span className="text-muted-foreground">in the last</span>
        <Input aria-label={`${label} days`}
          className="w-[80px]" type="number" min={1} max={MAX_WITHIN_DAYS}
          value={rule.withinDays}
          onChange={(e) => onChange({ ...rule, withinDays: e.target.value })}
        />
        <span className="text-muted-foreground">days</span>
      </div>

      {rule.where.length > 0 && (
        <div className="space-y-2 border-l-2 pl-3">
          {rule.where.map((filter, i) => (
            <PropertyFilterRow
              key={filter.id}
              label={`${label} filter ${i + 1}`}
              filter={filter}
              onChange={(next) => {
                const where = [...rule.where];
                where[i] = next;
                onChange({ ...rule, where });
              }}
              onRemove={() =>
                onChange({ ...rule, where: rule.where.filter((_, j) => j !== i) })
              }
            />
          ))}
        </div>
      )}

      <Button
        variant="ghost" size="sm" className="h-7 text-xs"
        onClick={() => onChange({ ...rule, where: [...rule.where, newPropertyFilter()] })}
      >
        <Plus className="mr-1 h-3 w-3" /> Filter on a property
      </Button>
    </div>
  );
}

function AttributeRow({
  label, rule, onChange, onRemove,
}: {
  label: string;
  rule: AttributeRuleForm;
  onChange: (next: AttributeRuleForm) => void;
  onRemove: () => void;
}) {
  const isCustom = rule.field.startsWith('traits.');
  const kind = isCustom ? 'text' : kindOf(rule.field);
  const allowed = opsFor(kind);

  return (
    <div className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <Badge variant="secondary" className="gap-1.5">
          <UserCircle className="h-3 w-3" /> Profile
        </Badge>
        <RemoveButton label="Remove profile rule" onClick={onRemove} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Select
          value={isCustom ? CUSTOM_FIELD : rule.field}
          onValueChange={(field) =>
            onChange(
              field === CUSTOM_FIELD
                ? { ...rule, field: 'traits.', op: 'eq' }
                // The operator may not survive the field change — "contains"
                // means nothing on a boolean — so fall back to the first one
                // the new type allows rather than sending an invalid pair.
                : {
                    ...rule,
                    field,
                    op: opsFor(kindOf(field)).includes(rule.op)
                      ? rule.op
                      : opsFor(kindOf(field))[0],
                  },
            )
          }
        >
          <SelectTrigger aria-label={`${label} attribute`} className="w-[190px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {ATTRIBUTE_FIELDS.map((f) => (
              <SelectItem key={f.field} value={f.field}>{f.label}</SelectItem>
            ))}
            <SelectItem value={CUSTOM_FIELD}>Custom field…</SelectItem>
          </SelectContent>
        </Select>

        {isCustom && (
          <Input aria-label={`${label} trait name`}
            className="w-[170px]"
            value={rule.field.slice('traits.'.length)}
            onChange={(e) => onChange({ ...rule, field: `traits.${e.target.value}` })}
            placeholder="plan, tier, …"
          />
        )}

        <Select
          value={rule.op}
          onValueChange={(op) => onChange({ ...rule, op: op as SegmentAttributeOp })}
        >
          <SelectTrigger aria-label={`${label} operator`} className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {allowed.map((op) => (
              <SelectItem key={op} value={op}>{OP_LABELS[op]}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ValueInput label={label} op={rule.op} kind={kind} value={rule.value}
          onChange={(value) => onChange({ ...rule, value })} />
      </div>
    </div>
  );
}

function GroupRow({
  label, rule, events, onChange, onRemove,
}: {
  label: string;
  rule: GroupRuleForm;
  events: EventNames;
  onChange: (next: GroupRuleForm) => void;
  onRemove: () => void;
}) {
  const setChild = (index: number, next: LeafRuleForm) => {
    const children = [...rule.children];
    children[index] = next;
    onChange({ ...rule, children });
  };
  const removeChild = (index: number) =>
    onChange({ ...rule, children: rule.children.filter((_, i) => i !== index) });

  return (
    <div className="space-y-3 rounded-lg border border-dashed bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Match</span>
          <Select
            value={rule.operator}
            onValueChange={(operator) =>
              onChange({ ...rule, operator: operator as 'and' | 'or' })
            }
          >
            <SelectTrigger aria-label={`${label} match`} className="w-[110px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="or">any of</SelectItem>
              <SelectItem value="and">all of</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-muted-foreground">these</span>
        </div>
        <RemoveButton label="Remove group" onClick={onRemove} />
      </div>

      <div className="space-y-3">
        {rule.children.map((child, i) =>
          child.kind === 'event' ? (
            <EventRow
              key={child.id} label={`${label}.${i + 1}`} rule={child} events={events}
              onChange={(next) => setChild(i, next)} onRemove={() => removeChild(i)}
            />
          ) : (
            <AttributeRow
              key={child.id} label={`${label}.${i + 1}`} rule={child}
              onChange={(next) => setChild(i, next)} onRemove={() => removeChild(i)}
            />
          ),
        )}
      </div>

      <div className="flex gap-2">
        <Button variant="outline" size="sm"
          onClick={() => onChange({ ...rule, children: [...rule.children, newEventRule()] })}>
          <Plus className="mr-1 h-3 w-3" /> Event
        </Button>
        <Button variant="outline" size="sm"
          onClick={() => onChange({ ...rule, children: [...rule.children, newAttributeRule()] })}>
          <Plus className="mr-1 h-3 w-3" /> Profile
        </Button>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────

export default function SegmentEditorPage() {
  const { projectId, segmentId } = useParams<{ projectId: string; segmentId: string }>();
  const navigate = useNavigate();
  const isCreate = !segmentId;
  const backToList = `/projects/${projectId}/segments`;

  const { data: existing, isLoading, error, refetch } = useSegment(projectId, segmentId);
  const { data: eventNameRows, isLoading: eventsLoading, refetch: refetchEvents } = useEventNames(projectId);
  const createSegment = useCreateSegment(projectId!);
  const updateSegment = useUpdateSegment(projectId!);
  const preview = usePreviewSegment(projectId!);

  const events = useMemo<EventNames>(
    () => ({
      names: eventNameRows?.map((row) => row.eventName),
      isLoading: eventsLoading,
      retry: () => void refetchEvents(),
    }),
    [eventNameRows, eventsLoading, refetchEvents],
  );

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [matchAll, setMatchAll] = useState(true);
  const [rules, setRules] = useState<RuleForm[]>([]);
  const [evaluationMode, setEvaluationMode] = useState<SegmentEvaluationMode>('live');
  const [refreshMinutes, setRefreshMinutes] = useState('60');
  const [activate, setActivate] = useState(true);
  /** Set when a saved definition is richer than this editor can show. */
  const [unrepresentable, setUnrepresentable] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // One-shot: once the form is populated, re-running on every refetch would
  // discard whatever is being typed.
  useEffect(() => {
    if (isCreate) {
      if (!loaded) {
        setRules([newEventRule()]);
        setLoaded(true);
      }
      return;
    }
    if (!existing || loaded) return;

    setName(existing.name);
    setDescription(existing.description ?? '');
    setEvaluationMode(existing.evaluationMode);
    setRefreshMinutes(String(existing.refreshIntervalMinutes));
    setActivate(existing.status === 'active');

    const form = fromDefinition(existing.definition);
    if (form) {
      setMatchAll(form.matchAll);
      setRules(form.rules);
    } else {
      setUnrepresentable(true);
    }
    setLoaded(true);
  }, [existing, isCreate, loaded]);

  const problem = unrepresentable ? null : describeProblem(rules);
  const definition = useMemo(
    () => (problem || unrepresentable ? null : toDefinition(matchAll, rules)),
    [problem, unrepresentable, matchAll, rules],
  );

  // Debounced so a count is one request per pause in typing rather than one
  // per keystroke — each is a real query over events.
  const [count, setCount] = useState<number | null>(null);
  const [countError, setCountError] = useState<string | null>(null);
  const definitionKey = definition ? JSON.stringify(definition) : null;

  useEffect(() => {
    if (!definitionKey || !projectId) {
      setCount(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      preview
        .mutateAsync(JSON.parse(definitionKey))
        .then((result) => {
          if (!cancelled) {
            setCount(result.count);
            setCountError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setCount(null);
            setCountError(errorMessage(err));
          }
        });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `preview` is a stable mutation object; depending on it would re-fire the
    // debounce on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definitionKey, projectId]);

  const setRule = (index: number, next: RuleForm) => {
    const updated = [...rules];
    updated[index] = next;
    setRules(updated);
  };
  const removeRule = (index: number) =>
    setRules(rules.filter((_, i) => i !== index));

  const handleSave = async () => {
    if (name.trim() === '') {
      toast({ title: 'Give this audience a name', variant: 'destructive' });
      return;
    }
    if (!definition) {
      toast({
        title: 'This audience is not ready',
        description: problem ?? 'Its definition cannot be edited here.',
        variant: 'destructive',
      });
      return;
    }

    const refresh = Number(refreshMinutes);
    if (
      evaluationMode === 'materialized' &&
      (!Number.isInteger(refresh) ||
        refresh < MIN_REFRESH_MINUTES ||
        refresh > MAX_REFRESH_MINUTES)
    ) {
      toast({
        title: 'Check the refresh interval',
        description: `It must be a whole number of minutes between ${MIN_REFRESH_MINUTES} and ${MAX_REFRESH_MINUTES}.`,
        variant: 'destructive',
      });
      return;
    }

    const input = {
      name: name.trim(),
      description: description.trim() || undefined,
      definition,
      evaluationMode,
      refreshIntervalMinutes: refresh,
      status: activate ? ('active' as const) : ('draft' as const),
    };

    try {
      if (isCreate) {
        const created = await createSegment.mutateAsync(input);
        toast({ title: 'Audience created', description: created.name });
        navigate(`/projects/${projectId}/segments/${created.id}`);
      } else {
        await updateSegment.mutateAsync({ id: segmentId!, ...input });
        toast({ title: 'Audience saved' });
      }
    } catch (err) {
      toast({
        title: 'Could not save',
        description: errorMessage(err),
        variant: 'destructive',
      });
    }
  };

  if (!isCreate && isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  // A failed refetch keeps the form the person is typing in.
  if (!isCreate && error && !existing && !isNotFound(error)) {
    return (
      <Page>
        <QueryError error={error} onRetry={() => refetch()} what="this audience" />
      </Page>
    );
  }

  if (!isCreate && !existing) {
    return (
      <Page>
        <EmptyState
          icon={Users2}
          title="Audience not found."
          action={
            <Button variant="outline" asChild>
              <Link to={backToList}>
                <ArrowLeft /> Back to audiences
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const saving = createSegment.isPending || updateSegment.isPending;

  return (
    <Page>
      <PageHeader
        title={isCreate ? 'New audience' : existing?.name || 'Audience'}
        description="Describe who belongs, from what they have done and who they are."
        back={{ to: backToList, label: 'Audiences' }}
      />

      {unrepresentable && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>This definition was not built here</CardTitle>
            <CardDescription>
              It nests more deeply, or negates a group, in a way this editor
              does not offer. Rather than flatten it — which would quietly
              change who the audience contains — it is shown as stored. Edit it
              through the API, or create a new audience to replace it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs">
              {JSON.stringify(existing?.definition, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}

      <fieldset
        disabled={unrepresentable}
        className="m-0 min-w-0 space-y-6 border-0 p-0"
      >
        <Card>
          <CardHeader>
            <CardTitle>Audience</CardTitle>
            <CardDescription>What this audience is for.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="segment-editor-name">Name</Label>
              <Input id="segment-editor-name"
                value={name} maxLength={255}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lapsed high-value buyers"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="segment-editor-description">Description</Label>
              <Textarea id="segment-editor-description"
                value={description} rows={2}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Who this is, and why you would message them."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="mr-2">Rules</CardTitle>
              <span className="text-sm text-muted-foreground">Match</span>
              <Select
                value={matchAll ? 'and' : 'or'}
                onValueChange={(v) => setMatchAll(v === 'and')}
              >
                <SelectTrigger aria-label="Match" className="w-[110px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="and">all of</SelectItem>
                  <SelectItem value="or">any of</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">the following</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {rules.map((rule, i) =>
              rule.kind === 'group' ? (
                <GroupRow
                  key={rule.id} label={`Rule ${i + 1}`} rule={rule} events={events}
                  onChange={(next) => setRule(i, next)} onRemove={() => removeRule(i)}
                />
              ) : rule.kind === 'event' ? (
                <EventRow
                  key={rule.id} label={`Rule ${i + 1}`} rule={rule} events={events}
                  onChange={(next) => setRule(i, next)} onRemove={() => removeRule(i)}
                />
              ) : (
                <AttributeRow
                  key={rule.id} label={`Rule ${i + 1}`} rule={rule}
                  onChange={(next) => setRule(i, next)} onRemove={() => removeRule(i)}
                />
              ),
            )}

            {rules.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No rules yet — this audience would match nobody.
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="outline" size="sm"
                onClick={() => setRules([...rules, newEventRule()])}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Event
              </Button>
              <Button variant="outline" size="sm"
                onClick={() => setRules([...rules, newAttributeRule()])}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Profile
              </Button>
              <Button variant="outline" size="sm"
                onClick={() => setRules([...rules, newGroupRule()])}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Group
              </Button>
              <span className="ml-auto self-center text-xs text-muted-foreground">
                {countRules(rules)} of 50 rules
              </span>
            </div>

            {problem && (
              // Updates as the rules are edited: announced politely, not as an interruption.
              <Alert variant="destructive" role="status">
                <AlertTriangle />
                <AlertDescription>{problem}</AlertDescription>
              </Alert>
            )}
            {countError && !problem && (
              <Alert variant="destructive">
                <AlertTriangle />
                <AlertDescription>{countError}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How it is kept up to date</CardTitle>
            <CardDescription>
              Live is always current and queried on demand. Materialised stores
              the membership on a schedule — slower to notice a change, but it
              is what records when somebody <em>entered</em>, which is what a
              audience-triggered journey needs to enrol them.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-2">
                <Label htmlFor="segment-editor-evaluation">Evaluation</Label>
                <Select
                  value={evaluationMode}
                  onValueChange={(v) => setEvaluationMode(v as SegmentEvaluationMode)}
                >
                  <SelectTrigger id="segment-editor-evaluation" className="w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="live">Live</SelectItem>
                    <SelectItem value="materialized">Materialised</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {evaluationMode === 'materialized' && (
                <div className="space-y-2">
                  <Label htmlFor="segment-editor-refresh-every">Refresh every</Label>
                  <div className="flex items-center gap-2">
                    <Input id="segment-editor-refresh-every"
                      className="w-[100px]" type="number"
                      min={MIN_REFRESH_MINUTES} max={MAX_REFRESH_MINUTES}
                      value={refreshMinutes}
                      onChange={(e) => setRefreshMinutes(e.target.value)}
                    />
                    <span className="text-sm text-muted-foreground">minutes</span>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="segment-editor-status">Status</Label>
                <Select
                  value={activate ? 'active' : 'draft'}
                  onValueChange={(v) => setActivate(v === 'active')}
                >
                  <SelectTrigger id="segment-editor-status" className="w-[150px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {evaluationMode === 'materialized' && (
              <p className="text-xs text-muted-foreground">
                A materialised audience has no membership until its first
                refresh run, so it cannot be read straight away.
              </p>
            )}
          </CardContent>
        </Card>
      </fieldset>

      <PageActionBar>
        {/* The count is the one piece of feedback that tells a marketer
            whether the rules mean what they intended, so it stays visible
            while editing rather than hiding behind a preview button. */}
        <div role="group" aria-label="Matching people" className="flex items-baseline gap-2">
          {!problem && !countError && count !== null && (
            <span className="text-sm font-semibold tabular-nums">{formatNumber(count)}</span>
          )}
          <span className="text-sm text-muted-foreground">
            {problem
              ? 'Finish the rules to see who matches.'
              : countError
                ? 'Could not count who matches.'
                : count === null
                  ? 'Counting who matches…'
                  : count === 1
                    ? 'person matches.'
                    : 'people match.'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate(backToList)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || unrepresentable}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {isCreate ? 'Create audience' : 'Save changes'}
          </Button>
        </div>
      </PageActionBar>
    </Page>
  );
}
