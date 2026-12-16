import { feedbackFilterError } from '../utils/mentorFeedback.js';
import MentorModel from '../models/mentorModel.js';
import { boundedText, optionalScore } from '../utils/workflowValidation.js';
import ActivityModel from '../models/activityModel.js';

const VALID_CATEGORIES = new Set(['GENERAL', 'SKILL_GAP', 'ROADMAP', 'ASSESSMENT']);
const VALID_REVIEW_STATUS = new Set(['PENDING', 'REVIEWED', 'NEEDS_REVISION']);

export const MentorController = {
  getOverview(req, res) {
    try {
      const overview = MentorModel.getOverview(req.user.id);
      return res.status(200).json({ success: true, ...overview });
    } catch (error) {
      console.error('Mentor overview error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load mentor workspace.' });
    }
  },

  getStudentDetail(req, res) {
    try {
      const { studentId } = req.params;
      const detail = MentorModel.getStudentDetail(req.user.id, studentId);

      if (!detail) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view students actively assigned to you.'
        });
      }

      return res.status(200).json({ success: true, ...detail });
    } catch (error) {
      console.error('Mentor student detail error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load student details.' });
    }
  },

  listFeedback(req, res) {
    try {
      const { studentId = 'ALL', reviewStatus = 'ALL' } = req.query;
      const error = feedbackFilterError({ studentId, reviewStatus });
      if (error) return res.status(400).json({ success: false, message: error });

      if (studentId !== 'ALL' && !MentorModel.isStudentAssigned(req.user.id, studentId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only view feedback for students actively assigned to you.'
        });
      }

      const feedbackHistory = MentorModel.listFeedbackHistory(req.user.id, {
        studentId,
        reviewStatus
      });

      return res.status(200).json({ success: true, feedbackHistory });
    } catch (error) {
      console.error('Mentor listFeedback error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load feedback history.' });
    }
  },

  addFeedback(req, res) {
    try {
      const { studentId } = req.params;
      const { category = 'GENERAL', rating = null, feedbackText, reviewStatus = 'REVIEWED' } = req.body;

      if (!boundedText(feedbackText, 3, 4000)) {
        return res.status(400).json({
          success: false,
          message: 'Feedback must contain 3 to 4000 characters.'
        });
      }

      if (!VALID_CATEGORIES.has(category) || !VALID_REVIEW_STATUS.has(reviewStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid feedback category or review status.' });
      }
      if (!optionalScore(rating, 1, 5)) return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
      const safeCategory = category;
      const safeStatus = reviewStatus;

      const feedback = MentorModel.addFeedback({
        mentorId: req.user.id,
        studentId,
        category: safeCategory,
        rating: rating === '' ? null : rating,
        feedbackText,
        reviewStatus: safeStatus
      });

      if (!feedback) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only provide feedback for students actively assigned to you.'
        });
      }

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'FEEDBACK_ADDED',
        entityType: 'mentor_feedback',
        entityId: feedback.id,
        details: { studentId, category: safeCategory, reviewStatus: safeStatus }
      });

      return res.status(201).json({
        success: true,
        message: 'Personalized feedback saved.',
        feedback
      });
    } catch (error) {
      console.error('Mentor addFeedback error:', error);
      return res.status(500).json({ success: false, message: 'Failed to save mentor feedback.' });
    }
  },

  updateFeedback(req, res) {
    try {
      const { feedbackId } = req.params;
      const { category, rating, feedbackText, reviewStatus } = req.body;

      if (feedbackText !== undefined && !boundedText(feedbackText, 3, 4000)) {
        return res.status(400).json({
          success: false,
          message: 'Feedback must contain 3 to 4000 characters.'
        });
      }

      if (category !== undefined && !VALID_CATEGORIES.has(category)) {
        return res.status(400).json({ success: false, message: 'Invalid feedback category.' });
      }

      if (reviewStatus !== undefined && !VALID_REVIEW_STATUS.has(reviewStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid review status.' });
      }

      if (!optionalScore(rating, 1, 5)) return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5.' });
      const result = MentorModel.updateFeedback({
        mentorId: req.user.id,
        feedbackId,
        category,
        rating: rating === '' ? null : rating,
        feedbackText,
        reviewStatus
      });

      if (result.notFound) {
        return res.status(404).json({ success: false, message: 'Feedback entry not found.' });
      }

      if (result.forbidden) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only edit your own feedback for actively assigned students.'
        });
      }

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'FEEDBACK_UPDATED',
        entityType: 'mentor_feedback',
        entityId: feedbackId,
        details: {
          studentId: result.feedback.student_id,
          reviewStatus: result.feedback.review_status
        }
      });

      return res.status(200).json({
        success: true,
        message: 'Mentor feedback updated.',
        feedback: result.feedback
      });
    } catch (error) {
      console.error('Mentor updateFeedback error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update mentor feedback.' });
    }
  }
};

export default MentorController;
