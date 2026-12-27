import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Lock, CheckCircle2, Calendar, Flag, User, ArrowLeft, Loader2, Send } from 'lucide-react';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../../store/useAuthStore';
import { taskService } from '../../../services/task.service';
import { loadStatuses, statusMeta, priorityMeta, formatDate, apiError } from '../taskConstants';

/**
 * Public-shareable single task link (`/tasks/share/:id`).
 * Anyone with the link can see the sign-in gate; once authenticated they can
 * view this task and change its status, progress, or leave a comment.
 */
const SharedTaskPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [comment, setComment] = useState('');

  const statuses = loadStatuses(user?.company?.id);

  const load = useCallback(async () => {
    if (!isAuthenticated || !id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await taskService.get(id);
      setTask(data);
      setError('');
    } catch (err) {
      setError(apiError(err, 'Could not load this shared task.'));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (status) => {
    if (!task || saving) return;
    setSaving(true);
    try {
      const updated = await taskService.update(task.id, { status });
      setTask(updated);
      toast.success('Status updated');
    } catch (err) {
      toast.error(apiError(err, 'Could not update status.'));
    } finally {
      setSaving(false);
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!comment.trim() || saving) return;
    setSaving(true);
    try {
      await taskService.addComment(task.id, comment.trim());
      setComment('');
      await load();
      toast.success('Comment posted');
    } catch (err) {
      toast.error(apiError(err, 'Could not post comment.'));
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-xl space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Lock size={22} />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground">Sign in to view & update task</h1>
            <p className="text-xs text-muted-foreground">
              This shared task requires a DashFlow account login before you can view details or change its status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem('dashflow.postLoginRedirect', `/tasks/share/${id}`);
              navigate('/login');
            }}
            className="w-full h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Sign in to continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-4">
        <Link to="/task-management" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> Back to Task Board
        </Link>

        {loading ? (
          <div className="rounded-xl border border-border bg-card p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Loading shared task…
          </div>
        ) : error || !task ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-error">
            {error || 'Task not found.'}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-6 space-y-5 shadow-sm">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {task.projectName && (
                  <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium text-muted-foreground">{task.projectName}</span>
                )}
                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${priorityMeta(task.priority).badge}`}>
                  <Flag size={11} className="inline mr-1" />
                  {priorityMeta(task.priority).label}
                </span>
              </div>
              <h1 className="text-xl font-bold text-foreground">{task.title}</h1>
              {task.description && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{task.description}</p>}
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground border-y border-border py-3">
              <span className="inline-flex items-center gap-1.5">
                <User size={13} /> {task.assigneeName || 'Unassigned'}
              </span>
              {task.deadline && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} /> Due {formatDate(task.deadline)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} /> Progress: {task.progress ?? 0}%
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Change Status</p>
              <div className="flex flex-wrap gap-2">
                {statuses.map((st) => {
                  const active = task.status === st.key;
                  const meta = statusMeta(st.key, statuses);
                  return (
                    <button
                      key={st.key}
                      type="button"
                      disabled={saving}
                      onClick={() => changeStatus(st.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        active
                          ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={addComment} className="pt-2 border-t border-border flex gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add a status update or comment…"
                className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-xs outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={saving || !comment.trim()}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50"
              >
                <Send size={13} /> Post
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default SharedTaskPage;
