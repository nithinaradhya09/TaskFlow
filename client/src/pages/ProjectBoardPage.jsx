import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Calendar,
  User as UserIcon,
  MessageSquare,
  Trash2,
  X,
  ArrowLeft,
  Users,
  Send,
  Loader2,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const COLUMNS = [
  { id: 'todo', title: 'To Do', accent: 'border-t-amber-500' },
  { id: 'in progress', title: 'In Progress', accent: 'border-t-sky-500' },
  { id: 'completed', title: 'Completed', accent: 'border-t-emerald-500' },
];

const PRIORITY_BADGE = {
  urgent: 'bg-rose-100 text-rose-700',
  high: 'bg-amber-100 text-amber-800',
  medium: 'bg-indigo-100 text-indigo-700',
  low: 'bg-slate-100 text-slate-700',
};

export default function ProjectBoardPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState(null);

  // New task modal
  const [showNewTask, setShowNewTask] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
    dueDate: '',
    assignee: '',
  });

  // Active task detail + comments modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  // Members modal
  const [showMembers, setShowMembers] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');

  const loadBoard = useCallback(async () => {
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (priorityFilter) params.priority = priorityFilter;
      if (assigneeFilter) params.assignee = assigneeFilter;
      if (overdueOnly) params.overdue = 'true';

      const [projRes, tasksRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get(`/projects/${id}/tasks`, { params }),
      ]);
      setProject(projRes.data.project);
      setTasks(tasksRes.data.tasks);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, search, priorityFilter, assigneeFilter, overdueOnly]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...newTask,
        dueDate: newTask.dueDate || null,
        assignee: newTask.assignee || null,
      };
      const res = await api.post(`/projects/${id}/tasks`, payload);
      setTasks((prev) => [res.data.task, ...prev]);
      setNewTask({ title: '', description: '', priority: 'medium', status: 'todo', dueDate: '', assignee: '' });
      setShowNewTask(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDropOnColumn = async (targetStatus) => {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;

    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, status: targetStatus, column: targetStatus } : t))
    );

    try {
      const res = await api.patch(`/tasks/${task._id}`, { status: targetStatus });
      setTasks((prev) => prev.map((t) => (t._id === task._id ? res.data.task : t)));
    } catch (err) {
      alert(err.message);
      loadBoard();
    }
  };

  const openTaskModal = async (task) => {
    setSelectedTask({
      ...task,
      dueDateInput: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
      assigneeId: task.assignee?._id || '',
    });
    setLoadingComments(true);
    try {
      const res = await api.get(`/tasks/${task._id}/comments`);
      setComments(res.data.comments);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch(`/tasks/${selectedTask._id}`, {
        title: selectedTask.title,
        description: selectedTask.description,
        status: selectedTask.status,
        priority: selectedTask.priority,
        dueDate: selectedTask.dueDateInput || null,
        assignee: selectedTask.assigneeId || null,
      });
      setTasks((prev) => prev.map((t) => (t._id === res.data.task._id ? res.data.task : t)));
      setSelectedTask(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await api.delete(`/tasks/${selectedTask._id}`);
      setTasks((prev) => prev.filter((t) => t._id !== selectedTask._id));
      setSelectedTask(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const res = await api.post(`/tasks/${selectedTask._id}/comments`, { content: commentText.trim() });
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText('');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setMemberError('');
    try {
      const res = await api.post(`/projects/${id}/members`, { email: memberEmail });
      setProject(res.data.project);
      setMemberEmail('');
    } catch (err) {
      setMemberError(err.message);
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    try {
      const res = await api.delete(`/projects/${id}/members/${memberUserId}`);
      setProject(res.data.project);
    } catch (err) {
      setMemberError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading project board...
      </div>
    );
  }

  if (error || !project) {
    return <div className="p-4 rounded-xl bg-rose-50 text-rose-700">{error || 'Project not found'}</div>;
  }

  const membersList = project.members?.map((m) => m.user).filter(Boolean) || [];
  const isOwner = project.owner?._id === user?._id || user?.role === 'admin';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <Link to="/projects" className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">{project.key}</span>
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
          </div>
          {project.description && <p className="text-sm text-slate-500 mt-1">{project.description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowMembers(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
          >
            <Users className="w-4 h-4" /> Team ({membersList.length})
          </button>
          <button
            onClick={() => setShowNewTask(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title, key, or description..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter by priority"
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          aria-label="Filter by assignee"
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="">All Assignees</option>
          {membersList.map((m) => (
            <option key={m._id} value={m._id}>{m.name}</option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none px-2">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Overdue only
        </label>
      </div>

      {/* 3-Column Kanban Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          return (
            <div
              key={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOnColumn(col.id)}
              className={`bg-slate-100/80 rounded-xl border border-slate-200 border-t-4 ${col.accent} p-4 min-h-[420px] flex flex-col`}
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">{col.title}</h2>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
                  {colTasks.length}
                </span>
              </div>

              <div className="space-y-3 flex-1">
                {colTasks.length === 0 ? (
                  <div className="h-28 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                    Drop tasks here
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const isOverdue =
                      task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'completed';
                    return (
                      <div
                        key={task._id}
                        draggable
                        onDragStart={() => setDraggedTaskId(task._id)}
                        onClick={() => openTaskModal(task)}
                        className="bg-white rounded-xl border border-slate-200 hover:border-indigo-300 p-4 shadow-xs cursor-pointer transition-all"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-mono text-slate-500">{task.taskKey}</span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full capitalize ${PRIORITY_BADGE[task.priority]}`}>
                            {task.priority}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-slate-900 leading-snug">{task.title}</h3>

                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                            <UserIcon className="w-3.5 h-3.5 shrink-0" />
                            {task.assignee ? task.assignee.name : 'Unassigned'}
                          </span>
                          {task.dueDate && (
                            <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-rose-600 font-semibold' : ''}`}>
                              <Calendar className="w-3.5 h-3.5" />
                              {new Date(task.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Task Modal */}
      {showNewTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Create Task</h2>
              <button onClick={() => setShowNewTask(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="Implement API endpoint"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Acceptance criteria and notes..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={newTask.status}
                    onChange={(e) => setNewTask({ ...newTask, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="todo">To Do</option>
                    <option value="in progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Assignee</label>
                  <select
                    value={newTask.assignee}
                    onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">Unassigned</option>
                    {membersList.map((m) => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTask(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Task Details & Comments Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                {selectedTask.taskKey}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDeleteTask}
                  title="Delete task"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button onClick={() => setSelectedTask(null)} className="p-1 text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleUpdateTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={selectedTask.title}
                  onChange={(e) => setSelectedTask({ ...selectedTask, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={selectedTask.description || ''}
                  onChange={(e) => setSelectedTask({ ...selectedTask, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Status</label>
                  <select
                    value={selectedTask.status}
                    onChange={(e) => setSelectedTask({ ...selectedTask, status: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="todo">To Do</option>
                    <option value="in progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Priority</label>
                  <select
                    value={selectedTask.priority}
                    onChange={(e) => setSelectedTask({ ...selectedTask, priority: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Assignee</label>
                  <select
                    value={selectedTask.assigneeId}
                    onChange={(e) => setSelectedTask({ ...selectedTask, assigneeId: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Unassigned</option>
                    {membersList.map((m) => (
                      <option key={m._id} value={m._id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={selectedTask.dueDateInput}
                    onChange={(e) => setSelectedTask({ ...selectedTask, dueDateInput: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  Save Changes
                </button>
              </div>
            </form>

            {/* Comments Section */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-3">
                <MessageSquare className="w-4 h-4 text-indigo-600" /> Comments ({comments.length})
              </h3>

              <div className="space-y-2.5 max-h-48 overflow-y-auto mb-3">
                {loadingComments ? (
                  <p className="text-xs text-slate-400">Loading comments...</p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-slate-400">No comments yet. Start the discussion below.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c._id} className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-sm">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-slate-800">{c.author?.name || 'User'}</span>
                        <div className="flex items-center gap-2">
                          <span>{new Date(c.createdAt).toLocaleString()}</span>
                          {(c.author?._id === user?._id || user?.role === 'admin') && (
                            <button
                              onClick={() => handleDeleteComment(c._id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-slate-700">{c.content}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium"
                >
                  <Send className="w-3.5 h-3.5" /> Post
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Project Team Modal */}
      {showMembers && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Project Team</h2>
              <button onClick={() => setShowMembers(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {memberError && <div className="mb-3 p-2.5 rounded-lg bg-rose-50 text-rose-700 text-sm">{memberError}</div>}

            {isOwner && (
              <form onSubmit={handleAddMember} className="flex gap-2 mb-4">
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Add member by email..."
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  Invite
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {project.members?.map((m) => (
                <div key={m.user?._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{m.user?.name}</p>
                    <p className="text-xs text-slate-500">{m.user?.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 capitalize">{m.role}</span>
                    {isOwner && m.role !== 'owner' && (
                      <button
                        onClick={() => handleRemoveMember(m.user._id)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}