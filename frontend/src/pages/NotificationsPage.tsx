import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, LoadingBlock, PageHeader } from '../components/ui';

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setItems(await apiFetch('/api/notifications'));
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingBlock label="Loading notifications..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications Centre"
        subtitle="Attendance threshold alerts, agent approval prompts, assignment reminders, and processing notifications."
        actions={
          items.length > 0 && (
            <Button
              variant="secondary"
              onClick={async () => {
                await apiFetch('/api/notifications/read-all', { method: 'POST' });
                await load();
              }}
            >
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
          )
        }
      />

      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-7 w-7" />} title="All Caught Up" description="No academic notifications right now." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className={`flex items-start justify-between gap-4 ${n.is_read ? 'opacity-70' : 'border-violet-500/30'}`}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Badge tone={n.severity === 'warning' ? 'amber' : n.severity === 'critical' ? 'rose' : 'cyan'}>{n.category}</Badge>
                  {!n.is_read && <Badge tone="violet">Unread</Badge>}
                </div>
                <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                <p className="text-xs text-slate-300 mt-1">{n.message}</p>
              </div>
              {!n.is_read && (
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                    await load();
                  }}
                  className="text-xs"
                >
                  Mark read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
