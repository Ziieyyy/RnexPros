import { useState, useEffect } from 'react';
import { jobMembershipUtils, JobMember } from '@/lib/supabase-job-membership';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UserPlus, UserMinus, Users } from 'lucide-react';

interface JobMembersManagerProps {
  jobId: string;
}

export default function JobMembersManager({ jobId }: JobMembersManagerProps) {
  const [members, setMembers] = useState<JobMember[]>([]);
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('Sub-Contractor');
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  const roles = ['Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'];

  useEffect(() => {
    fetchMembers();
  }, [jobId]);

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const data = await jobMembershipUtils.fetchJobMembers(jobId);
      setMembers(data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch job members',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableUsers = async () => {
    try {
      const data = await jobMembershipUtils.fetchAvailableUsersForJob(jobId);
      setAvailableUsers(data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch available users',
        variant: 'destructive',
      });
    }
  };

  const handleAssignUser = async () => {
    if (!selectedUserId || !user?.id) return;

    try {
      await jobMembershipUtils.assignUserToJob(
        jobId,
        selectedUserId,
        selectedRole,
        user.id
      );

      toast({
        title: 'Success',
        description: 'User assigned to job successfully',
      });

      setIsDialogOpen(false);
      setSelectedUserId('');
      setSelectedRole('Sub-Contractor');
      fetchMembers();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to assign user',
        variant: 'destructive',
      });
    }
  };

  const handleRemoveUser = async (userId: string) => {
    if (!confirm('Are you sure you want to remove this user from the job?')) {
      return;
    }

    try {
      await jobMembershipUtils.removeUserFromJob(jobId, userId);

      toast({
        title: 'Success',
        description: 'User removed from job successfully',
      });

      fetchMembers();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to remove user',
        variant: 'destructive',
      });
    }
  };

  // Only Main-Contractors can manage members
  if (user?.role !== 'Main-Contractor') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team Members
          </CardTitle>
          <CardDescription>
            Users assigned to this project
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div>
                  <p className="font-medium">{member.user?.name}</p>
                  <Badge variant="outline" className="mt-1">
                    {member.role}
                  </Badge>
                </div>
              </div>
            ))}
            {members.length === 0 && (
              <p className="text-muted-foreground text-center py-4">
                No team members assigned yet
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Team Members
            </CardTitle>
            <CardDescription>
              Manage users assigned to this project
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button
                variant="default"
                size="sm"
                onClick={fetchAvailableUsers}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Assign User
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Assign User to Job</DialogTitle>
                <DialogDescription>
                  Select a user and their role for this project
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">User</label>
                  <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a user" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableUsers.map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name} ({u.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Role in this Job</label>
                  <Select value={selectedRole} onValueChange={setSelectedRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAssignUser}
                  disabled={!selectedUserId}
                >
                  Assign User
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div>
                <p className="font-medium">{member.user?.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline">{member.role}</Badge>
                  <span className="text-xs text-muted-foreground">
                    Assigned {new Date(member.assigned_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveUser(member.user_id)}
                className="text-destructive hover:text-destructive"
              >
                <UserMinus className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {members.length === 0 && (
            <p className="text-muted-foreground text-center py-4">
              No team members assigned yet. Click "Assign User" to add members.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
