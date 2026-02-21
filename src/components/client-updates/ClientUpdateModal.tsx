import { useState } from 'react';
import { clientUpdateUtils, ClientUpdate } from '@/lib/supabase-client-updates';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar, FileText, Image as ImageIcon, X } from 'lucide-react';

interface ClientUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  update?: ClientUpdate | null;
  onSuccess?: () => void;
}

export default function ClientUpdateModal({
  isOpen,
  onClose,
  jobId,
  update,
  onSuccess,
}: ClientUpdateModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    update_date: update?.update_date || new Date().toISOString().split('T')[0],
    progress_status: update?.progress_status || 'on_track',
    executive_summary: update?.executive_summary || '',
  });

  const isViewMode = !!update && update.created_by !== user?.id;
  const isEditMode = !!update && update.created_by === user?.id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user?.id) {
      toast({
        title: 'Error',
        description: 'You must be logged in to create updates',
        variant: 'destructive',
      });
      return;
    }

    try {
      setLoading(true);

      if (isEditMode && update) {
        await clientUpdateUtils.updateClientUpdate(update.id, formData);
        toast({
          title: 'Success',
          description: 'Client update updated successfully',
        });
      } else {
        await clientUpdateUtils.createClientUpdate({
          ...formData,
          job_id: jobId,
          created_by: user.id,
        });
        toast({
          title: 'Success',
          description: 'Client update created successfully',
        });
      }

      onSuccess?.();
      onClose();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to save client update',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!update || !confirm('Are you sure you want to delete this client update?')) {
      return;
    }

    try {
      setLoading(true);
      await clientUpdateUtils.deleteClientUpdate(update.id);
      toast({
        title: 'Success',
        description: 'Client update deleted successfully',
      });
      onSuccess?.();
      onClose();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete client update',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {isViewMode
              ? 'View Client Update'
              : isEditMode
              ? 'Edit Client Update'
              : 'Create Client Update'}
          </DialogTitle>
          <DialogDescription>
            {isViewMode
              ? 'Client-facing project update details'
              : 'Provide a summary of project progress for clients'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Update Date */}
          <div className="space-y-2">
            <Label htmlFor="update_date" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Update Date
            </Label>
            <Input
              id="update_date"
              type="date"
              value={formData.update_date}
              onChange={(e) =>
                setFormData({ ...formData, update_date: e.target.value })
              }
              disabled={isViewMode}
              required
            />
          </div>

          {/* Progress Status */}
          <div className="space-y-2">
            <Label htmlFor="progress_status">Progress Status</Label>
            {isViewMode ? (
              <div>
                <Badge
                  className={clientUpdateUtils.getProgressStatusColor(
                    formData.progress_status
                  )}
                >
                  {clientUpdateUtils.getProgressStatusLabel(
                    formData.progress_status
                  )}
                </Badge>
              </div>
            ) : (
              <Select
                value={formData.progress_status}
                onValueChange={(value) =>
                  setFormData({ ...formData, progress_status: value as any })
                }
                disabled={isViewMode}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_track">On Track</SelectItem>
                  <SelectItem value="ahead">Ahead of Schedule</SelectItem>
                  <SelectItem value="delayed">Delayed</SelectItem>
                  <SelectItem value="at_risk">At Risk</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Executive Summary */}
          <div className="space-y-2">
            <Label htmlFor="executive_summary">Executive Summary</Label>
            <Textarea
              id="executive_summary"
              value={formData.executive_summary}
              onChange={(e) =>
                setFormData({ ...formData, executive_summary: e.target.value })
              }
              disabled={isViewMode}
              placeholder="Provide a brief summary of project progress, key achievements, and any concerns..."
              rows={6}
              required
            />
          </div>

          {/* Photos Section (View Mode) */}
          {isViewMode && update?.photos && update.photos.length > 0 && (
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4" />
                Photos ({update.photos.length})
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {update.photos.map((photo) => (
                  <div key={photo.id} className="relative group">
                    <img
                      src={photo.file_url}
                      alt={photo.caption || 'Update photo'}
                      className="w-full h-32 object-cover rounded-lg border"
                    />
                    {photo.caption && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {photo.caption}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Creator Info (View Mode) */}
          {isViewMode && update?.creator && (
            <div className="text-sm text-muted-foreground border-t pt-4">
              <p>
                Created by {update.creator.name} ({update.creator.role})
              </p>
              <p>
                {new Date(update.created_at).toLocaleDateString()} at{' '}
                {new Date(update.created_at).toLocaleTimeString()}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-between gap-2 pt-4 border-t">
            {isEditMode && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={loading}
              >
                Delete
              </Button>
            )}
            <div className="flex gap-2 ml-auto">
              <Button type="button" variant="outline" onClick={onClose}>
                {isViewMode ? 'Close' : 'Cancel'}
              </Button>
              {!isViewMode && (
                <Button type="submit" disabled={loading}>
                  {loading
                    ? 'Saving...'
                    : isEditMode
                    ? 'Update'
                    : 'Create Update'}
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
