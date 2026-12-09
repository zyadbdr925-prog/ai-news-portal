/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { NewsHeader } from './components/news/NewsHeader';
import { NewsFooter } from './components/news/NewsFooter';
import { NewsHome } from './pages/NewsHome';
import { NewsArticle } from './pages/NewsArticle';

function NewsLayout() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [newsletterNotice, setNewsletterNotice] = useState(false);

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#0A192F] text-white">
      <NewsHeader
        activeCategory={activeCategory}
        onCategorySelect={(categoryId) => {
          setActiveCategory(categoryId);
          setNewsletterNotice(false);
        }}
        onPrimaryAction={() => setNewsletterNotice((prev) => !prev)}
      />

      {newsletterNotice && (
        <div className="bg-[#112240] border-b border-[#C9A227]/40 px-4 py-3 text-center text-sm text-gray-200">
          الاشتراك في النشرة البريدية اليومية لمرصد الذكاء الإخباري سيكون متاحاً قريباً.
        </div>
      )}

      <main className="flex-1">
        <Outlet context={{ activeCategory }} />
      </main>

      <NewsFooter />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<NewsLayout />}>
          <Route path="/" element={<NewsHome />} />
          <Route path="/article/:slug" element={<NewsArticle />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
