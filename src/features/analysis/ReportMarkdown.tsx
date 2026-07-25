import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * AI生成レポートの表示。ReactMarkdownはHTMLを描画しないため、
 * 出力に指示的な文字列が混ざってもテキストとして安全に表示される。
 */
export function ReportMarkdown({ content }: { content: string }) {
  return (
    <div className="text-[15px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h2 className="mt-8 mb-3 border-b border-zinc-200 pb-2 text-lg font-bold text-zinc-900 first:mt-0">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h2 className="mt-8 mb-3 border-b border-zinc-200 pb-2 text-lg font-bold text-zinc-900 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-5 mb-2 text-base font-semibold text-zinc-900">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="mb-4 leading-7 text-zinc-800">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="mb-4 list-disc space-y-1.5 pl-5 text-zinc-800">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-zinc-800">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-zinc-900">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="mb-4 border-l-2 border-primary-600 pl-4 text-zinc-700">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-6 border-zinc-200" />,
          a: ({ children, href }) => (
            <a
              href={href}
              className="text-primary-700 underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[13px] text-zinc-800">
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="mb-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-zinc-300 px-3 py-2 text-left text-xs font-semibold text-zinc-600">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-zinc-100 px-3 py-2 text-zinc-800">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
