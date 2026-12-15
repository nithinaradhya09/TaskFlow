const express = require('express');
const Joi = require('joi');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const validate = require('../middleware/validate');
const { verifyToken, verifyCsrf } = require('../middleware/auth');
const { getAuthorizedProject } = require('../utils/projectAccess');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

const createTaskSchema = Joi.object({
  title: Joi.string().min(2).max(200).required(),
  description: Joi.string().max(2000).allow('').default(''),
  status: Joi.string().valid('todo', 'in progress', 'completed').default('todo'),
  column: Joi.string().trim().max(50),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent').default('medium'),
  dueDate: Joi.date().iso().allow(null, ''),
  assignee: Joi.string().pattern(objectIdPattern).allow(null, ''),
});

const updateTaskSchema = Joi.object({
  title: Joi.string().min(2).max(200),
  description: Joi.string().max(2000).allow(''),
  status: Joi.string().valid('todo', 'in progress', 'completed'),
  column: Joi.string().trim().max(50),
  priority: Joi.string().valid('low', 'medium', 'high', 'urgent'),
  dueDate: Joi.date().iso().allow(null, ''),
  assignee: Joi.string().pattern(objectIdPattern).allow(null, ''),
});

const assignSchema = Joi.object({
  assignee: Joi.string().pattern(objectIdPattern).required(),
});

router.use(verifyToken);

// POST /api/v1/projects/:projectId/tasks
router.post('/projects/:projectId/tasks', verifyCsrf, validate(createTaskSchema), async (req, res, next) => {
  try {
    await getAuthorizedProject(req.params.projectId, req.user);

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.projectId,
      { $inc: { taskCounter: 1 } },
      { new: true }
    );

    const taskNumber = updatedProject.taskCounter;
    const taskKey = `${updatedProject.key}-${taskNumber}`;

    const status = req.body.status || 'todo';
    const column = req.body.column || status;

    const task = await Task.create({
      project: updatedProject._id,
      taskNumber,
      taskKey,
      title: req.body.title,
      description: req.body.description,
      status,
      column,
      priority: req.body.priority,
      dueDate: req.body.dueDate || null,
      assignee: req.body.assignee || null,
      reporter: req.user._id,
    });

    const populated = await Task.findById(task._id)
      .populate('assignee', 'name email')
      .populate('reporter', 'name email');

    return res.status(201).json({ status: 'success', task: populated });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/projects/:projectId/tasks
router.get('/projects/:projectId/tasks', async (req, res, next) => {
  try {
    await getAuthorizedProject(req.params.projectId, req.user);

    const { search, status, priority, column, assignee, overdue, page = 1, limit = 100 } = req.query;
    const filter = { project: req.params.projectId };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (column) filter.column = column;
    if (assignee) filter.assignee = assignee;
    if (overdue === 'true') {
      filter.dueDate = { $lt: new Date() };
      filter.status = { $ne: 'completed' };
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { taskKey: regex }];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(200, Math.max(1, Number(limit)));

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('assignee', 'name email')
        .populate('reporter', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Task.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      total,
      page: Number(page),
      tasks,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/tasks/:id
router.get('/tasks/:id', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignee', 'name email')
      .populate('reporter', 'name email')
      .populate('project', 'name key');

    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project._id, req.user);
    return res.status(200).json({ status: 'success', task });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/tasks/:id
router.patch('/tasks/:id', verifyCsrf, validate(updateTaskSchema), async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);

    const updates = { ...req.body };
    if (updates.dueDate === '') updates.dueDate = null;
    if (updates.assignee === '') updates.assignee = null;

    // Keep status and column aligned when one changes
    if (updates.status && !updates.column) {
      updates.column = updates.status;
    } else if (updates.column && !updates.status && ['todo', 'in progress', 'completed'].includes(updates.column)) {
      updates.status = updates.column;
    }

    Object.assign(task, updates);
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignee', 'name email')
      .populate('reporter', 'name email');

    return res.status(200).json({ status: 'success', task: populated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/tasks/:id
router.delete('/tasks/:id', verifyCsrf, async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);
    await Comment.deleteMany({ task: task._id });
    await Task.findByIdAndDelete(task._id);

    return res.status(200).json({ status: 'success', message: 'Task deleted successfully' });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/tasks/:id/assign
router.post('/tasks/:id/assign', verifyCsrf, validate(assignSchema), async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);
    task.assignee = req.body.assignee;
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignee', 'name email')
      .populate('reporter', 'name email');

    return res.status(200).json({ status: 'success', task: populated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/tasks/:id/assign
router.delete('/tasks/:id/assign', verifyCsrf, async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);
    task.assignee = null;
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignee', 'name email')
      .populate('reporter', 'name email');

    return res.status(200).json({ status: 'success', task: populated });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;