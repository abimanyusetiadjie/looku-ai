"use client";

import React from "react";

interface ChatMarkdownProps {
  content: string;
  isStreaming?: boolean;
}

/**
 * Lightweight, zero-dependency, XSS-safe Editorial Markdown renderer for Look.u AI Stylist.
 * Supports headings (## / ###), bold (**), italic (*), inline code (`), bullet & numbered lists,
 * blockquotes (>), and clean paragraph rhythm — matching Claude / ChatGPT / Gemini readability.
 */
function renderInline(text: string, depth = 0): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Tokenize **bold** (allowing nested *italic* inside!), *italic* (strict CommonMark boundaries), and `code`
  const tokenRe = /(\*\*(?:(?!\*\*).)+?\*\*|\*(?!\s)[^*\n]+?(?<!\s)\*|`[^`\n]+?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const inner = token.slice(2, -2);
      nodes.push(
        <strong key={`b_${depth}_${keyIdx++}`} className="font-semibold text-[#181A18]">
          {depth < 2 ? renderInline(inner, depth + 1) : inner}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`i_${depth}_${keyIdx++}`} className="italic text-[#2B2620]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`c_${depth}_${keyIdx++}`}
          className="px-1.5 py-0.5 bg-[#F4F0E8] border border-[#E5DDD0] font-mono text-[11.5px] text-[#181A18]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export default function ChatMarkdown({ content, isStreaming = false }: ChatMarkdownProps) {
  const rawLines = String(content || "")
    .replace(/\r\n/g, "\n")
    .split("\n");

  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr_${blockKey++}`} className="my-2.5 border-[#E8DFD1]" />);
      i++;
      continue;
    }

    // Heading (## or ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      blocks.push(
        <div
          key={`h_${blockKey++}`}
          className={
            level <= 2
              ? "font-serif text-[16px] sm:text-[17px] font-medium text-[#181A18] pt-1.5 pb-0.5 tracking-[-0.01em]"
              : "text-[12px] font-semibold uppercase tracking-[0.12em] text-[#BA5D38] pt-1.5 pb-0.5"
          }
        >
          {renderInline(headingText)}
        </div>
      );
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith(">")) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={`q_${blockKey++}`}
          className="border-l-2 border-[#BA5D38] bg-[#FAF8F4] px-3.5 py-2 text-[12.5px] sm:text-[13px] text-[#4A453E] leading-relaxed"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered list (- or *)
    if (/^[-*•]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < rawLines.length && /^[-*•]\s+/.test(rawLines[i].trim())) {
        listItems.push(rawLines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul_${blockKey++}`} className="space-y-1.5 pl-1">
          {listItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-[13px] sm:text-[14px] text-[#2B2620] leading-[1.65]">
              <span className="mt-[9px] w-1.5 h-1.5 rounded-full bg-[#BA5D38] shrink-0" aria-hidden="true" />
              <span className="flex-1">{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: Array<{ num: string; text: string }> = [];
      while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i].trim())) {
        const m = rawLines[i].trim().match(/^(\d+)\.\s+(.+)$/);
        if (m) listItems.push({ num: m[1], text: m[2] });
        i++;
      }
      blocks.push(
        <ol key={`ol_${blockKey++}`} className="space-y-1.5 pl-0.5">
          {listItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-[13px] sm:text-[14px] text-[#2B2620] leading-[1.65]">
              <span className="font-mono text-[11px] font-semibold text-[#BA5D38] mt-[3px] min-w-[16px] shrink-0">
                {item.num}.
              </span>
              <span className="flex-1">{renderInline(item.text)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph (group consecutive plain lines until blank or block starter)
    const paraLines: string[] = [];
    while (
      i < rawLines.length &&
      rawLines[i].trim() !== "" &&
      !/^(#{1,3}\s+|[-*•]\s+|\d+\.\s+|>\s?|---+$)/.test(rawLines[i].trim())
    ) {
      paraLines.push(rawLines[i].trim());
      i++;
    }
    blocks.push(
      <p
        key={`p_${blockKey++}`}
        className="text-[13px] sm:text-[14px] text-[#22201E] leading-[1.7] tracking-[-0.005em]"
      >
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return (
    <div className="space-y-2.5 break-words">
      {blocks}
      {isStreaming && (
        <span
          aria-hidden="true"
          className="inline-block w-[7px] h-[15px] bg-[#BA5D38] align-middle ml-0.5 animate-pulse"
        />
      )}
    </div>
  );
}
