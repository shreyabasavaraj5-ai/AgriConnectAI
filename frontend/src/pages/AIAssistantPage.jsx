import React from 'react';
import MainLayout from '../layouts/MainLayout';
import AgriAIAssistantWidget from '../components/AgriAIAssistantWidget';

export default function AIAssistantPage() {
  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <span className="badge bg-agri-100 text-agri-800">Voice & Multilingual AI</span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Agri AI Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask questions by typing or speaking in English, Kannada, Hindi, Telugu, Tamil, Malayalam, Marathi, Bengali, and more.
          </p>
        </div>
        <AgriAIAssistantWidget />
      </div>
    </MainLayout>
  );
}
