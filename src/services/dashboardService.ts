import type { NewsEvent } from '../types';
import { formatTimeNowFa, generateId } from '../utils/persian';
import { challengeCommentSchema, newsEventSchema, type NewsEventInput } from '../utils/schemas';
import { dataStore } from './dataStore';

export const dashboardService = {
  addNewsEvent(input: NewsEventInput): NewsEvent {
    const parsed = newsEventSchema.parse(input);
    const created: NewsEvent = {
      id: generateId('evt'),
      ...parsed,
    };
    dataStore.update((db) => ({
      ...db,
      newsEvents: [created, ...db.newsEvents],
    }));
    return created;
  },

  updateNewsEvent(id: string, input: NewsEventInput): void {
    const parsed = newsEventSchema.parse(input);
    dataStore.update((db) => ({
      ...db,
      newsEvents: db.newsEvents.map((e) => (e.id === id ? { ...e, ...parsed } : e)),
    }));
  },

  deleteNewsEvent(id: string): void {
    dataStore.update((db) => ({
      ...db,
      newsEvents: db.newsEvents.filter((e) => e.id !== id),
    }));
  },

  votePoll(pollId: string, optionId: string): void {
    dataStore.update((db) => ({
      ...db,
      polls: db.polls.map((poll) => {
        if (poll.id !== pollId) return poll;
        if (!poll.options.some((opt) => opt.id === optionId)) return poll;
        if (poll.votedOptionId === optionId) return poll;

        const prevId = poll.votedOptionId;
        const nextOptions = poll.options.map((opt) => {
          if (opt.id === optionId) return { ...opt, votes: opt.votes + 1 };
          if (opt.id === prevId) return { ...opt, votes: Math.max(0, opt.votes - 1) };
          return opt;
        });
        return {
          ...poll,
          votedOptionId: optionId,
          totalVotes: prevId ? poll.totalVotes : poll.totalVotes + 1,
          options: nextOptions,
        };
      }),
    }));
  },

  checkInChallenge(employeeId: string): void {
    dataStore.update((db) => {
      if (db.challenge.myCheckInToday) return db;
      const existing = db.challenge.participants.find((p) => p.employeeId === employeeId);
      const nextParticipants = existing
        ? db.challenge.participants.map((p) =>
            p.employeeId === employeeId
              ? { ...p, points: p.points + 100, lastActivityLabel: '۴ کیلومتر دویدن ثبت‌شده امروز' }
              : p,
          )
        : [
            {
              employeeId,
              points: 100,
              lastActivityLabel: '۴ کیلومتر دویدن ثبت‌شده امروز',
            },
            ...db.challenge.participants,
          ];
      return {
        ...db,
        challenge: {
          ...db.challenge,
          myCheckInToday: true,
          totalPoints: db.challenge.totalPoints + 100,
          participants: nextParticipants.sort((a, b) => b.points - a.points),
        },
      };
    });
  },

  addChallengeComment(employeeId: string, text: string): void {
    const parsed = challengeCommentSchema.parse({ text });
    dataStore.update((db) => ({
      ...db,
      challenge: {
        ...db.challenge,
        comments: [
          ...db.challenge.comments,
          {
            id: generateId('cc'),
            employeeId,
            text: parsed.text,
            createdAt: `امروز ${formatTimeNowFa()}`,
          },
        ],
      },
    }));
  },
};
