import { useState } from "react";
import { Bell, Check, CheckCheck, Trash2, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";

const notifications = [
  {
    id: "1",
    type: "approval",
    title: "Daily log approved",
    message: "Your daily log for Downtown Office Complex (Feb 1) has been approved by Michael Brown.",
    time: "5 minutes ago",
    read: false,
    jobId: "1",
  },
  {
    id: "2",
    type: "comment",
    title: "New comment on daily log",
    message: "Sarah Johnson commented on your daily log: 'Great progress on the electrical work!'",
    time: "1 hour ago",
    read: false,
    jobId: "1",
  },
  {
    id: "3",
    type: "reminder",
    title: "Pending log submission",
    message: "You haven't submitted a daily log for Riverside Apartments today.",
    time: "2 hours ago",
    read: true,
    jobId: "2",
  },
  {
    id: "4",
    type: "update",
    title: "Schedule updated",
    message: "The schedule for Industrial Warehouse B has been updated. New completion date: March 15.",
    time: "3 hours ago",
    read: true,
    jobId: "3",
  },
  {
    id: "5",
    type: "alert",
    title: "Safety inspection scheduled",
    message: "A safety inspection has been scheduled for Shopping Mall Renovation on Feb 5 at 10:00 AM.",
    time: "5 hours ago",
    read: true,
    jobId: "4",
  },
  {
    id: "6",
    type: "rejection",
    title: "Daily log requires revision",
    message: "Your daily log for Highway Bridge Repair needs additional details. Please review and resubmit.",
    time: "Yesterday",
    read: true,
    jobId: "5",
  },
];

const typeColors: Record<string, string> = {
  approval: "bg-success/10 text-success",
  comment: "bg-info/10 text-info",
  reminder: "bg-warning/10 text-warning",
  update: "bg-primary/10 text-primary",
  alert: "bg-accent/10 text-accent",
  rejection: "bg-destructive/10 text-destructive",
};

export default function NotificationsPage() {
  const [notificationList, setNotificationList] = useState(notifications);
  const [filter, setFilter] = useState("all");

  const unreadCount = notificationList.filter((n) => !n.read).length;

  const filteredNotifications = notificationList.filter((n) => {
    if (filter === "all") return true;
    if (filter === "unread") return !n.read;
    return n.type === filter;
  });

  const markAsRead = (id: string) => {
    setNotificationList(
      notificationList.map((n) =>
        n.id === id ? { ...n, read: true } : n
      )
    );
  };

  const markAllAsRead = () => {
    setNotificationList(
      notificationList.map((n) => ({ ...n, read: true }))
    );
  };

  const deleteNotification = (id: string) => {
    setNotificationList(notificationList.filter((n) => n.id !== id));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            Notifications
            {unreadCount > 0 && (
              <Badge variant="info">{unreadCount} new</Badge>
            )}
          </h1>
          <p className="text-muted-foreground">
            Stay updated with your project activities.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck size={16} />
            Mark all as read
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48">
            <Filter size={16} className="mr-2" />
            <SelectValue placeholder="Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Notifications</SelectItem>
            <SelectItem value="unread">Unread Only</SelectItem>
            <SelectItem value="approval">Approvals</SelectItem>
            <SelectItem value="comment">Comments</SelectItem>
            <SelectItem value="reminder">Reminders</SelectItem>
            <SelectItem value="alert">Alerts</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Notifications List */}
      {filteredNotifications.length === 0 ? (
        <EmptyState type="notifications" />
      ) : (
        <Card variant="elevated">
          <CardContent className="p-0 divide-y">
            {filteredNotifications.map((notification) => (
              <div
                key={notification.id}
                className={cn(
                  "flex items-start gap-4 p-4 transition-colors hover:bg-muted/50",
                  !notification.read && "bg-accent/5"
                )}
              >
                {/* Icon */}
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
                    typeColors[notification.type]
                  )}
                >
                  <Bell size={18} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p
                        className={cn(
                          "font-medium text-foreground",
                          !notification.read && "font-semibold"
                        )}
                      >
                        {notification.title}
                      </p>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {notification.time}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!notification.read && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => markAsRead(notification.id)}
                          title="Mark as read"
                        >
                          <Check size={14} />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteNotification(notification.id)}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Unread indicator */}
                {!notification.read && (
                  <div className="w-2 h-2 rounded-full bg-accent flex-shrink-0 mt-2" />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
