import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabaseUtils } from "@/lib/supabase-utils";
import {
  ArrowLeft,
  Calendar,
  User,
  Cloud,
  Users,
  Clock,
  MapPin,
  CheckCircle,
  AlertTriangle,
  Download,
  Edit,
  Trash2,
  Image,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function DailyLogDetailPage() {
  const navigate = useNavigate();
  const { logId } = useParams();
  const [logDetail, setLogDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    const fetchDailyLog = async () => {
      try {
        setIsLoading(true);
        const logData = await supabaseUtils.fetchDailyLogById(logId);
        
        // Transform the data to match the existing UI structure
        const transformedLog = {
          id: logData.id,
          jobName: logData.job?.title || 'Unknown Job',
          jobId: logData.job_id,
          date: logData.date,
          author: logData.user?.name || 'Unknown User',
          role: logData.user?.role || 'Worker',
          status: logData.status,
          approvedBy: logData.approved_by || 'Pending Approval',
          approvedAt: logData.approved_at || 'Not Approved Yet',
          weather: {
            condition: logData.weather_condition || 'N/A',
            temperature: logData.temperature || 'N/A',
            humidity: logData.humidity || 'N/A',
            wind: 'N/A', // Not available in the DB schema
          },
          workersOnSite: logData.workers_on_site,
          workHours: {
            start: logData.start_time || 'N/A',
            end: logData.end_time || 'N/A',
          },
          summary: logData.summary,
          workCompleted: [], // Not available in the DB schema
          materialsUsed: logData.materials_used || [],
          equipment: logData.equipment || [],
          issues: logData.issues || [],
          safetyIncidents: logData.safety_incidents || [],
          photos: logData.photos || [],
          notes: logData.summary, // Using summary as notes
          createdAt: logData.created_at,
          updatedAt: logData.updated_at,
        };
        
        setLogDetail(transformedLog);
      } catch (err) {
        console.error('Error fetching daily log:', err);
        setError('Failed to load daily log');
      } finally {
        setIsLoading(false);
      }
    };
    
    if (logId) {
      fetchDailyLog();
    }
  }, [logId]);
  
  const finalLogDetail = logDetail;

  return (
    <div className="space-y-6 animate-fade-in">
      {isLoading && (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="h-12 w-12 rounded-full bg-accent/10 flex items-center justify-center mb-4">
            <div className="h-6 w-6 rounded-full bg-accent animate-spin"></div>
          </div>
          <p className="text-muted-foreground">Loading daily log...</p>
        </div>
      )}
      
      {error && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4">
          <p className="text-destructive font-medium">Error loading daily log: {error}</p>
          <Button 
            variant="destructive" 
            size="sm" 
            className="mt-2"
            onClick={() => window.location.reload()}
          >
            Retry
          </Button>
        </div>
      )}
      
      {!isLoading && !error && finalLogDetail && (
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft size={20} />
            </Button>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-bold text-foreground">
                  Daily Log - {finalLogDetail.date}
                </h1>
                <Badge variant="approved">Approved</Badge>
              </div>
              <p className="text-muted-foreground">{finalLogDetail.jobName}</p>
            </div>
          </div>
          <div className="flex gap-2 ml-14 sm:ml-0">
            <Button variant="outline">
              <Download size={16} />
              Export PDF
            </Button>
            <Button variant="outline">
              <Edit size={16} />
              Edit
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Summary */}
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="text-lg">Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed">{finalLogDetail.summary}</p>
              </CardContent>
            </Card>

            {/* Work Completed */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle size={18} className="text-success" />
                  Work Completed
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {finalLogDetail.workCompleted.map((item, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 text-foreground"
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-accent mt-2 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Materials Used */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Materials Used</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {finalLogDetail.materialsUsed.map((material, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <span className="text-foreground">{material.name}</span>
                      <Badge variant="secondary">{material.quantity}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Equipment */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Equipment Used</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {finalLogDetail.equipment.map((item, index) => (
                    <Badge key={index} variant="outline" className="py-1.5 px-3">
                      {item}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Issues */}
            {finalLogDetail.issues.length > 0 && (
              <Card variant="warning">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle size={18} className="text-warning" />
                    Issues Reported
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {finalLogDetail.issues.map((issue, index) => (
                    <div
                      key={index}
                      className="flex items-start justify-between gap-4 p-3 rounded-lg bg-warning/5 border border-warning/20"
                    >
                      <div>
                        <Badge variant="warning" className="mb-2">
                          {issue.type}
                        </Badge>
                        <p className="text-foreground">{issue.description}</p>
                      </div>
                      {issue.resolved && (
                        <Badge variant="success">Resolved</Badge>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Photos */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Image size={18} className="text-accent" />
                  Photos ({finalLogDetail.photos.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {finalLogDetail.photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="aspect-square rounded-lg bg-muted flex items-center justify-center border-2 border-dashed border-border hover:border-accent transition-colors cursor-pointer"
                    >
                      <div className="text-center">
                        <Image
                          size={24}
                          className="text-muted-foreground mx-auto mb-2"
                        />
                        <p className="text-xs text-muted-foreground truncate px-2">
                          {photo.name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Notes */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText size={18} />
                  Additional Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-foreground leading-relaxed">{finalLogDetail.notes}</p>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Log Info */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Log Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <User size={18} className="text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{finalLogDetail.author}</p>
                    <p className="text-sm text-muted-foreground">{finalLogDetail.role}</p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Calendar size={16} className="text-muted-foreground" />
                    <span className="text-sm">{finalLogDetail.date}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock size={16} className="text-muted-foreground" />
                    <span className="text-sm">
                      {finalLogDetail.workHours.start} - {finalLogDetail.workHours.end}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Users size={16} className="text-muted-foreground" />
                    <span className="text-sm">
                      {finalLogDetail.workersOnSite} workers on site
                    </span>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <p className="text-sm font-medium">Approval</p>
                  <div className="p-3 rounded-lg bg-success/10 border border-success/20">
                    <div className="flex items-center gap-2 text-success mb-1">
                      <CheckCircle size={14} />
                      <span className="text-sm font-medium">Approved</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      by {finalLogDetail.approvedBy}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {finalLogDetail.approvedAt}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Weather */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Cloud size={18} className="text-info" />
                  Weather Conditions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Condition</span>
                    <span className="font-medium">{finalLogDetail.weather.condition}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Temperature</span>
                    <span className="font-medium">{finalLogDetail.weather.temperature}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Humidity</span>
                    <span className="font-medium">{finalLogDetail.weather.humidity}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Wind</span>
                    <span className="font-medium">{finalLogDetail.weather.wind}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Timestamps */}
            <Card>
              <CardContent className="p-4">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Created</span>
                    <span>{finalLogDetail.createdAt}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Last Updated</span>
                    <span>{finalLogDetail.updatedAt}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
