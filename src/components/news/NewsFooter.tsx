export function NewsFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#0A192F] border-t border-white/10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-white/10">
          <div className="space-y-2 max-w-md">
            <div className="font-serif text-xl font-bold">
              <span className="text-white">مرصد </span>
              <span className="text-[#C9A227]">الذكاء الإخباري</span>
            </div>
            <p className="text-sm text-gray-400 leading-relaxed">
              منصة إخبارية عربية متخصصة في رصد وتحليل تطورات الذكاء الاصطناعي
              والتقنية واقتصاد المعرفة.
            </p>
          </div>

          <nav
            aria-label="روابط التذييل"
            className="flex flex-wrap items-center gap-6 text-sm text-gray-400"
          >
            <a
              href="#about"
              className="hover:text-[#C9A227] transition-colors duration-200 whitespace-nowrap"
            >
              عن المرصد
            </a>
            <a
              href="#editorial-policy"
              className="hover:text-[#C9A227] transition-colors duration-200 whitespace-nowrap"
            >
              سياسة التحرير
            </a>
            <a
              href="#privacy"
              className="hover:text-[#C9A227] transition-colors duration-200 whitespace-nowrap"
            >
              سياسة الخصوصية
            </a>
            <a
              href="#contact"
              className="hover:text-[#C9A227] transition-colors duration-200 whitespace-nowrap"
            >
              تواصل معنا
            </a>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <p className="tabular-nums">
            © {currentYear} مرصد الذكاء الإخباري. جميع الحقوق محفوظة.
          </p>
          <p>تحرير وصياغة صحفية مدعومة بتقنيات الذكاء الاصطناعي</p>
        </div>
      </div>
    </footer>
  );
}
