import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  Loader2,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import api from '../api/client';

const PRIORITY_COLORS = {
  urgent: 'bg-rose-500',
  high: 'bg-amber-500',
  medium: 'bg-indigo-500',
  low: 'bg-slate-400',
};

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((res) => setSummary(res.data.summary))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading dashboard...
      </div>
    );
  }

  if (error) {
    return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">{error}</div>;
  }

  const stats = [
    { label: 'Total Projects', value: summary.totalProjects, icon: FolderKanban, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Total Tasks', value: summary.totalTasks, icon: ListTodo, color: 'text-slate-700 bg-slate-100' },
    { label: 'Completed', value: summary.completedTasks, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'In Progress', value: summary.inProgressTasks, icon: Clock, color: 'text-sky-600 bg-sky-50' },
    { label: 'Pending (Todo)', value: summary.pendingTasks, icon: ListTodo, color: 'text-amber-600 bg-amber-50' },
    { label: 'Overdue', value: summary.overdueTasks, icon: AlertTriangle, color: 'text-rose-600 bg-rose-50' },
  ];

  const totalTasks = summary.totalTasks || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track progress, priorities, and upcoming deadlines across your workspace.</p>
        </div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors self-start"
        >
          View Projects <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${item.color} mb-3`}>
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{item.value}</p>
              <p className="text-xs font-medium text-slate-500 mt-0.5">{item.label}</p>
            </div>
          );
        })}
      </div>

      {/* Middle Charts: Status & Priority Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Task Distribution by Status</h2>
          <div className="space-y-4">
            {[
              { label: 'Completed', count: summary.byStatus.completed, bar: 'bg-emerald-500' },
              { label: 'In Progress', count: summary.byStatus['in progress'], bar: 'bg-sky-500' },
              { label: 'Todo', count: summary.byStatus.todo, bar: 'bg-amber-500' },
            ].map((row) => {
              const pct = summary.totalTasks ? Math.round((row.count / totalTasks) * 100) : 0;
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="text-slate-500">{row.count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.bar} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Task Distribution by Priority</h2>
          <div className="space-y-4">
            {['urgent', 'high', 'medium', 'low'].map((prio) => {
              const count = summary.byPriority[prio] || 0;
              const pct = summary.totalTasks ? Math.round((count / totalTasks) * 100) : 0;
              return (
                <div key={prio}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700 capitalize">{prio}</span>
                    <span className="text-slate-500">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${PRIORITY_COLORS[prio]} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Project Progress & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Project Progress</h2>
          {summary.perProject.length === 0 ? (
            <p className="text-sm text-slate-500">No projects yet. Create your first project to track progress.</p>
          ) : (
            <div className="space-y-4">
              {summary.perProject.map((p) => (
                <Link
                  key={p.projectId}
                  to={`/projects/${p.projectId}`}
                  className="block p-3 rounded-lg border border-slate-100 hover:border-indigo-200 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-semibold text-slate-900">
                      <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 mr-2">{p.key}</span>
                      {p.name}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      {p.completed}/{p.total} tasks ({p.progress}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${p.progress}%` }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Upcoming Deadlines</h2>
          {summary.upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-slate-500">No incomplete tasks with upcoming due dates.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.upcomingDeadlines.map((t) => {
                const isOverdue = new Date(t.dueDate) < new Date();
                return (
                  <Link
                    key={t._id}
                    to={`/projects/${t.project._id}`}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        <span className="text-xs font-mono text-slate-500 mr-1.5">{t.taskKey}</span>
                        {t.title}
                      </p>
                      <p className="text-xs text-slate-500">{t.project.name}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full shrink-0 ${
                        isOverdue ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Calendar className="w-3 h-3" />
                      {new Date(t.dueDate).toLocaleDateString()}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}