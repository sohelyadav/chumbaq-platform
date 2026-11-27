import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, History, Mail, RotateCw, Trash2, UserPlus, X } from 'lucide-react';
import type { CreatedInvitation, ProjectMember, ProjectRole } from '@chumbaq/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectContent, SelectItem, SelectRoot as Select, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/use-toast';
import { useCurrentProject } from '@/contexts/project-context';
import { useAuth } from '@/hooks/use-auth';
import {
  reauthCancelled,
  serverMessage,
  useChangeMemberRole,
  useCreateInvitation,
  useProjectInvitations,
  useProjectMembers,
  useRemoveMember,
  useResendInvitation,
  useRevokeInvitation,
} from '@/hooks/use-project-members';
import { useProjects } from '@/hooks/use-projects';
import { copyText } from '@/lib/clipboard';
import { TableCard } from '@/components/table-card';
import { Page, PageHeader } from '@/components/page';
import { EmptyState } from '@/components/empty-state';
import { QueryError } from '@/components/query-error';
import { TableLoading } from '@/components/loading';
import { formatDate } from '@/lib/format';
import {
  ROLE_DESCRIPTIONS,
  assignableRoles,
  atSeatLimit,
  can,
  canManageMember,
  roleLabel,
  seatLabel,
  seatRefusalStands,
} from '@/lib/project-role';

const SEAT_LIMIT_MESSAGE = 'Your plan has no free seats. Upgrade to invite teammates.';

function RoleBadge({ role }: { role: ProjectRole }) {
  return <Badge variant={role === 'member' ? 'outline' : 'default'}>{roleLabel(role)}</Badge>;
}

function RolePicker({
  value,
  roles,
  onChange,
  disabled,
  id,
}: {
  value: ProjectRole;
  roles: ProjectRole[];
  onChange: (role: ProjectRole) => void;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as ProjectRole)} disabled={disabled}>
      <SelectTrigger id={id} className="w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {roles.map((role) => (
          <SelectItem key={role} value={role}>
            {roleLabel(role)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Who is in the project, who is invited, and inviting someone. Everyone in the project
 * sees the list; changing it needs `members.manage`, and only owners may make or change
 * owners. The server checks all of it again.
 */
export default function ProjectMembersPage() {
  const { projectId, project } = useCurrentProject();
  const { user } = useAuth();
  const { data: projectsResponse, dataUpdatedAt: seatsUpdatedAt, refetch: refetchProjects } = useProjects();
  const manages = can(project, 'members.manage');
  const myRole = project?.role ?? 'member';

  const { data: membersResponse, isLoading, error, refetch } = useProjectMembers(projectId);
  const { data: invitations, error: invitationsError, refetch: refetchInvitations } = useProjectInvitations(projectId, manages);
  const changeRole = useChangeMemberRole(projectId);
  const removeMember = useRemoveMember(projectId);
  const createInvitation = useCreateInvitation(projectId);
  const resendInvitation = useResendInvitation(projectId);
  const revokeInvitation = useRevokeInvitation(projectId);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ProjectRole>('member');
  const [inviteError, setInviteError] = useState<string | null>(null);
  // When the server last refused an invite for want of seats (ms), until something frees one.
  const [seatRefusedAt, setSeatRefusedAt] = useState<number | null>(null);
  // The link is in this state only, and only until the dialog closes: it is never shown again.
  const [created, setCreated] = useState<CreatedInvitation | null>(null);
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<ProjectMember | null>(null);

  // `meta.seats` is the caller's own billing account, so it only describes projects
  // billed to them. Elsewhere the server's refusal is what tells them.
  const seats = project?.isBillingOwner ? projectsResponse?.meta.seats : undefined;
  const refusalStands = seatRefusalStands(seatRefusedAt, seats, seatsUpdatedAt);
  const full = refusalStands || (seats ? atSeatLimit(seats) : false);

  // Fresh seats showing room bring the invite form back.
  useEffect(() => {
    if (seatRefusedAt !== null && !refusalStands) setSeatRefusedAt(null);
  }, [seatRefusedAt, refusalStands]);
  const roles = assignableRoles(myRole);

  const members = membersResponse?.members ?? [];

  const failed = (title: string, err: unknown) => {
    // Someone who cancelled the sign-in prompt knows why nothing happened.
    if (reauthCancelled(err)) return;
    toast({ title, description: serverMessage(err) ?? undefined, variant: 'destructive' });
  };

  const handleRoleChange = async (member: ProjectMember, role: ProjectRole) => {
    if (role === member.role) return;
    try {
      await changeRole.mutateAsync({ userId: member.userId, role });
      setSeatRefusedAt(null);
      toast({ title: 'Role changed', description: `${member.name || member.email} is now ${roleLabel(role).toLowerCase()}.` });
    } catch (err) {
      failed('Role not changed', err);
    }
  };

  const handleRemove = async () => {
    if (!removing) return;
    try {
      await removeMember.mutateAsync(removing.userId);
      setSeatRefusedAt(null);
      toast({ title: 'Removed from the project', description: removing.name || removing.email });
      setRemoving(null);
    } catch (err) {
      failed('Not removed', err);
    }
  };

  const showLink = (result: CreatedInvitation) => {
    setCopied(false);
    setCreated(result);
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setInviteError(null);
    const email = inviteEmail.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setInviteError('Enter an email address.');
      return;
    }
    try {
      const result = await createInvitation.mutateAsync({ email, role: inviteRole });
      setInviteEmail('');
      setInviteRole('member');
      showLink(result);
    } catch (err) {
      const message = serverMessage(err);
      if (message === SEAT_LIMIT_MESSAGE) {
        setSeatRefusedAt(Date.now());
        // So the count shown is the one the server just refused on.
        void refetchProjects();
      }
      else if (!reauthCancelled(err)) setInviteError(message ?? 'The invite was not sent. Try again.');
    }
  };

  const handleResend = async (invitationId: string) => {
    try {
      showLink(await resendInvitation.mutateAsync(invitationId));
    } catch (err) {
      failed('Invite not resent', err);
    }
  };

  const handleRevoke = async (invitationId: string) => {
    try {
      await revokeInvitation.mutateAsync(invitationId);
      setSeatRefusedAt(null);
      toast({ title: 'Invite cancelled' });
    } catch (err) {
      failed('Invite not cancelled', err);
    }
  };

  const handleCopy = async (text: string) => {
    if (!(await copyText(text))) {
      toast({
        title: 'Copy failed',
        description: 'Select the link and copy it yourself.',
        variant: 'destructive',
      });
      return;
    }
    setCopied(true);
  };

  const closeLink = () => {
    setCreated(null);
    setCopied(false);
  };

  return (
    <Page>
      <PageHeader
        title="Members"
        description={
          <>
            People who can open this project, and what their role lets them do.
            {seats && <span className="mt-1 block">{seatLabel(seats)}</span>}
            {can(project, 'activity.view') && (
              <span className="mt-1 block">
                <Link
                  to={`/projects/${projectId}/activity?group=team`}
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <History className="size-4" />
                  See who changed the team
                </Link>
              </span>
            )}
          </>
        }
      />

      <TableCard
        title={
          <>
            Members
            {membersResponse && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">({members.length})</span>
            )}
          </>
        }
        description="Owners can do everything. Admins manage channels, keys and members, but not owners. Members work with links, campaigns and people."
      >
        {isLoading ? (
          <TableLoading columns={3} rows={3} />
        ) : error ? (
          <div className="p-4">
            <QueryError error={error} onRetry={() => refetch()} what="members" />
          </div>
        ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  {manages && <TableHead className="w-12" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const isMe = member.userId === user?.id;
                  // The billing owner stays an owner until billing moves; yourself, from settings.
                  const editable =
                    manages && !isMe && !member.isBillingOwner && canManageMember(myRole, member.role);
                  return (
                    <TableRow key={member.userId}>
                      <TableCell>
                        <p className="text-sm font-medium">
                          {member.name || member.email}
                          {isMe && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}
                        </p>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {editable ? (
                            <RolePicker
                              value={member.role}
                              roles={roles}
                              disabled={changeRole.isPending}
                              onChange={(role) => void handleRoleChange(member, role)}
                            />
                          ) : (
                            <RoleBadge role={member.role} />
                          )}
                          {member.isBillingOwner && <Badge variant="secondary">Billing owner</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(member.createdAt)}
                      </TableCell>
                      {manages && (
                        <TableCell>
                          {editable && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-muted-foreground hover:text-destructive"
                                  aria-label={`Remove ${member.name || member.email}`}
                                  onClick={() => setRemoving(member)}
                                >
                                  <Trash2 />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Remove</TooltipContent>
                            </Tooltip>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
        )}
      </TableCard>

      {manages && (
        <TableCard
          title="Pending invites"
          description="Each link works once and for 7 days. Resending makes a new link and the old one stops working."
        >
          {invitationsError ? (
            <div className="p-4">
              <QueryError error={invitationsError} onRetry={() => refetchInvitations()} what="invites" />
            </div>
          ) : !invitations || invitations.length === 0 ? (
            <EmptyState icon={Mail} title="No pending invites." />
          ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Invited by</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="w-24" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((invitation) => {
                    const mayChange = canManageMember(myRole, invitation.role);
                    return (
                      <TableRow key={invitation.id}>
                        <TableCell className="text-sm">{invitation.email}</TableCell>
                        <TableCell>
                          <RoleBadge role={invitation.role} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {invitation.invitedBy?.name ?? 'Former member'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {invitation.expired ? (
                            <Badge variant="outline">Expired</Badge>
                          ) : (
                            formatDate(invitation.expiresAt)
                          )}
                        </TableCell>
                        <TableCell>
                          {mayChange && (
                            <div className="flex items-center justify-end gap-1">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Resend the invite to ${invitation.email}`}
                                    disabled={resendInvitation.isPending}
                                    onClick={() => void handleResend(invitation.id)}
                                  >
                                    <RotateCw />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Resend</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="hover:text-destructive"
                                    aria-label={`Cancel the invite to ${invitation.email}`}
                                    disabled={revokeInvitation.isPending}
                                    onClick={() => void handleRevoke(invitation.id)}
                                  >
                                    <X />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Cancel invite</TooltipContent>
                              </Tooltip>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
          )}
        </TableCard>
      )}

      {manages && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="size-4" />
              Invite
            </CardTitle>
            <CardDescription>They join with this role once they accept with that email address.</CardDescription>
          </CardHeader>
          <CardContent>
            {full ? (
              <Alert role="status">
                <AlertTitle>Upgrade to invite teammates</AlertTitle>
                <AlertDescription>
                  Every seat on this plan is taken. Remove someone or cancel a pending invite to free one.
                </AlertDescription>
              </Alert>
            ) : (
              <form onSubmit={handleInvite} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                  <div className="space-y-2">
                    <Label htmlFor="invite-email">Email address</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      autoComplete="off"
                      placeholder="colleague@example.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="invite-role">Role</Label>
                    <RolePicker id="invite-role" value={inviteRole} roles={roles} onChange={setInviteRole} />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[inviteRole]}</p>
                {inviteError && (
                  <Alert variant="destructive">
                    <AlertDescription>{inviteError}</AlertDescription>
                  </Alert>
                )}
                <Button type="submit" disabled={createInvitation.isPending}>
                  {createInvitation.isPending ? 'Inviting...' : 'Send invite'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={!!created} onOpenChange={(open) => !open && closeLink()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite link for {created?.invitation.email}</DialogTitle>
            <DialogDescription>
              {created?.emailSent
                ? 'Email sent. You can also share this link yourself.'
                : 'Email not sent — copy the link'}
            </DialogDescription>
          </DialogHeader>
          {created?.emailSkipped === 'daily_limit' && (
            <p className="text-sm text-muted-foreground">
              This account has sent its invite emails for today, so share the link yourself.
            </p>
          )}
          {created && (
            <div className="flex items-center gap-2">
              <code className="flex-1 select-all break-all rounded bg-muted p-3 font-mono text-sm">
                {created.inviteUrl}
              </code>
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy invite link"
                onClick={() => void handleCopy(created.inviteUrl)}
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            This is the only time the link is shown. It works once, for 7 days, and only for that email address.
          </p>
          <DialogFooter>
            <Button onClick={closeLink} className="w-full">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {removing?.name || removing?.email}?</DialogTitle>
            <DialogDescription>
              They lose access to this project at once. Pending invites they sent are cancelled.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void handleRemove()} disabled={removeMember.isPending}>
              {removeMember.isPending ? 'Removing...' : 'Remove'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
