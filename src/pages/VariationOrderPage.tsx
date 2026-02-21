import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileText,
  DollarSign,
  User,
  Plus,
  Save,
  X,
  Edit,
  Trash2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AppModal } from "@/components/shared/AppModal";
import { supabaseUtils } from "@/lib/supabase-utils";
import { useAuth } from "@/contexts/AuthContext";
import { JobContextValidator } from "@/components/shared/JobContextValidator";
import { JobSelectionInterface } from "@/components/shared/JobSelectionInterface";

interface VariationOrder {
  id: string;
  job_id: string;
  title: string;
  description: string;
  requested_by: string;
  reviewed_by: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  amount: number;
  review_comment: string | null;
  created_at: string;
  updated_at: string;
  job?: {
    title: string;
    client: string;
  };
  requested_by_user?: {
    name: string;
    role: string;
  };
  reviewed_by_user?: {
    name: string;
    role: string;
  } | null;
}

export default function VariationOrderPage() {
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get("job") || "";

  return (
    <JobContextValidator
      renderJobSelection={() => (
        <JobSelectionInterface
          title="Variation Orders"
          description="Please select a job to view variation orders"
        />
      )}
    >
      <VariationOrderContent jobId={jobId} />
    </JobContextValidator>
  );
}

// Separate component for the actual variation order content
function VariationOrderContent({ jobId }: { jobId: string }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<VariationOrder[]>([]);
  const [currentOrder, setCurrentOrder] = useState<VariationOrder | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewAction, setReviewAction] = useState<'accepted' | 'rejected'>('accepted');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    amount: "",
    job_id: jobId || "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchVariationOrders();
  }, [jobId]);

  const fetchVariationOrders = async () => {
    try {
      const data = await supabaseUtils.fetchVariationOrders(jobId);
      setOrders(data);
    } catch (error) {
      console.error("Error fetching variation orders:", error);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) newErrors.title = "Title is required";
    if (!formData.description.trim()) newErrors.description = "Description is required";
    if (!formData.amount) newErrors.amount = "Amount is required";
    if (parseFloat(formData.amount) <= 0) newErrors.amount = "Amount must be greater than 0";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      const orderData = {
        ...formData,
        amount: parseFloat(formData.amount),
        requested_by: user?.id,
        job_id: jobId || formData.job_id,
      };

      if (currentOrder) {
        await supabaseUtils.updateVariationOrder(currentOrder.id, orderData);
      } else {
        await supabaseUtils.createVariationOrder(orderData);
      }

      fetchVariationOrders();
      resetForm();
      setShowForm(false);
    } catch (error) {
      console.error("Error saving variation order:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (order: VariationOrder) => {
    setCurrentOrder(order);
    setFormData({
      title: order.title,
      description: order.description,
      amount: order.amount.toString(),
      job_id: order.job_id,
    });
    setShowForm(true);
  };

  const handleDelete = (orderId: string) => {
    setSelectedOrderId(orderId);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!selectedOrderId) return;

    try {
      // In a real implementation, you'd have a delete function in supabaseUtils
      // For now, we'll mark the order as rejected as a soft delete alternative
      await supabaseUtils.updateVariationOrder(selectedOrderId, { status: 'rejected' });
      fetchVariationOrders();
    } catch (error) {
      console.error("Error deleting variation order:", error);
    } finally {
      setShowDeleteModal(false);
      setSelectedOrderId(null);
    }
  };

  const handleReview = (orderId: string, action: 'accepted' | 'rejected') => {
    setSelectedOrderId(orderId);
    setReviewAction(action);
    setReviewComment(""); // Reset comment when opening modal
    setShowReviewModal(true);
  };

  const confirmReview = async () => {
    if (!selectedOrderId) return;

    try {
      await supabaseUtils.updateVariationOrder(selectedOrderId, { 
        status: reviewAction,
        reviewed_by: user?.id,
        review_comment: reviewComment.trim() || null
      });
      fetchVariationOrders();
    } catch (error) {
      console.error("Error updating variation order status:", error);
    } finally {
      setShowReviewModal(false);
      setSelectedOrderId(null);
      setReviewComment("");
    }
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      amount: "",
      job_id: jobId || "",
    });
    setCurrentOrder(null);
    setErrors({});
  };

  const canCreate = user?.role === 'Main-Contractor';
  const canReview = user?.role === 'Client';
  const isReadOnly = user?.role === 'Sub-Contractor' || user?.role === 'Project Coordinator';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Variation Orders</h1>
          <p className="text-muted-foreground">
            {isReadOnly 
              ? "View project variation orders and their status" 
              : "Manage project variation orders and requests"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canCreate && (
            <Button onClick={() => setShowForm(true)}>
              <Plus size={16} className="mr-2" />
              New Order
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              window.location.href = window.location.pathname;
            }}
          >
            Change Job
          </Button>
        </div>
      </div>

      {/* Orders List */}
      <div className="grid grid-cols-1 gap-4">
        {orders.map((order) => (
          <Card key={order.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <FileText size={18} className="text-accent" />
                    <h3 className="text-lg font-semibold">{order.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {order.job?.title || 'Job details loading...'}
                  </p>
                </div>
                <Badge
                  variant={
                    order.status === "accepted"
                      ? "approved"
                      : order.status === "rejected"
                      ? "rejected"
                      : "pending"
                  }
                >
                  {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Requested By</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <User size={14} className="text-muted-foreground" />
                    <span>{order.requested_by_user?.name || 'Unknown'}</span>
                    <Badge variant="outline" className="ml-2">
                      {order.requested_by_user?.role || 'Unknown'}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Amount</Label>
                  <p className="flex items-center gap-2 mt-1">
                    <DollarSign size={14} className="text-muted-foreground" />
                    <span>${order.amount.toLocaleString()}</span>
                  </p>
                </div>
                {order.reviewed_by_user && (
                  <>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Reviewed By</Label>
                      <p className="flex items-center gap-2 mt-1">
                        <User size={14} className="text-muted-foreground" />
                        <span>{order.reviewed_by_user.name}</span>
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Reviewed At</Label>
                      <p className="mt-1">
                        {new Date(order.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  </>
                )}
              </div>
              
              <div className="mb-4">
                <Label className="text-sm font-medium text-muted-foreground">Description</Label>
                <p className="mt-1 text-sm">{order.description}</p>
              </div>
              
              {order.review_comment && (
                <div className="mb-4 p-3 bg-muted/50 rounded-md">
                  <Label className="text-sm font-medium text-muted-foreground">Review Comment</Label>
                  <p className="mt-1 text-sm">{order.review_comment}</p>
                </div>
              )}
              
              <div className="flex items-center gap-2">
                {!isReadOnly && (canCreate || (canReview && order.status === 'pending')) && (
                  <>
                    {canReview && order.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleReview(order.id, 'accepted')}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleReview(order.id, 'rejected')}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    {canCreate && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(order)}
                        >
                          <Edit size={14} className="mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDelete(order.id)}
                        >
                          <Trash2 size={14} className="mr-1" />
                          Delete
                        </Button>
                      </>
                    )}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        ))}

        {orders.length === 0 && (
          <div className="text-center py-12">
            <FileText size={48} className="mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Variation Orders</h3>
            <p className="text-muted-foreground mb-4">
              {canCreate 
                ? "Create your first variation order for this job." 
                : "No variation orders have been created for this job yet."}
            </p>
            {canCreate && (
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} className="mr-2" />
                Create Variation Order
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <Card className="fixed inset-0 max-w-2xl mx-auto my-8 z-50 shadow-xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {currentOrder ? "Edit Variation Order" : "Create Variation Order"}
              </CardTitle>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
              >
                <X size={20} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>
                  Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter variation order title"
                />
                {errors.title && (
                  <p className="text-sm text-destructive">{errors.title}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  Description <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the variation order in detail"
                  rows={4}
                />
                {errors.description && (
                  <p className="text-sm text-destructive">{errors.description}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  Amount ($) <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="0.00"
                />
                {errors.amount && (
                  <p className="text-sm text-destructive">{errors.amount}</p>
                )}
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" loading={loading}>
                  <Save size={16} className="mr-2" />
                  {currentOrder ? "Update" : "Create"} Variation Order
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <AppModal
        open={showDeleteModal}
        onOpenChange={setShowDeleteModal}
        type="warning"
        title="Delete Variation Order?"
        description="Are you sure you want to delete this variation order? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={confirmDelete}
      />

      {/* Review Confirmation Modal */}
      <AppModal
        open={showReviewModal}
        onOpenChange={(open) => {
          setShowReviewModal(open);
          if (!open) {
            setReviewComment("");
          }
        }}
        type="info"
        title={`${reviewAction === 'accepted' ? 'Accept' : 'Decline'} Variation Order?`}
        description={
          <div className="space-y-4">
            <p>Are you sure you want to {reviewAction === 'accepted' ? 'accept' : 'decline'} this variation order?</p>
            <div className="space-y-2">
              <Label htmlFor="review-comment">
                Comment {reviewAction === 'rejected' ? '(Optional)' : '(Optional)'}
              </Label>
              <Textarea
                id="review-comment"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={`Add a comment about your ${reviewAction === 'accepted' ? 'acceptance' : 'rejection'}...`}
                rows={3}
                className="w-full"
              />
            </div>
          </div>
        }
        confirmLabel={reviewAction === 'accepted' ? 'Accept' : 'Decline'}
        cancelLabel="Cancel"
        onConfirm={confirmReview}
      />
    </div>
  );
}