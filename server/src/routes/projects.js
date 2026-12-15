const express = require('express');
const Joi = require('joi');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const User = require('../models/User');
const validate = require('../middleware/validate');
const { verifyToken, verifyCsrf } = require('../middleware/auth');
const { getAuthorizedProject } = require('../utils/projectAccess');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

const createProjectSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  description: Joi.string().max(1000).allow('').default(''),
  key: Joi.string().alphanum().min(2).max(6).uppercase().required(),
  columns: Joi.array().items(Joi.string().trim().min(1)).default(['todo', 'in progress', 'completed']),
});

const updateProjectSchema = Joi.object({
  name: Joi.string().min(2).max(100),
  description: Joi.string().max(1000).allow(''),
  columns: Joi.array().items(Joi.string().trim().min(1)),
});

const addMemberSchema = Joi.object({
  email: Joi.string().email().required(),
  role: Joi.string().valid('admin', 'member').default('member'),
});

router.use(verifyToken);

// GET /api/v1/projects
router.get('/', async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin' && req.query.all === 'true'
        ? {}
        : {
            $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
          };

    if (req.query.owner) {
      filter.owner = req.query.owner;
    }

    const projects = await Project.find(filter)
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .sort({ updatedAt: -1 });

    // Attach task counts per project for quick cards
    const projectIds = projects.map((p) => p._id);
    const taskCounts = await Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: { project: '$project', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const enriched = projects.map((proj) => {
      const pObj = proj.toObject();
      const rows = taskCounts.filter((tc) => tc._id.project.toString() === proj._id.toString());
      const total = rows.reduce((sum, r) => sum + r.count, 0);
      const completed = rows.find((r) => r._id.status === 'completed')?.count || 0;
      pObj.stats = {
        totalTasks: total,
        completedTasks: completed,
        progress: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
      return pObj;
    });

    return res.status(200).json({ status: 'success', projects: enriched });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/projects
router.post('/', verifyCsrf, validate(createProjectSchema), async (req, res, next) => {
  try {
    const { name, description, key, columns } = req.body;
    const project = await Project.create({
      name,
      description,
      key,
      columns,
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'owner' }],
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    return res.status(201).json({ status: 'success', project: populated });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/projects/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { project } = await getAuthorizedProject(req.params.id, req.user);
    return res.status(200).json({ status: 'success', project });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/projects/:id
router.patch('/:id', verifyCsrf, validate(updateProjectSchema), async (req, res, next) => {
  try {
    const { project } = await getAuthorizedProject(req.params.id, req.user, true);
    Object.assign(project, req.body);
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    return res.status(200).json({ status: 'success', project: updated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/projects/:id/members
router.post('/:id/members', verifyCsrf, validate(addMemberSchema), async (req, res, next) => {
  try {
    const { project } = await getAuthorizedProject(req.params.id, req.user, true);
    const targetUser = await User.findOne({ email: req.body.email.toLowerCase() });
    if (!targetUser) {
      return next(new AppError('No user found with that email address.', 404));
    }

    const alreadyMember = project.members.some(
      (m) => m.user && m.user._id.toString() === targetUser._id.toString()
    );
    if (alreadyMember) {
      return next(new AppError('User is already a member of this project.', 409));
    }

    project.members.push({ user: targetUser._id, role: req.body.role });
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    return res.status(200).json({ status: 'success', project: updated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/projects/:id/members/:userId
router.delete('/:id/members/:userId', verifyCsrf, async (req, res, next) => {
  try {
    const { project } = await getAuthorizedProject(req.params.id, req.user, true);
    if (project.owner._id.toString() === req.params.userId) {
      return next(new AppError('Cannot remove the project owner.', 400));
    }

    project.members = project.members.filter(
      (m) => m.user && m.user._id.toString() !== req.params.userId
    );
    await project.save();

    const updated = await Project.findById(project._id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email');

    return res.status(200).json({ status: 'success', project: updated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/projects/:id
router.delete('/:id', verifyCsrf, async (req, res, next) => {
  try {
    const { project } = await getAuthorizedProject(req.params.id, req.user, true);
    const taskIds = await Task.find({ project: project._id }).distinct('_id');
    await Comment.deleteMany({ task: { $in: taskIds } });
    await Task.deleteMany({ project: project._id });
    await Project.findByIdAndDelete(project._id);

    return res.status(200).json({ status: 'success', message: 'Project deleted successfully' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;