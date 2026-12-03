import React, { useState } from 'react';
import { BookOpen, Send, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import type { Course } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: string;
}

type StudyMode = 'explain' | 'quiz' | 'study-plan' | 'summarize';

const MODES: Array<{ id: StudyMode; label: string; placeholder: string }> = [
  {
    id: 'explain',
    label: 'Explain Concept',
    placeholder: 'Ask about Raft leader election, B+ Tree splits, backpropagation, or any course topic...',
  },
  {
    id: 'quiz',
    label: 'Practice Quiz',
    placeholder: 'Enter a chapter or topic to generate 5 multiple-choice exam questions...',
  },
  {
    id: 'study-plan',
    label: '5-Day Study Plan',
    placeholder: 'Enter upcoming exam topics and your weak areas for a structured 5-day schedule...',
  },
  {
    id: 'summarize',
    label: 'Revision Notes',
    placeholder: 'Paste lecture concepts or topic names to condense into exam-ready revision points...',
  },
];

export const AiStudyAssistant: React.FC<{ courses: Course[] }> = ({ courses }) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id ?? '');
  const [mode, setMode] = useState<StudyMode>('explain');
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];
  const activeModeMeta = MODES.find((m) => m.id === mode) ?? MODES[0];

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      mode: activeModeMeta.label,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setPrompt('');
    setLoading(true);

    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Please sign in with a verified account to use the Study Assistant.');
      }
      const res = await fetch('/api/ai/study-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: trimmed,
          courseCode: activeCourse?.code ?? 'GEN',
          courseTitle: activeCourse?.title ?? 'General Curriculum',
          mode,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to reach Study Assistant service.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || '',
          mode: activeModeMeta.label,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-display">
            AI Study Assistant
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Course-aware explanations, practice quizzes, revision summaries, and exam study schedules.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={activeCourse?.id ?? ''}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            aria-label="Select course context"
            className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Clear Thread
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col min-h-[540px]">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 bg-slate-50/70 dark:bg-slate-900">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[460px]">
          {messages.length === 0 ? (
            <div className="py-12 max-w-xl mx-auto text-center space-y-4">
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center mx-auto">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                Ready for {activeCourse ? `${activeCourse.code} · ${activeCourse.title}` : 'Academic Study'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Choose a study mode above or start with a quick prompt below.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'Explain Raft split-vote resolution step by step',
                  'Quiz me on MVCC & Two-Phase Locking',
                  'Build a 5-day revision plan for Semester 5 finals',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-blue-600 transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="text-xs text-slate-400 dark:text-slate-500 mb-1">
                  {msg.role === 'user' ? 'You' : 'CampusConnect Study Assistant'} · {msg.mode}
                </div>
                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Preparing study response...
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={handleAsk} className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-3">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={activeModeMeta.placeholder}
            className="flex-1 px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={loading || prompt.trim().length < 2}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Ask Assistant
          </button>
        </form>
      </div>
    </div>
  );
};
