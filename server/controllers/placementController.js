import PlacementModel from '../models/placementModel.js';
import { placementRecordError, normalizedScore, placementFilterError } from '../utils/placementValidation.js';
import ActivityModel from '../models/activityModel.js';

const VALID_PREP_STATUS = new Set([
  'NOT_STARTED',
  'IN_TRAINING',
  'MOCK_INTERVIEWS',
  'PLACEMENT_READY',
  'PLACED'
]);

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Mitigate CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const PlacementController = {
  getOverview(req, res) {
    try {
      const { departmentId = 'ALL', status = 'ALL', search = '', readinessRange = 'ALL', trainingRequired = 'ALL' } = req.query;
      const error = placementFilterError({ departmentId, status, search, readinessRange, trainingRequired });
      if (error) return res.status(400).json({ success: false, message: error });
      const overview = PlacementModel.getOverview(req.user, { departmentId, status, search, readinessRange, trainingRequired });
      return res.status(200).json({ success: true, ...overview });
    } catch (error) {
      console.error('Placement overview error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load placement analytics.' });
    }
  },

  getStudentDetail(req, res) {
    try {
      const { studentId } = req.params;
      const check = PlacementModel.verifyStudentInInstitution(req.user.institution_id, studentId);
      if (!check.allowed) {
        const status = check.reason === 'NOT_FOUND' ? 404 : 403;
        return res.status(status).json({
          success: false,
          message:
            check.reason === 'NOT_FOUND'
              ? 'Student not found.'
              : 'Access denied. Placement officers can only access students in their assigned institution.'
        });
      }

      const overview = PlacementModel.getOverview(req.user, {});
      const student = overview.students.find((s) => s.id === studentId);
      return res.status(200).json({ success: true, student });
    } catch (error) {
      console.error('Placement student detail error:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch student placement record.' });
    }
  },

  updateStudentPlacement(req, res) {
    try {
      const { studentId } = req.params;
      const {
        preparationStatus = 'IN_TRAINING',
        trainingRequired = false,
        aptitudeScore = null,
        mockInterviewScore = null,
        remarks = ''
      } = req.body;

      if (!VALID_PREP_STATUS.has(preparationStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid preparation status.' });
      }

      const error = placementRecordError({ trainingRequired, aptitudeScore, mockInterviewScore, remarks });
      if (error) return res.status(400).json({ success: false, message: error });
      const result = PlacementModel.updateStudentPlacement({
        officerUser: req.user,
        studentId,
        preparationStatus,
        trainingRequired: Boolean(trainingRequired),
        aptitudeScore: normalizedScore(aptitudeScore),
        mockInterviewScore: normalizedScore(mockInterviewScore),
        remarks
      });

      if (!result.allowed) {
        const code = result.reason === 'NOT_FOUND' ? 404 : 403;
        return res.status(code).json({
          success: false,
          message:
            result.reason === 'NOT_FOUND'
              ? 'Student not found.'
              : 'Access denied. You can only update students within your assigned institution.'
        });
      }

      ActivityModel.log({
        actorId: req.user.id,
        actorRole: req.user.role,
        action: 'PLACEMENT_UPDATED',
        entityType: 'placement_record',
        entityId: studentId,
        details: { preparationStatus, trainingRequired: Boolean(trainingRequired) }
      });

      const overview = PlacementModel.getOverview(req.user, {});
      const student = overview.students.find((s) => s.id === studentId);

      return res.status(200).json({
        success: true,
        message: 'Placement preparation record updated.',
        student
      });
    } catch (error) {
      console.error('Placement update error:', error);
      return res.status(500).json({ success: false, message: 'Failed to update placement record.' });
    }
  },

  exportReport(req, res) {
    try {
      const { departmentId = 'ALL', status = 'ALL', search = '', readinessRange = 'ALL', trainingRequired = 'ALL' } = req.query;
      const error = placementFilterError({ departmentId, status, search, readinessRange, trainingRequired });
      if (error) return res.status(400).json({ success: false, message: error });
      const overview = PlacementModel.getOverview(req.user, { departmentId, status, search, readinessRange, trainingRequired });

      if (!overview.hasInstitution) {
        return res.status(400).json({
          success: false,
          message: 'No institution is assigned to your Placement Officer account.'
        });
      }

      const headers = [
        'Student Name',
        'Email',
        'Department',
        'Degree',
        'Graduation Year',
        'Target Career',
        'Job Readiness (%)',
        'Career Match (%)',
        'Skills Count',
        'Missing Core Skills',
        'Preparation Status',
        'Training Required',
        'Aptitude Score',
        'Mock Interview Score',
        'Remarks'
      ];

      const lines = [headers.map(escapeCsvCell).join(',')];

      overview.students.forEach((s) => {
        lines.push(
          [
            s.name,
            s.email,
            s.departmentName,
            s.degree,
            s.graduationYear,
            s.targetCareerTitle,
            s.readinessScore,
            s.careerMatchPct,
            s.skillsCount,
            s.missingCoreSkills.join('; '),
            s.preparationStatus,
            s.trainingRequired ? 'Yes' : 'No',
            s.aptitudeScore ?? '',
            s.mockInterviewScore ?? '',
            s.remarks
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });

      const csvContent = lines.join('\r\n');
      const safeInstCode = (overview.institution.code || 'institution').replace(/[^a-zA-Z0-9_-]/g, '_');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="skillbridge-placement-report-${safeInstCode}.csv"`
      );
      return res.status(200).send(csvContent);
    } catch (error) {
      console.error('Placement export error:', error);
      return res.status(500).json({ success: false, message: 'Failed to generate placement report.' });
    }
  }
};

export default PlacementController;
