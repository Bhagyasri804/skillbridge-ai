import { normalizeSkillRecords } from '../../src/services/skillRecords.js';
/**
 * Career & Skill Calculation Engine (Server-side)
 * Mirrors the domain catalog and scoring algorithms used on the frontend
 * so Mentor, Recruiter, Placement Officer, and Admin analytics are computed from real DB data.
 */

export const SKILLS_CATALOG = [
  { id: 'java', name: 'Java', category: 'Languages & Core' },
  { id: 'python', name: 'Python', category: 'Languages & Core' },
  { id: 'javascript', name: 'JavaScript', category: 'Languages & Core' },
  { id: 'html', name: 'HTML', category: 'Web & Frontend' },
  { id: 'css', name: 'CSS', category: 'Web & Frontend' },
  { id: 'react', name: 'React', category: 'Web & Frontend' },
  { id: 'sql', name: 'SQL', category: 'Data & Backend' },
  { id: 'nodejs', name: 'Node.js', category: 'Data & Backend' },
  { id: 'problem_solving', name: 'Problem-Solving', category: 'Soft & Problem Solving' },
  { id: 'communication', name: 'Communication', category: 'Soft & Problem Solving' },
  { id: 'git', name: 'Git & GitHub', category: 'DevOps & Modern Tools' },
  { id: 'machine_learning', name: 'Machine Learning Basics', category: 'Data & Backend' }
];

export const SKILL_MAP = new Map(SKILLS_CATALOG.map((s) => [s.id, s]));

export const CAREERS_CATALOG = [
  {
    id: 'java-developer',
    title: 'Java Developer',
    category: 'Backend & Enterprise',
    requiredSkills: ['java', 'sql', 'problem_solving'],
    bonusSkills: ['git', 'communication'],
    roadmapItemCount: 6
  },
  {
    id: 'frontend-developer',
    title: 'Frontend Developer',
    category: 'Web & UI/UX',
    requiredSkills: ['html', 'css', 'javascript', 'react'],
    bonusSkills: ['git', 'communication', 'problem_solving'],
    roadmapItemCount: 9
  },
  {
    id: 'backend-developer',
    title: 'Backend Developer',
    category: 'Server & Systems',
    requiredSkills: ['sql', 'problem_solving', 'nodejs'],
    alternateRequiredSkills: ['java', 'python'],
    bonusSkills: ['git', 'communication'],
    roadmapItemCount: 4
  },
  {
    id: 'data-analyst',
    title: 'Data Analyst',
    category: 'Data & Business Intelligence',
    requiredSkills: ['python', 'sql', 'communication'],
    bonusSkills: ['problem_solving'],
    roadmapItemCount: 4
  },
  {
    id: 'ai-engineer',
    title: 'AI Engineer',
    category: 'Artificial Intelligence & ML',
    requiredSkills: ['python', 'problem_solving', 'machine_learning'],
    bonusSkills: ['sql', 'communication', 'git'],
    roadmapItemCount: 4
  },
  {
    id: 'full-stack-developer',
    title: 'Full Stack Developer',
    category: 'Web & Systems',
    requiredSkills: ['html', 'css', 'javascript', 'react', 'sql'],
    bonusSkills: ['nodejs', 'problem_solving', 'git'],
    roadmapItemCount: 3
  }
];

export const CAREER_MAP = new Map(CAREERS_CATALOG.map((c) => [c.id, c]));

const LEVEL_MULTIPLIERS = {
  beginner: 0.75,
  intermediate: 0.9,
  advanced: 1.0
};

export function calculateRecommendations(userSkills = []) {
  const skillMap = new Map();
  userSkills = normalizeSkillRecords(userSkills);
  userSkills.forEach(s => skillMap.set(s.id, s.level));

  return CAREERS_CATALOG.map((role) => {
    let requiredScore = 0;
    const requiredSkillsTotal = role.requiredSkills.length;
    const matchedRequired = [];
    const missingRequired = [];

    role.requiredSkills.forEach((skillId) => {
      if (skillMap.has(skillId)) {
        const level = skillMap.get(skillId);
        requiredScore += LEVEL_MULTIPLIERS[level] || 0.8;
        matchedRequired.push({ id: skillId, level, isAlternate: false });
      } else if (skillId === 'nodejs' && role.alternateRequiredSkills) {
        const alt = role.alternateRequiredSkills.find((a) => skillMap.has(a));
        if (alt && !matchedRequired.find((m) => m.id === alt)) {
          const level = skillMap.get(alt);
          requiredScore += LEVEL_MULTIPLIERS[level] || 0.8;
          matchedRequired.push({ id: alt, level, isAlternate: true });
          return;
        }
        missingRequired.push(skillId);
      } else {
        missingRequired.push(skillId);
      }
    });

    let bonusScore = 0;
    const bonusTotal = (role.bonusSkills && role.bonusSkills.length) || 1;
    const matchedBonus = [];
    const missingBonus = [];

    if (role.bonusSkills) {
      role.bonusSkills.forEach((skillId) => {
        if (skillMap.has(skillId)) {
          const level = skillMap.get(skillId);
          bonusScore += LEVEL_MULTIPLIERS[level] || 0.8;
          matchedBonus.push({ id: skillId, level });
        } else {
          missingBonus.push(skillId);
        }
      });
    }

    const reqPct = requiredSkillsTotal > 0 ? (requiredScore / requiredSkillsTotal) * 100 : 0;
    const bonusPct = bonusTotal > 0 ? (bonusScore / bonusTotal) * 100 : 0;

    let overallMatch = Math.round(reqPct * 0.75 + bonusPct * 0.25);
    if (overallMatch > 100) overallMatch = 100;
    if (userSkills.length === 0) overallMatch = 0;

    return {
      ...role,
      matchPercentage: overallMatch,
      matchedRequiredCount: matchedRequired.length,
      totalRequiredCount: requiredSkillsTotal,
      matchedRequired,
      missingRequired,
      matchedBonus,
      missingBonus
    };
  }).sort((a, b) => b.matchPercentage - a.matchPercentage);
}

export function analyzeSkillGap(careerId, userSkills = []) {
  const recommendations = calculateRecommendations(userSkills);
  const career = recommendations.find((c) => c.id === careerId) || recommendations[0];

  const skillsYouHave = [
    ...career.matchedRequired.map((item) => ({
      ...(SKILL_MAP.get(item.id) || { id: item.id, name: item.id }),
      level: item.level,
      isRequired: true,
      isAlternate: item.isAlternate
    })),
    ...career.matchedBonus.map((item) => ({
      ...(SKILL_MAP.get(item.id) || { id: item.id, name: item.id }),
      level: item.level,
      isRequired: false
    }))
  ];

  const skillsToLearn = [
    ...career.missingRequired.map((id) => ({
      ...(SKILL_MAP.get(id) || { id, name: id }),
      priority: 'High Priority (Core)',
      isRequired: true
    })),
    ...career.missingBonus.map((id) => ({
      ...(SKILL_MAP.get(id) || { id, name: id }),
      priority: 'Recommended (Bonus)',
      isRequired: false
    }))
  ];

  return {
    career,
    matchPercentage: career.matchPercentage,
    skillsYouHave,
    skillsToLearn,
    acquiredCount: skillsYouHave.length,
    missingCount: skillsToLearn.length,
    readinessRatio: `${career.matchedRequiredCount}/${career.totalRequiredCount} Core Skills Mastered`
  };
}

export function calculateJobReadinessScore(userSkills = [], completedRoadmapCount = 0) {
  userSkills = normalizeSkillRecords(userSkills);
  if (userSkills.length === 0) return 10;

  const recommendations = calculateRecommendations(userSkills);
  const topMatch = recommendations[0] ? recommendations[0].matchPercentage : 0;
  const secondaryMatch = recommendations[1] ? recommendations[1].matchPercentage : 0;

  const breadthBonus = Math.min(10, new Set(userSkills.map(s => s.id || s.skill_id)).size * 2);
  const roadmapBonus = Math.min(15, Math.max(0, Number(completedRoadmapCount) || 0) * 3);

  const score = Math.round(topMatch * 0.65 + secondaryMatch * 0.1 + breadthBonus + roadmapBonus);
  return Math.min(98, Math.max(12, score));
}

export function calculateSkillFilterMatch(userSkills = [], requiredFilterSkills = []) {
  if (!requiredFilterSkills || requiredFilterSkills.length === 0) return null;
  requiredFilterSkills = [...new Set(requiredFilterSkills)];
  const skillMap = new Map(normalizeSkillRecords(userSkills).map(s => [s.id, s.level]));
  let score = 0;
  requiredFilterSkills.forEach((reqId) => {
    if (skillMap.has(reqId)) {
      score += LEVEL_MULTIPLIERS[skillMap.get(reqId)] || 0.85;
    }
  });
  return Math.min(100, Math.round((score / requiredFilterSkills.length) * 100));
}
