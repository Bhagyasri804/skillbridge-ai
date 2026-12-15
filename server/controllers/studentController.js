import StudentModel from '../models/studentModel.js';
import ActivityModel from '../models/activityModel.js';
import { profileError, assessmentError, roadmapError } from '../utils/studentValidation.js';
import { checkpointCareer } from '../utils/roadmapCatalog.js';
import { CAREER_MAP } from '../utils/careerEngine.js';

export const StudentController = {
  getDashboardData(req, res) {
    try {
      const data = StudentModel.getDashboardData(req.user.id);
      return res.status(200).json({ success: true, ...data });
    } catch (error) {
      console.error('Student dashboard fetch error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load student data.' });
    }
  },

  updateProfile(req, res) {
    const error = profileError(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    try {
      const {
        name,
        college,
        graduationYear,
        degree,
        bio,
        institutionId,
        departmentId,
        targetCareerId,
        shareWithRecruiters
      } = req.body;

      if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }

      if (targetCareerId !== undefined && !CAREER_MAP.has(targetCareerId)) {
        return res.status(400).json({ success: false, message: 'Invalid target career ID.' });
      }

      const result = StudentModel.updateProfile(req.user.id, {
        name,
        college,
        graduationYear,
        degree,
        bio,
        institutionId,
        departmentId,
        targetCareerId,
        shareWithRecruiters
      });

      if (result.consentChanged) {
        ActivityModel.log({
          actorId: req.user.id,
          actorRole: req.user.role,
          action: 'CONSENT_UPDATED',
          entityType: 'student_profile',
          entityId: req.user.id,
          details: { shareWithRecruiters: Boolean(shareWithRecruiters) }
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Student profile updated successfully.',
        ...result.data
      });
    } catch (error) {
      console.error('Student profile update error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update student profile.' });
    }
  },

  saveSkills(req, res) {
    try {
      const { skills } = req.body || {};
      const error = assessmentError(skills);
      if (error) return res.status(400).json({ success: false, message: error });

      const data = StudentModel.saveSkills(req.user.id, skills);

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'ASSESSMENT_SAVED',
        entityType: 'student_assessments',
        entityId: req.user.id,
        details: { skillsCount: data.skills.length, readinessScore: data.profile.readinessScore }
      });

      return res.status(200).json({
        success: true,
        message: 'Skill assessment saved to profile.',
        ...data
      });
    } catch (error) {
      console.error('Student skills save error:', error);
      return res.status(500).json({ success: false, message: 'Failed to save skills.' });
    }
  },

  setTargetCareer(req, res) {
    try {
      const { careerId } = req.body || {};
      if (!careerId || !CAREER_MAP.has(careerId)) {
        return res.status(400).json({ success: false, message: 'Valid target careerId is required.' });
      }

      const data = StudentModel.setTargetCareer(req.user.id, careerId);
      return res.status(200).json({ success: true, ...data });
    } catch (error) {
      console.error('Set target career error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update target career.' });
    }
  },

  toggleRoadmapItem(req, res) {
    try {
      const { itemId, careerId } = req.body || {};
      const error = roadmapError(itemId, careerId);
      if (error) return res.status(400).json({ success: false, message: error });

      const data = StudentModel.toggleRoadmapItem(req.user.id, itemId, checkpointCareer(itemId));
      return res.status(200).json({ success: true, ...data });
    } catch (error) {
      console.error('Toggle roadmap item error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update roadmap progress.' });
    }
  },

  resetProgress(req, res) {
    try {
      const data = StudentModel.resetProgress(req.user.id);
      return res.status(200).json({ success: true, message: 'Student progress reset.', ...data });
    } catch (error) {
      console.error('Reset student progress error:', error);
      return res.status(500).json({ success: false, message: 'Failed to reset student data.' });
    }
  }
};

export default StudentController;
