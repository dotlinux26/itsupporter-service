import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content?: string | null;
  className?: string;
  variant?: 'default' | 'document';
  openLinksInNewTab?: boolean;
}

export function MarkdownRenderer({ content, className = '', variant = 'default', openLinksInNewTab = false }: MarkdownRendererProps) {
  if (!content || !content.trim()) {
    return null;
  }

  const isDocument = variant === 'document';

  return (
    <div className={`markdown-content text-slate-700 leading-relaxed ${isDocument ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...props }) => (
            <h1 className={isDocument
              ? 'mt-0 mb-6 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl'
              : 'text-base sm:text-lg font-bold text-slate-900 mt-3 mb-1.5 first:mt-0'} {...props} />
          ),
          h2: ({ node, ...props }) => (
            <h2 className={isDocument
              ? 'mt-10 mb-4 border-b border-slate-200 pb-2 text-2xl font-bold tracking-tight text-slate-900 first:mt-0 sm:text-3xl'
              : 'text-sm sm:text-base font-bold text-slate-900 mt-2.5 mb-1 first:mt-0'} {...props} />
          ),
          h3: ({ node, ...props }) => (
            <h3 className={isDocument
              ? 'mt-7 mb-3 text-lg font-bold text-slate-900 sm:text-xl'
              : 'text-xs sm:text-sm font-bold text-slate-900 mt-2 mb-1 first:mt-0'} {...props} />
          ),
          p: ({ node, ...props }) => (
            <p className={isDocument ? 'mb-5 text-base leading-8 text-slate-600 last:mb-0 sm:text-lg' : 'mb-2 last:mb-0 leading-relaxed'} {...props} />
          ),
          ul: ({ node, ...props }) => (
            <ul className={isDocument
              ? 'my-5 list-disc space-y-2 pl-6 text-base leading-7 text-slate-600 sm:text-lg'
              : 'list-disc list-inside space-y-1 my-1.5 ml-1 text-slate-700'} {...props} />
          ),
          ol: ({ node, ...props }) => (
            <ol className={isDocument
              ? 'my-5 list-decimal space-y-2 pl-6 text-base leading-7 text-slate-600 sm:text-lg'
              : 'list-decimal list-inside space-y-1 my-1.5 ml-1 text-slate-700'} {...props} />
          ),
          li: ({ node, ...props }) => (
            <li className={isDocument ? 'pl-1 text-slate-600 marker:text-orange-500' : 'text-slate-700'} {...props} />
          ),
          strong: ({ node, ...props }) => (
            <strong className="font-bold text-slate-900" {...props} />
          ),
          em: ({ node, ...props }) => (
            <em className="italic text-slate-600" {...props} />
          ),
          blockquote: ({ node, ...props }) => (
            <blockquote className={isDocument
              ? 'my-6 rounded-r-xl border-l-4 border-orange-500 bg-orange-50/70 px-5 py-4 text-slate-700 italic'
              : 'border-l-3 border-orange-500 pl-3 py-1 my-2 text-slate-600 italic bg-orange-50/50 rounded-r'} {...props} />
          ),
          code: ({ node, className, children, ...props }) => (
            <code className="bg-slate-100 text-orange-700 px-1.5 py-0.5 rounded font-mono text-[11px]" {...props}>
              {children}
            </code>
          ),
          img: ({ node, ...props }) => (
            <img className={`max-w-full h-auto rounded-xl border border-slate-200 ${isDocument ? 'my-8 shadow-lg' : 'my-3 shadow-md'}`} loading="lazy" alt={props.alt || 'Hình ảnh'} {...props} />
          ),
          a: ({ node, href, children, ...props }) => {
            const safeHref = href && !/^\s*(javascript|data|vbscript):/i.test(href) ? href : '#';
            const isExternal = safeHref.startsWith('http') || safeHref.startsWith('//');
            const newTab = isExternal || (openLinksInNewTab && !safeHref.startsWith('#'));
            return (
              <a
                href={safeHref}
                target={newTab ? '_blank' : undefined}
                rel={newTab ? 'noopener noreferrer' : undefined}
                className="text-orange-600 hover:text-orange-700 underline font-medium"
                {...props}
              >
                {children}
              </a>
            );
          },
          table: ({ node, ...props }) => (
            isDocument ? (
              <div className="my-6 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-sm" {...props} />
              </div>
            ) : <table {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className={isDocument ? 'border-b border-slate-200 bg-slate-50 px-4 py-3 font-bold text-slate-900' : undefined} {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className={isDocument ? 'border-b border-slate-100 px-4 py-3 align-top text-slate-600 last:border-b-0' : undefined} {...props} />
          ),
          hr: ({ node, ...props }) => (
            <hr className={isDocument ? 'my-8 border-slate-200' : undefined} {...props} />
          ),
        }}

      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
