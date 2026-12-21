import { idTime, openIdeas, ideaAsTask, ideaAsGoal } from './ideas';
import type { Item } from '../types/item';

const idea = (id: string, extra: Partial<Item> = {}): Item => ({
  id, title: id, category: 'idea', window: 'anytime', sortTime: '10:00', urgency: 'someday', energy: 'light', status: 'pending', ...extra,
});

describe('ideas', () => {
  it('lists open ideas newest first, by the time in the id', () => {
    const older = idea(`idea_${(1_700_000_000_000).toString(36)}`);
    const newer = idea(`idea_${(1_800_000_000_000).toString(36)}`);
    const batch1 = idea(`idea_${(1_800_000_000_000).toString(36)}_1`);
    const task: Item = { ...idea('cap_x'), category: 'task' };
    const done = idea(`idea_${(1_900_000_000_000).toString(36)}`, { status: 'done' });
    expect(openIdeas([older, task, newer, done, batch1]).map((i) => i.id)).toEqual([batch1.id, newer.id, older.id]);
    expect(idTime('weird')).toBe(0);
  });

  it('an idea becomes a backlog task or a goal shell, keeping its id and title', () => {
    const i = idea('idea_abc', { area: 'self-dev', timeContext: 'someday' });
    expect(ideaAsTask(i)).toMatchObject({ id: 'idea_abc', title: 'idea_abc', category: 'task', area: 'self-dev', urgency: 'soon', status: 'pending' });
    expect(ideaAsTask(idea('idea_b', { area: 'errand' }))).toMatchObject({ category: 'errand' });
    expect(ideaAsTask(idea('idea_c'))).toMatchObject({ area: 'personal' });
    expect(ideaAsTask(i).day).toBeUndefined();
    expect(ideaAsGoal(i)).toMatchObject({ id: 'idea_abc', category: 'project', area: 'project', energy: 'deep' });
  });
});
