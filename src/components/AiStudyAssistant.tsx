import React, { useState } from 'react';
import { BookOpen, Send, Sparkles, Loader2, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import type { Course } from '../types';

type AssistantMode = 'explain' | 'quiz' | 'study-plan' | 'summarize';

interface ChatTurn {
  id: string;
  role: 'student' | 'assistant';
  text: string;
  mode?: AssistantMode;
}

const MODE_LABELS: Array<{ id: AssistantMode; label: string; hint: string }> = [
  { id: 'explain', label: 'Concept Breakdown', hint: 'Clear explanation with worked example' },
  { id: 'quiz', label: 'Practice Quiz', hint: '5 MCQs with answer key' },
  { id: 'study-plan', label: '5-Day Revision Plan', hint: 'Daily time-boxed study milestones' },
  { id: 'summarize', label: 'Exam Cheat Sheet', hint: 'Concise definitions & edge cases' },
];

export function AiStudyAssistant({ courses }: { courses: Course[] }) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '');
  const [mode, setMode] = useState<AssistantMode>('explain');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Select a course and study mode above, then ask any question about lectures, labs, or upcoming exams.',
    },
  ]);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) || courses[0] || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 2 || loading) return;

    setError(null);
    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'student',
      text: trimmed,
      mode,
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setPrompt('');
    setLoading(true);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Please sign in with a verified account to use the AI Study Assistant.');
      }

      const res = await fetch('/api/ai/study-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: trimmed,
          courseCode: activeCourse?.code || 'GENERAL',
          courseTitle: activeCourse?.title || 'College Curriculum',
          mode,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get study assistant response.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'No response generated.',
          mode,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI study assistant.');
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    'Explain how Raft prevents split-brain during network partitions.',
    'Quiz me on B+ Tree node splits and MVCC isolation levels.',
    'Build a 5-day revision schedule before my mid-semester exams.',
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                AI Academic Study Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Course-aware explanations, practice quizzes, and structured revision plans
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-400" />
            <select
              value={activeCourse?.id || ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-800 dark:text-slate-100"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: 'welcome',
                    role: 'assistant',
                    text: 'Session cleared. Pick a study mode and ask your next course question.',
                  },
                ])
              }
              title="Clear thread"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-4">
          {MODE_LABELS.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-xs font-semibold">{item.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {item.hint}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[460px]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'student' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'student'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl px-4 py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Preparing structured study notes...
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-5 mb-3 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="px-5 pb-3 flex flex-wrap gap-2">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => setPrompt(qp)}
              className="text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              {qp}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={`Ask about ${activeCourse?.code || 'your course'}...`}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || prompt.trim().length < 2}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
