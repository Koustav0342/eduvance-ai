import React, { useEffect, useState } from 'react';
import { Compass, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const InsightsNetworkPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setData(await apiFetch('/api/wellbeing/insights-network'));
    } catch (err: any) {
      setError(err?.message || 'Failed to load Research Insights Network.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleOptIn = async (next: boolean) => {
    await apiFetch('/api/auth/consent', {
      method: 'PUT',
      body: JSON.stringify({ research_network_opt_in: next }),
    });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading Engineering Student Insights Network..." />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engineering Student Insights Network"
        subtitle="Opt-in, consent-governed cohort analytics protected by minimum group-size thresholds."
        badge={`Cohort: ${data.cohort_size} (Min k=${data.minimum_cohort_threshold})`}
        actions={
          <Button variant={data.user_opted_in ? 'secondary' : 'primary'} onClick={() => void toggleOptIn(!data.user_opted_in)}>
            {data.user_opted_in ? 'Opt Out of Cohort Network' : 'Opt In with Informed Consent'}
          </Button>
        }
      />
      {error && <ErrorBanner message={error} />}

      <Card className="border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-100 flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
        <span>{data.privacy_notice}</span>
      </Card>

      {!data.threshold_met ? (
        <Card className="text-center py-10 space-y-2">
          <Compass className="h-8 w-8 mx-auto text-violet-400" />
          <h3 className="text-base font-semibold text-white">Cohort Aggregates Suppressed for Privacy</h3>
          <p className="text-sm text-slate-400 max-w-lg mx-auto">
            Currently {data.cohort_size} consented student(s) are in the network. At least {data.minimum_cohort_threshold} are required before aggregate metrics are displayed.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <p className="text-xs text-slate-400">Avg Reported Study Hours/Day</p>
            <p className="mt-1 text-2xl font-bold text-white">{data.aggregates.avg_reported_daily_study_hours}h</p>
          </Card>
          <Card>
            <p className="text-xs text-slate-400">Avg Pending Assignments</p>
            <p className="mt-1 text-2xl font-bold text-white">{data.aggregates.avg_pending_assignments_per_student}</p>
          </Card>
          <Card>
            <p className="text-xs text-slate-400">Avg Reported Pressure (N={data.aggregates.pressure_sample_size})</p>
            <p className="mt-1 text-2xl font-bold text-white">{data.aggregates.avg_reported_pressure ?? 'N/A'}</p>
            <Badge tone="slate">1–5 scale</Badge>
          </Card>
        </div>
      )}
    </div>
  );
};
