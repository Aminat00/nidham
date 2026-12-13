/**
 * Ideas — thoughts kept for later (category 'idea'), listed on the Goals tab. She turns
 * one into a task (Tasks backlog) or a goal (a project shell she breaks down later).
 * Both keep the same id, so the cloud row is updated, not duplicated.
 */
import type { Item } from '../types/item';

/** When an id was made: `cap_`/`idea_`/`proj_` + base-36 milliseconds (+ `_n` for a batch). */
// ponytail: reads the time out of the id because Item carries no createdAt; add one if ids change shape.
export function idTime(id: string): number {
  const m = id.match(/^[a-z]+_([0-9a-z]+)(?:_(\d+))?$/);
  return m ? parseInt(m[1], 36) + (m[2] ? Number(m[2]) / 100 : 0) : 0;
}

/** Open ideas, newest first. */
export function openIdeas(items: Item[]): Item[] {
  return items
    .filter((i) => i.category === 'idea' && i.status !== 'done')
    .sort((a, b) => idTime(b.id) - idTime(a.id));
}

/** The idea as a backlog task (no day; she schedules it from Tasks). */
export function ideaAsTask(idea: Item): Item {
  const area = !idea.area || idea.area === 'project' ? 'personal' : idea.area;
  return { ...idea, category: area === 'errand' ? 'errand' : 'task', area, urgency: 'soon', status: 'pending' };
}

/** The idea as a goal: a project shell with just its title, broken down later. */
export function ideaAsGoal(idea: Item): Item {
  return { ...idea, category: 'project', area: 'project', urgency: 'soon', energy: 'deep', status: 'pending' };
}
