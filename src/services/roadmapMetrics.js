import { LEARNING_ROADMAPS } from '../data/roadmapsData.js';

export function roadmapMetrics(careerId, progress = []) {
  const roadmap = LEARNING_ROADMAPS[careerId];
  const completed = new Set(Array.isArray(progress) ? progress.map(item => typeof item === 'string' ? item : item?.item_id) : []);
  const phases = (roadmap?.phases || []).map(phase => {
    const total = phase.items.length;
    const count = phase.items.filter(item => completed.has(item.id)).length;
    return { id: phase.id, total, count, percent: total ? Math.round(count * 100 / total) : 0 };
  });
  const totalCount = phases.reduce((sum, phase) => sum + phase.total, 0);
  const completedCount = phases.reduce((sum, phase) => sum + phase.count, 0);
  return { totalCount, completedCount, completionPct: totalCount ? Math.round(completedCount * 100 / totalCount) : 0,
    completedPhaseCount: phases.filter(phase => phase.total > 0 && phase.total === phase.count).length, phases };
}
