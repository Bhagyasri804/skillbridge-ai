import RecruiterModel from '../models/recruiterModel.js';
import { candidateFilterError } from '../utils/recruiterValidation.js';
import { boundedText } from '../utils/workflowValidation.js';
import ActivityModel from '../models/activityModel.js';

const VALID_SHORTLIST_STATUS = new Set(['SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'ARCHIVED']);

export const RecruiterController = {
  listCandidates(req, res) {
    try {
      const { search = '', skills = '', career = 'ALL', minReadiness = 0, shortlistedOnly = 'false' } = req.query;
      const error = candidateFilterError({ search, skills, career, minReadiness, shortlistedOnly });
      if (error) return res.status(400).json({ success: false, message: error });
      const skillsArray = typeof skills === 'string' && skills.trim()
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const candidates = RecruiterModel.listConsentedCandidates(req.user.id, {
        search,
        skills: skillsArray,
        career,
        minReadiness: Number(minReadiness) || 0,
        shortlistedOnly: shortlistedOnly === 'true'
      });

      return res.status(200).json({
        success: true,
        candidates
      });
    } catch (error) {
      console.error('Recruiter listCandidates error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load candidate directory.' });
    }
  },

  getCandidateDetail(req, res) {
    try {
      const { studentId } = req.params;
      const result = RecruiterModel.getCandidateDetail(req.user.id, studentId);

      if (result.notFound) {
        return res.status(404).json({ success: false, message: 'Candidate not found.' });
      }
      if (result.denied) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. This candidate has not consented to share their profile with recruiters.'
        });
      }

      return res.status(200).json({
        success: true,
        candidate: result.candidate
      });
    } catch (error) {
      console.error('Recruiter candidate detail error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load candidate profile.' });
    }
  },

  listShortlisted(req, res) {
    try {
      const candidates = RecruiterModel.listConsentedCandidates(req.user.id, {
        shortlistedOnly: true
      });
      return res.status(200).json({ success: true, candidates });
    } catch (error) {
      console.error('Recruiter listShortlisted error:', error);
      return res.status(500).json({ success: false, message: 'Failed to retrieve shortlisted candidates.' });
    }
  },

  upsertShortlist(req, res) {
    try {
      const studentId = req.params.studentId || req.body.studentId;
      const { status = 'SHORTLISTED', targetRole = null, notes = '' } = req.body;

      if (!boundedText(studentId, 1, 128)) {
        return res.status(400).json({ success: false, message: 'studentId is required.' });
      }

      if (!VALID_SHORTLIST_STATUS.has(status) || (targetRole !== null && !boundedText(targetRole, 0, 120)) || !boundedText(notes, 0, 4000)) {
        return res.status(400).json({ success: false, message: 'Invalid shortlist status, role or notes.' });
      }
      const safeStatus = status;
      const result = RecruiterModel.upsertShortlist({
        recruiterId: req.user.id,
        studentId,
        status: safeStatus,
        targetRole,
        notes: typeof notes === 'string' ? notes.trim() : ''
      });

      if (result.denied) {
        return res.status(403).json({
          success: false,
          message: 'Cannot shortlist a candidate who has not consented to recruiter visibility.'
        });
      }

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'CANDIDATE_SHORTLISTED',
        entityType: 'recruiter_shortlist',
        entityId: result.shortlist.id,
        details: { studentId, status: safeStatus }
      });

      return res.status(200).json({
        success: true,
        message: `Candidate ${safeStatus.toLowerCase()} updated.`,
        shortlist: result.shortlist
      });
    } catch (error) {
      console.error('Recruiter upsertShortlist error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update shortlist.' });
    }
  },

  removeShortlist(req, res) {
    try {
      const { studentId } = req.params;
      const removed = RecruiterModel.removeShortlist(req.user.id, studentId);
      if (!removed) {
        return res.status(404).json({ success: false, message: 'Shortlist entry not found.' });
      }
      return res.status(200).json({ success: true, message: 'Candidate removed from shortlist.' });
    } catch (error) {
      console.error('Recruiter removeShortlist error:', error);
      return res.status(500).json({ success: false, message: 'Failed to remove candidate from shortlist.' });
    }
  }
};

export default RecruiterController;
