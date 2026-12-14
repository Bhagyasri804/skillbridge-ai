import MentorModel from '../models/mentorModel.js';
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
          message: 'Access denied. You can only view students assigned to you.'
        });
      }

      return res.status(200).json({ success: true, ...detail });
    } catch (error) {
      console.error('Mentor student detail error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load student details.' });
    }
  },

  addFeedback(req, res) {
    try {
      const { studentId } = req.params;
      const { category = 'GENERAL', rating = null, feedbackText, reviewStatus = 'REVIEWED' } = req.body;

      if (!feedbackText || typeof feedbackText !== 'string' || feedbackText.trim().length < 3) {
        return res.status(400).json({
          success: false,
          message: 'Feedback message must be at least 3 characters long.'
        });
      }

      const safeCategory = VALID_CATEGORIES.has(category) ? category : 'GENERAL';
      const safeStatus = VALID_REVIEW_STATUS.has(reviewStatus) ? reviewStatus : 'REVIEWED';

      const feedback = MentorModel.addFeedback({
        mentorId: req.user.id,
        studentId,
        category: safeCategory,
        rating,
        feedbackText,
        reviewStatus: safeStatus
      });

      if (!feedback) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only provide feedback for students assigned to you.'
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
  }
};

export default MentorController;
