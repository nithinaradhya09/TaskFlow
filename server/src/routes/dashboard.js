const express = require('express');
const Project = require('../models/Project');
const Task = require('../models/Task');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.use(verifyToken);

// GET /api/v1/dashboard/summary
router.get('/summary', async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    }).select('name key');

    const projectIds = projects.map((p) => p._id);
    const tasks = await Task.find({ project: { $in: projectIds } })
      .populate('project', 'name key')
      .populate('assignee', 'name email');

    const now = new Date();

    const byStatus = { todo: 0, 'in progress': 0, completed: 0 };
    const byPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
    let overdueTasks = 0;

    for (const t of tasks) {
      if (byStatus[t.status] !== undefined) byStatus[t.status] += 1;
      if (byPriority[t.priority] !== undefined) byPriority[t.priority] += 1;
      if (t.dueDate && new Date(t.dueDate) < now && t.status !== 'completed') {
        overdueTasks += 1;
      }
    }

    const perProject = projects.map((p) => {
      const pTasks = tasks.filter((t) => t.project._id.toString() === p._id.toString());
      const completed = pTasks.filter((t) => t.status === 'completed').length;
      return {
        projectId: p._id,
        name: p.name,
        key: p.key,
        total: pTasks.length,
        todo: pTasks.filter((t) => t.status === 'todo').length,
        inProgress: pTasks.filter((t) => t.status === 'in progress').length,
        completed,
        progress: pTasks.length > 0 ? Math.round((completed / pTasks.length) * 100) : 0,
      };
    });

    const upcomingDeadlines = tasks
      .filter((t) => t.dueDate && t.status !== 'completed')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 6);

    return res.status(200).json({
      status: 'success',
      summary: {
        totalProjects: projects.length,
        totalTasks: tasks.length,
        completedTasks: byStatus.completed,
        pendingTasks: byStatus.todo,
        inProgressTasks: byStatus['in progress'],
        overdueTasks,
        byStatus,
        byPriority,
        perProject,
        upcomingDeadlines,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;