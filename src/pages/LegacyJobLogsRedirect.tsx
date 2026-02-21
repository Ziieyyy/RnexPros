import { Navigate, useParams } from "react-router-dom";

export default function LegacyJobLogsRedirect() {
  const { jobId } = useParams<{ jobId: string }>();

  if (!jobId) {
    return <Navigate to="/daily-logs" replace />;
  }

  return <Navigate to={`/daily-logs?job=${encodeURIComponent(jobId)}`} replace />;
}
