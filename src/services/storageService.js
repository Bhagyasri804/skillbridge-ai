import { CAREER_ROLES } from '../data/careersData.js';
import { AVAILABLE_SKILLS } from '../data/skillsData.js';

const careerIds = new Set(CAREER_ROLES.map(role => role.id));
const skillIds = new Set(AVAILABLE_SKILLS.map(skill => skill.id));

const STORAGE_KEYS = {
  USER_SKILLS: 'skillbridge_user_skills',
  TARGET_CAREER: 'skillbridge_target_career',
  ROADMAP_PROGRESS: 'skillbridge_roadmap_progress',
  USER_PROFILE: 'skillbridge_user_profile',
  AI_CONFIG: 'skillbridge_ai_config'
};

const DEFAULT_PROFILE = {
  name: 'Alex Chen',
  college: 'National Institute of Technology',
  degree: 'B.Tech Computer Science',
  graduationYear: '2026',
  bio: 'Driven CS sophomore eager to transition classroom theory into high-impact software engineering.'
};

// Default initial starter skills so dashboard isn't completely blank on first boot
const DEFAULT_INITIAL_SKILLS = [
  { id: 'javascript', level: 'intermediate' },
  { id: 'html', level: 'intermediate' },
  { id: 'css', level: 'intermediate' },
  { id: 'react', level: 'beginner' },
  { id: 'problem_solving', level: 'beginner' }
];

function validSkills(value) {
  return Array.isArray(value) && value.every(skill => skill && skillIds.has(skill.id) && ['beginner', 'intermediate', 'advanced'].includes(skill.level));
}

function normalizeProgress(value) {
  return [...new Set(value.filter(id => typeof id === 'string' && id.trim().length > 0 && id.length <= 128))];
}

function starterSkills() {
  return DEFAULT_INITIAL_SKILLS.map(skill => ({ ...skill }));
}

export const storageService = {
  // User Skills
  getUserSkills() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USER_SKILLS);
      if (!data) {
        // Save initial default and return
        this.saveUserSkills(DEFAULT_INITIAL_SKILLS);
        return starterSkills();
      }
      const parsed = JSON.parse(data);
      return validSkills(parsed) ? [...new Map(parsed.map(skill => [skill.id, { id: skill.id, level: skill.level }])).values()] : starterSkills();
    } catch (e) {
      console.error('Failed to load user skills from LocalStorage', e);
      return starterSkills();
    }
  },

  saveUserSkills(skills) {
    try {
      if (!validSkills(skills)) return false;
      localStorage.setItem(STORAGE_KEYS.USER_SKILLS, JSON.stringify([...new Map(skills.map(skill => [skill.id, { id: skill.id, level: skill.level }])).values()]));
      return true;
    } catch (e) {
      console.error('Failed to save user skills to LocalStorage', e);
    }
  },

  // Target Career
  getTargetCareer() {
    try {
      const career = localStorage.getItem(STORAGE_KEYS.TARGET_CAREER);
      return careerIds.has(career) ? career : 'frontend-developer';
    } catch (e) {
      return 'frontend-developer';
    }
  },

  saveTargetCareer(careerId) {
    try {
      if (!careerIds.has(careerId)) return false;
      localStorage.setItem(STORAGE_KEYS.TARGET_CAREER, careerId);
      return true;
    } catch (e) {
      console.error('Failed to save target career to LocalStorage', e);
    }
  },

  // Roadmap Progress (Array of completed item IDs)
  getRoadmapProgress() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ROADMAP_PROGRESS);
      if (!data) return ['fe-html-semantics'];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? normalizeProgress(parsed) : ['fe-html-semantics'];
    } catch (e) {
      return ['fe-html-semantics'];
    }
  },

  saveRoadmapProgress(completedItemIds) {
    try {
      if (!Array.isArray(completedItemIds)) return false;
      localStorage.setItem(STORAGE_KEYS.ROADMAP_PROGRESS, JSON.stringify(normalizeProgress(completedItemIds)));
      return true;
    } catch (e) {
      console.error('Failed to save roadmap progress to LocalStorage', e);
    }
  },

  toggleRoadmapItem(itemId) {
    const current = this.getRoadmapProgress();
    if (normalizeProgress([itemId]).length === 0) return current;
    const updated = current.includes(itemId)
      ? current.filter(id => id !== itemId)
      : [...current, itemId];
    this.saveRoadmapProgress(updated);
    return updated;
  },

  // User Profile
  getUserProfile() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      const parsed = data ? JSON.parse(data) : null;
      const profile = { ...DEFAULT_PROFILE };
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const field of Object.keys(profile)) {
          if (typeof parsed[field] === 'string') profile[field] = parsed[field];
        }
      }
      return profile;
    } catch (e) {
      return { ...DEFAULT_PROFILE };
    }
  },

  saveUserProfile(profile) {
    try {
      localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
    } catch (e) {
      console.error('Failed to save user profile', e);
    }
  },

  // Reset all to default state
  resetAllData() {
    try {
      localStorage.removeItem(STORAGE_KEYS.USER_SKILLS);
      localStorage.removeItem(STORAGE_KEYS.TARGET_CAREER);
      localStorage.removeItem(STORAGE_KEYS.ROADMAP_PROGRESS);
      localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
      localStorage.removeItem(STORAGE_KEYS.AI_CONFIG);
      return true;
    } catch (e) {
      return false;
    }
  }
};
