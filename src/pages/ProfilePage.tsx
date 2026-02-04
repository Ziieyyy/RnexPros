import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  User,
  Mail,
  Shield,
  Bell,
  Lock,
  LogOut,
  Camera,
  Save,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AppModal } from "@/components/shared/AppModal";
import { useToast } from "@/components/ui/use-toast";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  const [profileData, setProfileData] = useState({
    fullName: "",
    email: "",
  });
  
  useEffect(() => {
    if (user) {
      setProfileData({
        fullName: user.name,
        email: user.email,
      });
    }
  }, [user]);

  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    pushNotifications: true,
    dailyDigest: false,
  });

  const handleSaveProfile = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ name: profileData.fullName })
        .eq('id', user.id);

      if (error) {
        throw error;
      }
      toast({
        title: "Profile Updated",
        description: "Your profile information has been saved successfully.",
        variant: "success",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update profile.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return null; // Or a loading indicator
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Profile & Settings</h1>
        <p className="text-muted-foreground">
          Manage your account settings and preferences.
        </p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="profile" className="gap-2">
            <User size={16} /> Profile
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell size={16} /> Notifications
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <Lock size={16} /> Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>
                Update your personal details. Email and role are fixed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full bg-primary flex items-center justify-center">
                    <User size={40} className="text-primary-foreground" />
                  </div>
                  <Button variant="secondary" size="icon" className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full">
                    <Camera size={14} />
                  </Button>
                </div>
                <div>
                  <p className="font-medium text-lg">{user.name}</p>
                  <Badge variant="info">{user.role}</Badge>
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={profileData.fullName}
                    onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                    icon={<User size={16} />}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profileData.email}
                    disabled
                    icon={<Mail size={16} />}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <div className="flex items-center gap-2 h-10 px-3 bg-muted rounded-md">
                    <Shield size={16} className="text-muted-foreground" />
                    <span className="text-sm">{user.role}</span>
                    <Badge variant="secondary" className="ml-auto text-xs">
                      Admin Assigned
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button variant="accent" onClick={handleSaveProfile} loading={loading}>
                  <Save size={16} /> Save Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Choose how you want to receive updates and alerts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Email Alerts</p>
                    <p className="text-sm text-muted-foreground">Receive important updates via email</p>
                  </div>
                  <Switch
                    checked={notifications.emailAlerts}
                    onCheckedChange={(checked) => setNotifications({ ...notifications, emailAlerts: checked })}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Push Notifications</p>
                    <p className="text-sm text-muted-foreground">Get instant notifications in your browser</p>
                  </div>
                  <Switch
                    checked={notifications.pushNotifications}
                    onCheckedChange={(checked) => setNotifications({ ...notifications, pushNotifications: checked })}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Daily Digest</p>
                    <p className="text-sm text-muted-foreground">Receive a daily summary of activities</p>
                  </div>
                  <Switch
                    checked={notifications.dailyDigest}
                    onCheckedChange={(checked) => setNotifications({ ...notifications, dailyDigest: checked })}
                  />
                </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Update your password to keep your account secure. (Functionality not yet implemented)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-md">
              {/* ... password fields ... */}
            </CardContent>
          </Card>
          <Card variant="destructive">
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" onClick={() => setShowLogoutModal(true)}>
                <LogOut size={16} /> Sign Out
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AppModal
        open={showLogoutModal}
        onOpenChange={setShowLogoutModal}
        type="logout"
        title="Are you sure you want to sign out?"
        description="You will be returned to the login page."
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        onConfirm={async () => {
          await logout();
          navigate("/login", { replace: true });
        }}
      />
    </div>
  );
}
