import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Save, X, Plus, MessageSquare, PanelBottom, PanelTop, Maximize, type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Page, PageActionBar, PageHeader } from '@/components/page';
import { PageLoading } from '@/components/loading';
import { QueryError } from '@/components/query-error';
import { EmptyState } from '@/components/empty-state';
import { isNotFound } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  SelectRoot as Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useInAppMessage,
  useCreateInAppMessage,
  useUpdateInAppMessage,
  type InAppMessage,
  type MessageType,
  type TriggerType,
  type UserType,
  type MessageButton,
  type MessageTheme,
} from '@/hooks/use-in-app-messages';
import { toast } from '@/components/ui/use-toast';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { InAppTemplateGallery } from '@/components/in-app-template-gallery';
import type { InAppPreset } from '@/lib/in-app-content';

// ─── Constants ──────────────────────────────────────

const MESSAGE_TYPES: Array<{ value: MessageType; label: string; icon: LucideIcon; desc: string }> = [
  { value: 'modal', label: 'Modal', icon: MessageSquare, desc: 'Center dialog' },
  { value: 'bottom_sheet', label: 'Bottom sheet', icon: PanelBottom, desc: 'Slides up' },
  { value: 'banner_top', label: 'Top banner', icon: PanelTop, desc: 'Top sticky' },
  { value: 'banner_bottom', label: 'Bottom banner', icon: PanelBottom, desc: 'Bottom sticky' },
  { value: 'fullscreen', label: 'Full screen', icon: Maximize, desc: 'Full takeover' },
];

const TRIGGER_TYPES: Array<{ value: TriggerType; label: string; desc: string }> = [
  { value: 'on_app_open', label: 'App open', desc: 'When app opens or page loads' },
  { value: 'on_event', label: 'On event', desc: 'When a specific event fires' },
  { value: 'on_screen', label: 'On screen', desc: 'When a screen/page is viewed' },
  { value: 'immediate', label: 'Server push', desc: 'Trigger instantly from dashboard' },
  { value: 'scheduled', label: 'Scheduled', desc: 'Within a time window' },
];

const USER_TYPES: Array<{ value: UserType; label: string }> = [
  { value: 'all', label: 'Everyone' },
  { value: 'cohort', label: 'Mixpanel cohort' },
  { value: 'segment', label: 'An audience' },
];

const ANIMATIONS = [
  { value: 'fade', label: 'Fade' },
  { value: 'slide_up', label: 'Slide up' },
  { value: 'slide_down', label: 'Slide down' },
  { value: 'scale', label: 'Scale' },
  { value: 'none', label: 'None' },
];

type EditorStep = 'content' | 'trigger' | 'users' | 'schedule';

const STEPS: Array<{ key: EditorStep; label: string; num: number }> = [
  { key: 'content', label: 'Content & Design', num: 1 },
  { key: 'trigger', label: 'Trigger', num: 2 },
  { key: 'users', label: 'Audience', num: 3 },
  { key: 'schedule', label: 'Schedule & Limits', num: 4 },
];

// ─── Form State ─────────────────────────────────────

interface FormState {
  name: string;
  messageType: MessageType;
  title: string;
  body: string;
  imageUrl: string;
  imagePosition: string;
  buttons: MessageButton[];
  theme: MessageTheme;
  dismissOnTapOutside: boolean;
  autoDismissSeconds: number | null;
  triggerType: TriggerType;
  triggerEvent: string;
  triggerScreen: string;
  triggerDelaySeconds: number;
  userType: UserType;
  mixpanelCohortId: string;
  startsAt: string;
  endsAt: string;
  priority: number;
  maxImpressionsPerUser: number | null;
  minIntervalSeconds: number | null;
  tags: string[];
}

const defaultForm: FormState = {
  name: '',
  messageType: 'modal',
  title: '',
  body: '',
  imageUrl: '',
  imagePosition: 'top',
  buttons: [],
  theme: {
    backgroundColor: '#ffffff',
    textColor: '#374151',
    titleColor: '#111827',
    buttonPrimaryColor: '#6366f1',
    buttonSecondaryColor: '#e5e7eb',
    overlayColor: 'rgba(0,0,0,0.5)',
    borderRadius: 16,
    animation: 'fade',
  },
  dismissOnTapOutside: true,
  autoDismissSeconds: null,
  triggerType: 'on_app_open',
  triggerEvent: '',
  triggerScreen: '',
  triggerDelaySeconds: 0,
  userType: 'all',
  mixpanelCohortId: '',
  startsAt: '',
  endsAt: '',
  priority: 0,
  maxImpressionsPerUser: null,
  minIntervalSeconds: null,
  tags: [],
};

// ─── Phone Preview ──────────────────────────────────

function PhonePreview({ form }: { form: FormState }) {
  const t = form.theme;
  const radius = `${t.borderRadius ?? 16}px`;

  const renderButtons = () => {
    if (!form.buttons.length) return null;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
        {form.buttons.map((btn) => {
          const isPrimary = btn.style === 'primary';
          const isText = btn.style === 'text';
          return (
            <div
              key={btn.id}
              style={{
                padding: '8px 0',
                borderRadius: 8,
                textAlign: 'center',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'default',
                ...(isPrimary
                  ? { backgroundColor: t.buttonPrimaryColor, color: '#fff' }
                  : isText
                    ? { color: t.buttonPrimaryColor, textDecoration: 'underline', background: 'transparent' }
                    : { border: `1.5px solid ${t.buttonPrimaryColor}`, color: t.buttonPrimaryColor, background: 'transparent' }),
              }}
            >
              {btn.text}
            </div>
          );
        })}
      </div>
    );
  };

  // A banner and a sheet have less room for a picture than a modal, which
  // is the same split both SDKs draw.
  const pictureHeight = (compact: boolean) => (compact ? 70 : 100);

  const picture = (compact: boolean) => (
    <div style={{ width: '100%', height: pictureHeight(compact), background: '#e5e7eb', overflow: 'hidden' }}>
      <img src={form.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
    </div>
  );

  const messageCard = (style: React.CSSProperties = {}, compact = false) => {
    const hasImage = Boolean(form.imageUrl);
    const position = form.imagePosition;

    return (
    <div
      style={{
        background: t.backgroundColor,
        borderRadius: radius,
        overflow: 'hidden',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
        // `background` puts the picture behind the copy, which needs a
        // stacking context for the scrim to sit between them.
        ...(hasImage && position === 'background'
          ? {
              backgroundImage: `url(${form.imageUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {}),
        ...style,
      }}
    >
      {hasImage && position === 'top' && picture(compact)}
      <div
        style={{
          padding: '16px 18px',
          // The theme's text colours were chosen against the background
          // *colour*; a photograph swallows either of them. Both SDKs lay
          // the same scrim over it.
          ...(hasImage && position === 'background'
            ? { background: t.overlayColor || 'rgba(0,0,0,0.4)' }
            : {}),
        }}
      >
        <div
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: t.titleColor,
            lineHeight: '1.3',
            marginBottom: form.body ? 6 : 0,
          }}
        >
          {form.title || 'Message title'}
        </div>
        {form.body && (
          <div style={{ fontSize: 12, color: t.textColor, lineHeight: '1.5', opacity: 0.85 }}>
            {form.body}
          </div>
        )}
        {/* `center` is "between the copy and the call to action", which is
            the only reading that tells it apart from `top`. */}
        {hasImage && position === 'center' && (
          <div style={{ marginTop: 10, borderRadius: 8, overflow: 'hidden' }}>{picture(compact)}</div>
        )}
        {renderButtons()}
      </div>
    </div>
    );
  };

  // Status bar dots
  const statusBar = (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 16px 2px', fontSize: 10, fontWeight: 600, color: '#1f2937' }}>
      <span>9:41</span>
      <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
        <div style={{ width: 14, height: 8, border: '1px solid #374151', borderRadius: 2, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <div style={{ width: 9, height: 5, background: '#374151', borderRadius: 1, marginLeft: 1 }} />
        </div>
      </div>
    </div>
  );

  const appContent = (
    <div style={{ padding: '8px 12px' }}>
      {/* Fake app header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }} />
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#111' }}>My App</div>
          <div style={{ fontSize: 8, color: '#9ca3af' }}>Welcome back</div>
        </div>
      </div>
      {/* Fake content cards */}
      {[1, 2, 3].map((i) => (
        <div key={i} style={{ background: '#f3f4f6', borderRadius: 10, padding: 10, marginBottom: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: i === 1 ? '#dbeafe' : i === 2 ? '#fce7f3' : '#d1fae5', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: 8, background: '#d1d5db', borderRadius: 4, marginBottom: 4, width: `${70 + i * 8}%` }} />
            <div style={{ height: 6, background: '#e5e7eb', borderRadius: 3, width: `${50 + i * 5}%` }} />
          </div>
        </div>
      ))}
    </div>
  );

  const phoneFrame = (content: React.ReactNode) => (
    <div
      style={{
        width: 260,
        height: 520,
        borderRadius: 32,
        border: '6px solid #1f2937',
        background: '#ffffff',
        overflow: 'hidden',
        position: 'relative',
        boxShadow: '0 20px 60px rgba(0,0,0,0.15), inset 0 0 0 1px rgba(255,255,255,0.1)',
      }}
    >
      {/* Notch */}
      <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: 80, height: 22, background: '#1f2937', borderRadius: '0 0 16px 16px', zIndex: 50 }} />
      {statusBar}
      <div style={{ position: 'relative', height: 'calc(100% - 24px)', overflow: 'hidden' }}>
        {content}
      </div>
      {/* Home indicator */}
      <div style={{ position: 'absolute', bottom: 6, left: '50%', transform: 'translateX(-50)', width: 100, height: 4, background: '#1f2937', borderRadius: 2 }} />
    </div>
  );

  // Render based on message type
  if (form.messageType === 'modal') {
    return phoneFrame(
      <>
        {appContent}
        <div style={{ position: 'absolute', inset: 0, background: t.overlayColor, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 10 }}>
          <div style={{ width: '100%', position: 'relative' }}>
            <button
              aria-label="Close"
              style={{ position: 'absolute', top: -8, right: -4, width: 22, height: 22, borderRadius: '50%', background: 'rgba(0,0,0,0.5)', color: '#fff', border: 'none', fontSize: 12, cursor: 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}
            >
              <X size={12} aria-hidden />
            </button>
            {messageCard({ borderRadius: radius })}
          </div>
        </div>
      </>
    );
  }

  if (form.messageType === 'bottom_sheet') {
    return phoneFrame(
      <>
        {appContent}
        <div style={{ position: 'absolute', inset: 0, background: t.overlayColor, display: 'flex', alignItems: 'flex-end', zIndex: 10 }}>
          <div style={{ width: '100%', position: 'relative' }}>
            {/* Drag handle */}
            <div style={{ position: 'absolute', top: 8, left: '50%', transform: 'translateX(-50%)', width: 36, height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.2)', zIndex: 2 }} />
            {messageCard({ borderRadius: `${t.borderRadius}px ${t.borderRadius}px 0 0`, paddingTop: 8 }, true)}
          </div>
        </div>
      </>
    );
  }

  if (form.messageType === 'banner_top') {
    return phoneFrame(
      <>
        <div style={{ position: 'absolute', top: 24, left: 0, right: 0, zIndex: 10, padding: '0 8px' }}>
          {messageCard({ borderRadius: radius, boxShadow: '0 4px 16px rgba(0,0,0,0.12)' }, true)}
        </div>
        {appContent}
      </>
    );
  }

  if (form.messageType === 'banner_bottom') {
    return phoneFrame(
      <>
        {appContent}
        <div style={{ position: 'absolute', bottom: 14, left: 0, right: 0, zIndex: 10, padding: '0 8px' }}>
          {messageCard({ borderRadius: radius, boxShadow: '0 -4px 16px rgba(0,0,0,0.12)' }, true)}
        </div>
      </>
    );
  }

  // fullscreen
  const fullscreenImage = Boolean(form.imageUrl) && form.imagePosition !== 'background';
  return phoneFrame(
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: t.backgroundColor,
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10,
        // `background` fills the screen behind the copy. This branch used to
        // draw the picture at 40% height whatever the campaign chose, so
        // `background` and `center` both came out as `top`.
        ...(Boolean(form.imageUrl) && form.imagePosition === 'background'
          ? { backgroundImage: `url(${form.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
          : {}),
      }}
    >
      <button
        aria-label="Close"
        style={{ position: 'absolute', top: 8, right: 12, width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,0,0,0.3)', color: '#fff', border: 'none', fontSize: 12, cursor: 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}
      >
        <X size={12} aria-hidden />
      </button>
      {fullscreenImage && form.imagePosition === 'top' && (
        <div style={{ width: '100%', height: '40%', background: '#e5e7eb', overflow: 'hidden' }}>
          <img src={form.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
        </div>
      )}
      <div
        style={{
          flex: 1,
          padding: '20px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          ...(Boolean(form.imageUrl) && form.imagePosition === 'background'
            ? { background: t.overlayColor || 'rgba(0,0,0,0.4)' }
            : {}),
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 700, color: t.titleColor, marginBottom: 8, lineHeight: '1.3' }}>
          {form.title || 'Message title'}
        </div>
        {form.body && (
          <div style={{ fontSize: 12, color: t.textColor, lineHeight: '1.6', opacity: 0.85 }}>
            {form.body}
          </div>
        )}
        {fullscreenImage && form.imagePosition === 'center' && (
          <div style={{ marginTop: 12, borderRadius: 8, overflow: 'hidden', maxHeight: 140 }}>
            <img src={form.imageUrl} alt="" style={{ width: '100%', height: 140, objectFit: 'cover' }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          </div>
        )}
        {renderButtons()}
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────

export default function CampaignEditorPage() {
  const { projectId, id } = useParams<{ projectId: string; id?: string }>();
  const navigate = useNavigate();
  const isEditing = !!id;

  const { data: existingMessage, isLoading, error, refetch } = useInAppMessage(projectId, id);
  const createMutation = useCreateInAppMessage(projectId!);
  const updateMutation = useUpdateInAppMessage(projectId!, id || '');

  const [form, setForm] = useState<FormState>(defaultForm);
  const [step, setStep] = useState<EditorStep>('content');
  /** Which preset the content came from, for the gallery's selected state. */
  const [presetId, setPresetId] = useState('');
  const [pendingPreset, setPendingPreset] = useState<InAppPreset | null>(null);

  /**
   * Fills the content fields from a preset.
   *
   * Presentation only — trigger, audience and schedule are left alone,
   * because those are decisions about this campaign rather than about its
   * shape, and the steps after this one ask for them. The campaign's name is
   * left alone too: it is how someone finds this message later, and a preset
   * cannot know what to call it.
   */
  /** True when there is content a preset would overwrite. */
  const hasContent =
    form.title.trim() !== '' ||
    form.body.trim() !== '' ||
    form.imageUrl.trim() !== '' ||
    form.buttons.length > 0;

  const handlePresetSelect = (preset: InAppPreset) => {
    if (hasContent) {
      setPendingPreset(preset);
      return;
    }
    applyPreset(preset);
  };

  const applyPreset = (preset: InAppPreset) => {
    const content = preset.content;
    setForm((current) => ({
      ...current,
      messageType: content.messageType,
      title: content.title,
      body: content.body,
      imageUrl: content.imageUrl,
      imagePosition: content.imagePosition,
      // Copied rather than shared: editing a button afterwards must not
      // rewrite the preset for the rest of the session.
      buttons: content.buttons.map((b) => ({ ...b })),
      theme: { ...current.theme, ...content.theme },
      dismissOnTapOutside: content.dismissOnTapOutside,
      autoDismissSeconds: content.autoDismissSeconds,
    }));
    setPresetId(preset.id);
  };

  const startBlank = () => {
    setForm((current) => ({
      ...current,
      messageType: defaultForm.messageType,
      title: '',
      body: '',
      imageUrl: '',
      imagePosition: defaultForm.imagePosition,
      buttons: [],
      theme: defaultForm.theme,
      dismissOnTapOutside: defaultForm.dismissOnTapOutside,
      autoDismissSeconds: defaultForm.autoDismissSeconds,
    }));
    setPresetId('');
  };

  useEffect(() => {
    if (existingMessage) {
      setForm({
        name: existingMessage.name,
        messageType: existingMessage.messageType,
        title: existingMessage.title,
        body: existingMessage.body || '',
        imageUrl: existingMessage.imageUrl || '',
        imagePosition: existingMessage.imagePosition || 'top',
        buttons: existingMessage.buttons || [],
        theme: existingMessage.theme || defaultForm.theme,
        dismissOnTapOutside: existingMessage.dismissOnTapOutside,
        autoDismissSeconds: existingMessage.autoDismissSeconds,
        triggerType: existingMessage.triggerType,
        triggerEvent: existingMessage.triggerEvent || '',
        triggerScreen: existingMessage.triggerScreen || '',
        triggerDelaySeconds: existingMessage.triggerDelaySeconds,
        userType: existingMessage.userType,
        mixpanelCohortId: existingMessage.mixpanelCohortId || '',
        startsAt: existingMessage.startsAt || '',
        endsAt: existingMessage.endsAt || '',
        priority: existingMessage.priority,
        maxImpressionsPerUser: existingMessage.maxImpressionsPerUser,
        minIntervalSeconds: existingMessage.minIntervalSeconds,
        tags: existingMessage.tags || [],
      });
    }
  }, [existingMessage]);

  const handleSave = async () => {
    if (!form.name || !form.title) {
      toast({ title: 'Name and title are required', variant: 'destructive' });
      return;
    }
    try {
      const payload = {
        ...form,
        body: form.body || undefined,
        imageUrl: form.imageUrl || undefined,
        triggerEvent: form.triggerEvent || undefined,
        triggerScreen: form.triggerScreen || undefined,
        mixpanelCohortId: form.mixpanelCohortId || undefined,
        startsAt: form.startsAt || undefined,
        endsAt: form.endsAt || undefined,
        tags: form.tags.length > 0 ? form.tags : undefined,
      };
      if (isEditing) {
        await updateMutation.mutateAsync(payload);
        toast({ title: 'Campaign updated' });
      } else {
        const created = await createMutation.mutateAsync(payload);
        toast({ title: 'Campaign created' });
        navigate(`/projects/${projectId}/in-app-messages/${created.id}`, { replace: true });
      }
    } catch {
      toast({ title: 'Could not save', variant: 'destructive' });
    }
  };

  const addButton = () => {
    setForm({
      ...form,
      buttons: [
        ...form.buttons,
        {
          id: `btn_${Date.now()}`,
          text: 'Click Me',
          action: 'dismiss',
          style: form.buttons.length === 0 ? 'primary' : 'secondary',
        },
      ],
    });
  };

  const updateButton = (i: number, u: Partial<MessageButton>) => {
    const btns = [...form.buttons];
    btns[i] = { ...btns[i], ...u };
    setForm({ ...form, buttons: btns });
  };

  const removeButton = (i: number) => {
    setForm({ ...form, buttons: form.buttons.filter((_, idx) => idx !== i) });
  };

  const updateTheme = (key: keyof MessageTheme, value: any) => {
    setForm({ ...form, theme: { ...form.theme, [key]: value } });
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const currentStepIdx = STEPS.findIndex((s) => s.key === step);

  const listPath = `/projects/${projectId}/in-app-messages`;

  if (isEditing && isLoading) return <PageLoading />;

  // A missing, foreign or malformed id is not found; anything else is a failed load.
  // A failed refetch keeps the form the person is typing in.
  if (isEditing && error && !existingMessage && !isNotFound(error)) {
    return (
      <Page width="full">
        <QueryError error={error} onRetry={() => refetch()} what="this campaign" />
      </Page>
    );
  }

  if (isEditing && !existingMessage) {
    return (
      <Page width="full">
        <EmptyState
          icon={MessageSquare}
          title="Campaign not found."
          action={
            <Button variant="outline" asChild>
              <Link to={listPath}>
                <ArrowLeft /> Back to in-app messages
              </Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const saveStatus = isSaving ? 'Saving...' : !form.name || !form.title ? 'Name and title are required.' : '';

  return (
    <Page width="full">
      <PageHeader
        title={isEditing ? 'Edit campaign' : 'New campaign'}
        description={form.name || undefined}
        back={{ to: listPath, label: 'In-app messages' }}
        badge={<Badge variant="outline">{MESSAGE_TYPES.find((t) => t.value === form.messageType)?.label || 'Modal'}</Badge>}
      />

      {/* ─── Step Progress ─── */}
      <div className="flex flex-wrap items-center gap-1">
        {STEPS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStep(s.key)}
            className={cn(
              'flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
              step === s.key
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full text-xs font-semibold',
                step === s.key ? 'bg-primary-foreground text-primary' : 'bg-muted text-muted-foreground',
              )}
            >
              {s.num}
            </span>
            {s.label}
          </button>
        ))}
      </div>

      {/* ─── Main Content: Editor + Preview ─── */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Left: Editor Panel */}
        <section aria-label="Campaign form" className="min-w-0 flex-1 space-y-4">

          {/* ── Step 1: Content & Design ── */}
          {step === 'content' && (
            <>
              {/* Above the fields, because choosing one rewrites them —
                  a decision that comes first, not one offered halfway down. */}
              <InAppTemplateGallery
                selectedPresetId={presetId}
                onSelect={handlePresetSelect}
                onStartBlank={startBlank}
              />

              {/* Campaign name */}
              <div className="space-y-2">
                <Label htmlFor="campaign-editor-campaign-name">Campaign name</Label>
                <Input id="campaign-editor-campaign-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Welcome Offer Modal"
                />
              </div>

              {/* Message type */}
              <div className="space-y-2">
                <p id="message-type-label" className="text-sm font-medium">Message type</p>
                <div role="group" aria-labelledby="message-type-label" className="grid grid-cols-5 gap-2">
                  {MESSAGE_TYPES.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setForm({ ...form, messageType: type.value })}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-lg border-2 p-2.5 text-center transition-colors',
                        form.messageType === type.value
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-transparent bg-muted/50 hover:bg-muted',
                      )}
                    >
                      <type.icon className="size-5" />
                      <span className="text-xs font-medium leading-tight">{type.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Message Content */}
              <Card>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="campaign-editor-title">Title *</Label>
                    <Input id="campaign-editor-title"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Welcome to our app!"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campaign-editor-body">Body</Label>
                    <Textarea id="campaign-editor-body"
                      value={form.body}
                      onChange={(e) => setForm({ ...form, body: e.target.value })}
                      placeholder="Add a description for your message..."
                      rows={2}
                      className="resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="campaign-editor-image-url">Image URL</Label>
                      <Input id="campaign-editor-image-url"
                        value={form.imageUrl}
                        onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                        placeholder="https://example.com/hero.png"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-editor-position">Position</Label>
                      <Select value={form.imagePosition} onValueChange={(v) => setForm({ ...form, imagePosition: v })}>
                        <SelectTrigger id="campaign-editor-position"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="top">Top</SelectItem>
                          <SelectItem value="center">Center</SelectItem>
                          <SelectItem value="background">Background</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* CTA buttons */}
              <Card>
                <CardHeader>
                  <CardTitle>CTA buttons</CardTitle>
                  <CardAction>
                    <Button variant="ghost" size="sm" onClick={addButton} disabled={form.buttons.length >= 3}>
                      <Plus /> Add button
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-2">
                  {form.buttons.map((btn, i) => (
                    <div key={btn.id} className="flex items-start gap-2 rounded-md border bg-muted/30 p-3">
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                        <Input
                          value={btn.text}
                          onChange={(e) => updateButton(i, { text: e.target.value })}
                          placeholder="Label"
                          aria-label="Button label"
                        />
                        <Select value={btn.action} onValueChange={(v: any) => updateButton(i, { action: v })}>
                          <SelectTrigger aria-label="Button action"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="dismiss">Dismiss</SelectItem>
                            <SelectItem value="url">Open URL</SelectItem>
                            <SelectItem value="deep_link">Deep link</SelectItem>
                            <SelectItem value="custom_event">Event</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={btn.style} onValueChange={(v: any) => updateButton(i, { style: v })}>
                          <SelectTrigger aria-label="Button style"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="primary">Primary</SelectItem>
                            <SelectItem value="secondary">Secondary</SelectItem>
                            <SelectItem value="text">Text</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label="Remove button"
                            onClick={() => removeButton(i)}
                          >
                            <X />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Remove button</TooltipContent>
                      </Tooltip>
                    </div>
                  ))}
                  {form.buttons.length === 0 && (
                    <p className="py-2 text-center text-xs text-muted-foreground">
                      No buttons — message will have a close/dismiss button only
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Appearance */}
              <Card>
                <CardHeader>
                  <CardTitle>Appearance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {[
                      { key: 'backgroundColor', label: 'Background' },
                      { key: 'titleColor', label: 'Title' },
                      { key: 'textColor', label: 'Body text' },
                    ].map(({ key, label }) => (
                      <div key={key} className="space-y-2">
                        <Label htmlFor={`theme-${key}-color`}>{label}</Label>
                        <div className="flex items-center gap-2">
                          {/* The kit has no colour picker, so the browser's stays, sized like an Input. */}
                          <input
                            id={`theme-${key}-color`}
                            type="color"
                            value={(form.theme as any)[key] || '#000000'}
                            onChange={(e) => updateTheme(key as keyof MessageTheme, e.target.value)}
                            className="size-9 shrink-0 cursor-pointer rounded-md border p-0"
                          />
                          <Input aria-label={`${label} hex code`}
                            value={(form.theme as any)[key] || ''}
                            onChange={(e) => updateTheme(key as keyof MessageTheme, e.target.value)}
                            className="font-mono"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="theme-button-color">Button color</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id="theme-button-color"
                          type="color"
                          value={form.theme.buttonPrimaryColor || '#6366f1'}
                          onChange={(e) => updateTheme('buttonPrimaryColor', e.target.value)}
                          className="size-9 shrink-0 cursor-pointer rounded-md border p-0"
                        />
                        <Input aria-label="Button hex code"
                          value={form.theme.buttonPrimaryColor || ''}
                          onChange={(e) => updateTheme('buttonPrimaryColor', e.target.value)}
                          className="font-mono"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-editor-corner-radius">Corner radius</Label>
                      <Input id="campaign-editor-corner-radius"
                        type="number"
                        value={form.theme.borderRadius ?? 16}
                        onChange={(e) => updateTheme('borderRadius', parseInt(e.target.value, 10))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-editor-animation">Animation</Label>
                      <Select value={form.theme.animation || 'fade'} onValueChange={(v: any) => updateTheme('animation', v)}>
                        <SelectTrigger id="campaign-editor-animation"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ANIMATIONS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <Label htmlFor="dismiss-on-tap-outside">Dismiss on tap outside</Label>
                    <Switch
                      id="dismiss-on-tap-outside"
                      checked={form.dismissOnTapOutside}
                      onCheckedChange={(v) => setForm({ ...form, dismissOnTapOutside: v })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campaign-editor-auto-dismiss-seconds">Auto-dismiss (seconds)</Label>
                    <Input id="campaign-editor-auto-dismiss-seconds"
                      type="number"
                      value={form.autoDismissSeconds ?? ''}
                      onChange={(e) => setForm({ ...form, autoDismissSeconds: e.target.value ? parseInt(e.target.value, 10) : null })}
                      placeholder="Leave empty to disable"
                    />
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* ── Step 2: Trigger ── */}
          {step === 'trigger' && (
            <>
              <div className="space-y-2">
                <p id="trigger-type-label" className="text-sm font-medium">When to show</p>
                <div role="group" aria-labelledby="trigger-type-label" className="space-y-2">
                  {TRIGGER_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setForm({ ...form, triggerType: t.value })}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg border-2 px-4 py-3 text-left transition-colors',
                        form.triggerType === t.value
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-transparent bg-muted/40 hover:bg-muted/70',
                      )}
                    >
                      <div>
                        <p className="text-sm font-medium">{t.label}</p>
                        <p className="text-xs text-muted-foreground">{t.desc}</p>
                      </div>
                      {form.triggerType === t.value && (
                        <div className="size-2 rounded-full bg-primary" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {form.triggerType === 'on_event' && (
                <Card>
                  <CardContent className="space-y-2">
                    <Label htmlFor="campaign-editor-event-name">Event name</Label>
                    <Input id="campaign-editor-event-name"
                      value={form.triggerEvent}
                      onChange={(e) => setForm({ ...form, triggerEvent: e.target.value })}
                      placeholder="e.g. purchase_completed"
                    />
                  </CardContent>
                </Card>
              )}

              {form.triggerType === 'on_screen' && (
                <Card>
                  <CardContent className="space-y-2">
                    <Label htmlFor="campaign-editor-screen-name">Screen name</Label>
                    <Input id="campaign-editor-screen-name"
                      value={form.triggerScreen}
                      onChange={(e) => setForm({ ...form, triggerScreen: e.target.value })}
                      placeholder="e.g. home, product_detail"
                    />
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="campaign-editor-delay-before-showing-seconds">Delay before showing (seconds)</Label>
                    <Input id="campaign-editor-delay-before-showing-seconds"
                      type="number"
                      value={form.triggerDelaySeconds}
                      onChange={(e) => setForm({ ...form, triggerDelaySeconds: parseInt(e.target.value, 10) || 0 })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campaign-editor-priority">Priority</Label>
                    <Input id="campaign-editor-priority"
                      type="number"
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value, 10) || 0 })}
                    />
                    <p className="text-xs text-muted-foreground">Higher = shown first when multiple messages match</p>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* ── Step 3: Users ── */}
          {step === 'users' && (
            <>
              <div className="space-y-2">
                <p id="target-users-label" className="text-sm font-medium">Audience</p>
                <div role="group" aria-labelledby="target-users-label" className="space-y-2">
                  {USER_TYPES.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => setForm({ ...form, userType: a.value })}
                      className={cn(
                        'flex w-full items-center justify-between rounded-lg border-2 px-4 py-3 text-left transition-colors',
                        form.userType === a.value
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-transparent bg-muted/40 hover:bg-muted/70',
                      )}
                    >
                      <p className="text-sm font-medium">{a.label}</p>
                      {form.userType === a.value && <div className="size-2 rounded-full bg-primary" />}
                    </button>
                  ))}
                </div>
              </div>

              {form.userType === 'cohort' && (
                <Card>
                  <CardContent className="space-y-2">
                    <Label htmlFor="campaign-editor-mixpanel-cohort-id">Mixpanel cohort ID</Label>
                    <Input id="campaign-editor-mixpanel-cohort-id"
                      value={form.mixpanelCohortId}
                      onChange={(e) => setForm({ ...form, mixpanelCohortId: e.target.value })}
                      placeholder="Paste cohort ID"
                    />
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {/* ── Step 4: Schedule & Limits ── */}
          {step === 'schedule' && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Schedule window</CardTitle>
                  <CardDescription>Optionally restrict when this message is shown</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="starts-at">Start date</Label>
                      <DateTimePicker
                        id="starts-at"
                        value={form.startsAt ? new Date(form.startsAt) : undefined}
                        onChange={(d) => setForm({ ...form, startsAt: d ? d.toISOString() : '' })}
                        placeholder="Select start"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ends-at">End date</Label>
                      <DateTimePicker
                        id="ends-at"
                        value={form.endsAt ? new Date(form.endsAt) : undefined}
                        onChange={(d) => setForm({ ...form, endsAt: d ? d.toISOString() : '' })}
                        placeholder="Select end"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Frequency caps</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="campaign-editor-max-shows-per-person">Max shows per person</Label>
                      <Input id="campaign-editor-max-shows-per-person"
                        type="number"
                        value={form.maxImpressionsPerUser ?? ''}
                        onChange={(e) => setForm({ ...form, maxImpressionsPerUser: e.target.value ? parseInt(e.target.value, 10) : null })}
                        placeholder="Unlimited"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="campaign-editor-min-interval-seconds">Min interval (seconds)</Label>
                      <Input id="campaign-editor-min-interval-seconds"
                        type="number"
                        value={form.minIntervalSeconds ?? ''}
                        onChange={(e) => setForm({ ...form, minIntervalSeconds: e.target.value ? parseInt(e.target.value, 10) : null })}
                        placeholder="No limit"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Tags</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Input
                    value={form.tags.join(', ')}
                    onChange={(e) => setForm({ ...form, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
                    placeholder="onboarding, promo, seasonal"
                    aria-label="Tags"
                  />
                  <p className="text-xs text-muted-foreground">Comma-separated for organization</p>
                </CardContent>
              </Card>
            </>
          )}

          {/* ── Step Navigation ─── */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              disabled={currentStepIdx === 0}
              onClick={() => setStep(STEPS[currentStepIdx - 1].key)}
            >
              ← Previous
            </Button>
            {currentStepIdx < STEPS.length - 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep(STEPS[currentStepIdx + 1].key)}
              >
                Next →
              </Button>
            )}
          </div>
        </section>

        {/* Right: live preview panel */}
        <aside className="flex w-full shrink-0 flex-col items-center gap-3 rounded-xl border bg-muted/40 py-4 lg:sticky lg:top-0 lg:w-[340px]">
          <p className="text-sm font-medium text-muted-foreground">Live preview</p>
          <PhonePreview form={form} />
        </aside>
      </div>

      <PageActionBar>
        <p className="text-sm text-muted-foreground">{saveStatus}</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate(listPath)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            <Save />
            {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Create campaign'}
          </Button>
        </div>
      </PageActionBar>

      <Dialog
        open={pendingPreset !== null}
        onOpenChange={(open) => { if (!open) setPendingPreset(null); }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Replace what you&rsquo;ve written?</DialogTitle>
            <DialogDescription>
              Applying &ldquo;{pendingPreset?.name}&rdquo; overwrites the
              layout, title, body, image and buttons of this message. The
              name, trigger, audience and schedule are left as they are.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingPreset(null)}>
              Keep what I have
            </Button>
            <Button
              onClick={() => {
                if (pendingPreset) applyPreset(pendingPreset);
                setPendingPreset(null);
              }}
            >
              Replace content
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
