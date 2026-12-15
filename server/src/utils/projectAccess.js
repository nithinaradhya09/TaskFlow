const Project = require('../models/Project');
const { AppError } = require('../middleware/errorHandler');

const getAuthorizedProject = async (projectId, user, requireOwner = false) => {
  const project = await Project.findById(projectId)
    .populate('owner', 'name email role')
    .populate('members.user', 'name email role');

  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const userId = user._id.toString();
  const isOwner = project.owner._id.toString() === userId;
  const isMember = project.members.some((m) => m.user && m.user._id.toString() === userId);
  const isGlobalAdmin = user.role === 'admin';

  if (requireOwner && !isOwner && !isGlobalAdmin) {
    throw new AppError('Forbidden: only the project owner can perform this action.', 403);
  }

  if (!isOwner && !isMember && !isGlobalAdmin) {
    throw new AppError('Forbidden: you do not have access to this project.', 403);
  }

  return { project, isOwner, isMember };
};

module.exports = { getAuthorizedProject };