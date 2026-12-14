import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { PageHeader, Loading, Empty, Button } from "../components/Shared";
import {
  Bell,
  CheckCheck,
  Info,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
export default function Notifications() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get("/notifications").then((r) => r.data.notifications),
  });
  const mark = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  if (isLoading) return <Loading />;
  return (
    <>
      <PageHeader
        eyebrow="YOUR INBOX"
        title="Notifications"
        description="Updates about tickets, approvals and service requests."
        action={
          <Button
            variant="secondary"
            onClick={() =>
              Promise.all(
                (data || [])
                  .filter((n: any) => !n.read)
                  .map((n: any) => mark.mutateAsync(n._id)),
              )
            }
          >
            <CheckCheck size={16} /> Mark all read
          </Button>
        }
      />
      <div className="panel notification-list">
        {(data || []).map((n: any) => (
          <div
            className={`notification-row ${n.read ? "read" : ""}`}
            key={n._id}
          >
            <div className={`notification-icon ${n.type}`}>
              {n.type === "success" ? (
                <CheckCircle2 />
              ) : n.type === "warning" ? (
                <AlertCircle />
              ) : (
                <Info />
              )}
            </div>
            <div className="notification-copy">
              <strong>{n.title}</strong>
              <p>{n.message}</p>
              <small>{new Date(n.createdAt).toLocaleString()}</small>
            </div>
            {!n.read && (
              <button className="mark-read" onClick={() => mark.mutate(n._id)}>
                Mark read
              </button>
            )}
          </div>
        ))}
        {!data?.length && (
          <Empty
            title="You're all caught up"
            detail="New updates will appear here."
          />
        )}
      </div>
    </>
  );
}
