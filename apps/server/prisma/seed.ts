import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const E = (n: number) => String.fromCodePoint(n);

async function main() {
  console.log('Seeding database...');
  const user = await prisma.user.upsert({
    where: { email: 'demo@dontforget.app' },
    update: { name: 'Demo User' },
    create: { email: 'demo@dontforget.app', name: 'Demo User' },
  });
  console.log('Demo user:', user.id);

  // Tags
  const tagNames = [
    { name: 'Work', color: '#6c5ce7' },
    { name: 'Personal', color: '#4f9e5c' },
    { name: 'Urgent', color: '#e03e3e' },
    { name: 'Learning', color: '#d97706' },
  ];
  const tags: Record<string, string> = {};
  for (const t of tagNames) {
    const existing = await prisma.tag.findFirst({ where: { userId: user.id, name: t.name } });
    if (existing) {
      await prisma.tag.update({ where: { id: existing.id }, data: { color: t.color } });
      tags[t.name] = existing.id;
    } else {
      const created = await prisma.tag.create({ data: { userId: user.id, name: t.name, color: t.color } });
      tags[t.name] = created.id;
    }
  }
  console.log('Created/updated', Object.keys(tags).length, 'tags');

  const cover = (c: string) => 'https://images.unsplash.com/photo-' + c + '?auto=format&fit=crop&w:1200&q:60';

  const listsData = [
    { name: 'Work', emoji: E(128188), description: 'Current projects and deadlines', cover: cover('1497032628192-86f99bcd18bc'), isFavorite: true },
    { name: 'Personal', emoji: E(127968), description: 'Errands and home tasks', cover: cover('1505691938895-1758d7feb511'), isFavorite: true },
    { name: 'Shopping', emoji: E(128722), cover: cover('1441986300917-64674bd600d8') },
    { name: 'Ideas', emoji: E(128161), description: 'Random thoughts and inspirations', cover: cover('1532012197267-da84d127e765') },
    { name: 'Reading List', emoji: E(128218), cover: cover('1481627834876-b7833e8f5570') },
  ];
  const day = 86400000;
  const now = Date.now();

  const lists: Array<{ id: string }> = [];
  for (const ld of listsData) {
    const id = 'seed-' + ld.name.toLowerCase().replace(/\s+/g, '-');
    const list = await prisma.list.upsert({
      where: { id },
      update: { ...ld, userId: user.id },
      create: { id, ...ld, userId: user.id },
    });
    lists.push(list);
  }
  console.log('Created', lists.length, 'lists');

  await prisma.task.deleteMany({ where: { listId: { in: lists.map((l) => l.id) } } });

  type SeedTask = { content: string; completed?: boolean; dueInDays?: number; priority?: number; tags?: string[] };
  const tasksByList: Record<string, SeedTask[]> = {
    'seed-work': [
      { content: 'Review Q2 project proposal', dueInDays: 2, priority: 3, tags: ['Work'] },
      { content: 'Update team on sprint progress', dueInDays: 1, priority: 2, tags: ['Work'] },
      { content: 'Schedule 1:1 with engineering leads', completed: true, tags: ['Work'] },
      { content: 'Prepare board deck for investor meeting', dueInDays: 5, priority: 3, tags: ['Work', 'Urgent'] },
      { content: 'Fix login page bug', completed: true, tags: ['Work'] },
      { content: 'Write Q3 OKRs', dueInDays: 7, priority: 2, tags: ['Work'] },
      { content: 'Review pull requests', priority: 1, tags: ['Work'] },
    ],
    'seed-personal': [
      { content: 'Grocery shopping', dueInDays: 0, tags: ['Personal'] },
      { content: 'Call dentist for appointment', dueInDays: 3, tags: ['Personal'] },
      { content: 'Water plants', completed: true, tags: ['Personal'] },
      { content: 'Pick up dry cleaning', tags: ['Personal'] },
    ],
    'seed-shopping': [
      { content: 'Bananas, oats, almond milk', tags: ['Personal'] },
      { content: 'Olive oil, salt, pepper', tags: ['Personal'] },
      { content: 'Check if we need dish soap', completed: true, tags: ['Personal'] },
    ],
    'seed-ideas': [
      { content: 'App that turns photos into sketches', tags: ['Learning'] },
      { content: 'Weekend hiking trip to Muir Woods', tags: ['Personal'] },
      { content: 'DIY bookshelf from reclaimed wood', tags: ['Personal'] },
    ],
    'seed-reading-list': [
      { content: 'Designing Data-Intensive Applications', dueInDays: 14, priority: 2, tags: ['Learning'] },
      { content: 'The Pragmatic Programmer', completed: true, tags: ['Learning'] },
      { content: 'Clean Code by Robert C. Martin', priority: 1, tags: ['Learning'] },
    ],
  };

  let totalTasks = 0;
  for (const [listId, taskData] of Object.entries(tasksByList)) {
    const list = lists.find((l) => l.id === listId);
    if (!list) continue;
    for (let i = 0; i < taskData.length; i++) {
      const t = taskData[i];
      const task = await prisma.task.create({
        data: {
          listId: list.id,
          content: t.content,
          completed: !!t.completed,
          completedAt: t.completed ? new Date() : null,
          sortOrder: i,
          priority: t.priority ?? null,
          dueDate: t.dueInDays !== undefined ? new Date(now + t.dueInDays * day) : null,
        },
      });
      if (t.tags) {
        await prisma.taskTag.createMany({
          data: t.tags.map((name) => ({ taskId: task.id, tagId: tags[name] })),
          skipDuplicates: true,
        });
      }
      totalTasks++;
    }
  }
  console.log('Created', totalTasks, 'tasks');
  console.log('Seed complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
