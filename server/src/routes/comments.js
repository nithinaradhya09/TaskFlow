const express = require('express');
const Joi = require('joi');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const validate = require('../middleware/validate');
const { verifyToken, verifyCsrf } = require('../middleware/auth');
const { getAuthorizedProject } = require('../utils/projectAccess');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

const commentSchema = Joi.object({
  content: Joi.string().trim().min(1).max(1500).required(),
});

router.use(verifyToken);

// GET /api/v1/tasks/:id/comments
router.get('/tasks/:id/comments', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);

    const comments = await Comment.find({ task: task._id })
      .populate('author', 'name email')
      .sort({ createdAt: 1 });

    return res.status(200).json({ status: 'success', comments });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/tasks/:id/comments
router.post('/tasks/:id/comments', verifyCsrf, validate(commentSchema), async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found.', 404));
    }

    await getAuthorizedProject(task.project, req.user);

    const comment = await Comment.create({
      task: task._id,
      author: req.user._id,
      content: req.body.content,
    });

    const populated = await Comment.findById(comment._id).populate('author', 'name email');
    return res.status(201).json({ status: 'success', comment: populated });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/comments/:id
router.patch('/comments/:id', verifyCsrf, validate(commentSchema), async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return next(new AppError('Comment not found.', 404));
    }

    if (comment.author.toString() !== req.user._id.toString()) {
      return next(new AppError('Forbidden: only the comment author can edit it.', 403));
    }

    comment.content = req.body.content;
    await comment.save();

    const populated = await Comment.findById(comment._id).populate('author', 'name email');
    return res.status(200).json({ status: 'success', comment: populated });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/v1/comments/:id
router.delete('/comments/:id', verifyCsrf, async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return next(new AppError('Comment not found.', 404));
    }

    const isAuthor = comment.author.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isAuthor && !isAdmin) {
      return next(new AppError('Forbidden: only the author or an admin can delete this comment.', 403));
    }

    await Comment.findByIdAndDelete(comment._id);
    return res.status(200).json({ status: 'success', message: 'Comment deleted successfully' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;