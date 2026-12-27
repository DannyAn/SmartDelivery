import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Search, UserPlus, X } from 'lucide-react';
import type { Member } from '../types';

export interface MemberSearchSelectProps {
  members: Member[];
  value: string;
  onChange: (memberId: string) => void;
  /** 'inline' shows an always-ready phone-call filter panel; 'combobox' renders a compact searchable dropdown */
  variant?: 'inline' | 'combobox';
  placeholder?: string;
  autoFocus?: boolean;
  /** Optional subtitle generator inside candidate rows */
  renderMeta?: (member: Member) => string;
  /** Optional custom button label inside the combobox trigger */
  triggerPrefix?: string;
  /** Optional callback when 0 results match, e.g. switch to new-caller form in QuickOrderModal */
  onNoMatchCreate?: (query: string) => void;
  /** Require explicit click/confirm visual badge when selected in inline mode */
  confirmedLabel?: string;
  /** Popover horizontal alignment in combobox mode */
  align?: 'left' | 'right';
  className?: string;
}

function normalize(str: string): string {
  return str.trim().toLowerCase();
}

function scoreMemberMatch(member: Member, q: string): number {
  if (!q) return 1;
  const phone = member.phone.toLowerCase();
  const name = member.name.toLowerCase();
  const company = (member.companyName || '').toLowerCase();
  const addr = member.address.toLowerCase();
  const zone = member.zone.toLowerCase();

  if (phone === q) return 100;
  if (phone.endsWith(q)) return 90;
  if (phone.includes(q)) return 75;
  if (name === q) return 85;
  if (name.startsWith(q)) return 70;
  if (name.includes(q)) return 60;
  if (company.includes(q)) return 55;
  if (zone.includes(q)) return 40;
  if (addr.includes(q)) return 35;
  return 0;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-xs bg-amber-200/80 px-0.5 text-[#0C1826] font-bold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function PhoneWithTailHighlight({ phone, query }: { phone: string; query: string }) {
  const q = query.trim();
  if (q && phone.toLowerCase().includes(q.toLowerCase())) {
    return (
      <span className="font-mono tabular-nums">
        <HighlightMatch text={phone} query={q} />
      </span>
    );
  }
  if (phone.length > 4) {
    return (
      <span className="font-mono tabular-nums">
        <span className="text-[#64748B]">{phone.slice(0, -4)}</span>
        <span className="font-bold text-[#0C1826]">{phone.slice(-4)}</span>
      </span>
    );
  }
  return <span className="font-mono tabular-nums">{phone}</span>;
}

export function MemberSearchSelect({
  members,
  value,
  onChange,
  variant = 'combobox',
  placeholder = '输入手机尾号（如 2345）、姓名或地址筛选',
  autoFocus = false,
  renderMeta,
  triggerPrefix = '',
  onNoMatchCreate,
  confirmedLabel = '已确认会员',
  align = 'left',
  className = '',
}: MemberSearchSelectProps) {
  const selectedMember = useMemo(() => members.find((m) => m.id === value) || null, [members, value]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(variant === 'inline' && !value);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return members;
    return members
      .map((member) => ({ member, score: scoreMemberMatch(member, q) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.member);
  }, [members, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (variant === 'inline' && !value) {
      setOpen(true);
    }
  }, [variant, value]);

  useEffect(() => {
    if (open && (autoFocus || variant === 'combobox')) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [open, autoFocus, variant]);

  // Close combobox popover on outside click
  useEffect(() => {
    if (variant !== 'combobox' || !open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [variant, open]);

  const handleConfirm = (member: Member) => {
    onChange(member.id);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex] || (filtered.length === 1 ? filtered[0] : null);
      if (target) {
        handleConfirm(target);
      }
    } else if (e.key === 'Escape') {
      if (query) {
        e.stopPropagation();
        setQuery('');
      } else if (variant === 'combobox' || selectedMember) {
        e.stopPropagation();
        setOpen(false);
      }
    }
  };

  const renderCandidateRows = () => {
    if (filtered.length === 0) {
      return (
        <div className="px-3 py-4 text-center space-y-2">
          <div className="text-xs text-[#64748B]">未找到匹配“{query}”的会员</div>
          {onNoMatchCreate && (
            <button
              type="button"
              onClick={() => onNoMatchCreate(query.trim())}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B6E8E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#08546D]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              转入陌生来电建档{/\d/.test(query) ? `（带入 ${query.trim()}）` : ''}
            </button>
          )}
        </div>
      );
    }

    return filtered.map((m, idx) => {
      const isHighlighted = idx === activeIndex;
      const isSelected = m.id === value;
      const metaText = renderMeta
        ? renderMeta(m)
        : `${m.zone} · 余票 ${m.remainingTickets} 张${m.owedBarrels > 0 ? ` · 欠桶 ${m.owedBarrels}` : ''}`;

      return (
        <button
          key={m.id}
          type="button"
          onMouseEnter={() => setActiveIndex(idx)}
          onClick={() => handleConfirm(m)}
          className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-3 transition-colors border-b last:border-b-0 border-[#E6ECF2] ${
            isHighlighted
              ? 'bg-[#EDF6F9]'
              : isSelected
              ? 'bg-[#F6F8FA]'
              : 'bg-white hover:bg-[#F2F5F8]'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-[#0C1826]">
                <HighlightMatch text={m.name} query={query} />
              </span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                  m.type === 'corporate'
                    ? 'bg-[#E6F0F5] text-[#0B6E8E]'
                    : 'bg-[#EEF2F6] text-[#475569]'
                }`}
              >
                {m.type === 'corporate' ? '企业' : '个人'}
              </span>
              {m.owedBarrels > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                  欠桶 {m.owedBarrels}
                </span>
              )}
              <span className="text-xs ml-auto sm:ml-1">
                <PhoneWithTailHighlight phone={m.phone} query={query} />
              </span>
            </div>
            <div className="text-[11px] text-[#64748B] truncate">
              <HighlightMatch text={m.address} query={query} /> · {metaText}
            </div>
          </div>
          <span
            className={`shrink-0 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
              isHighlighted
                ? 'bg-[#0B6E8E] text-white'
                : isSelected
                ? 'bg-emerald-50 text-emerald-700'
                : 'border border-[#DCE3EB] text-[#475569]'
            }`}
          >
            {isHighlighted ? '确认此人' : isSelected ? '当前已选' : '选择'}
          </span>
        </button>
      );
    });
  };

  if (variant === 'inline') {
    if (selectedMember && !open) {
      return (
        <div className={`space-y-2 ${className}`}>
          <div className="rounded-md border border-emerald-300 bg-emerald-50/60 p-3 flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="text-[11px] font-semibold text-emerald-700">{confirmedLabel}</span>
                <span className="text-xs font-bold text-[#0C1826]">{selectedMember.name}</span>
                <span className="text-xs font-mono font-semibold text-[#0B6E8E] tabular-nums">
                  {selectedMember.phone}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    selectedMember.type === 'corporate'
                      ? 'bg-[#E6F0F5] text-[#0B6E8E]'
                      : 'bg-white text-[#475569] border border-[#DCE3EB]'
                  }`}
                >
                  {selectedMember.type === 'corporate' ? '企业' : '个人'}
                </span>
              </div>
              <div className="text-xs text-[#475569]">
                地址：{selectedMember.address}（{selectedMember.zone}）
              </div>
              <div className="text-xs text-[#475569] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span>
                  余票 <span className="font-mono font-semibold text-[#0B6E8E]">{selectedMember.remainingTickets}</span> 张
                </span>
                <span>
                  余额 <span className="font-mono font-semibold text-[#0C1826]">¥{selectedMember.balance}</span>
                </span>
                {selectedMember.owedBarrels > 0 && (
                  <span className="font-medium text-amber-700">
                    历史欠桶 {selectedMember.owedBarrels} 个（将自动提醒送水工收回）
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setQuery('');
              }}
              className="shrink-0 rounded-md border border-[#DCE3EB] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0C1826] hover:bg-[#F2F5F8] whitespace-nowrap"
            >
              重选/换尾号
            </button>
          </div>
        </div>
      );
    }

    return (
      <div ref={containerRef} className={`space-y-2 ${className}`}>
        <div className="relative">
          <Search className="h-4 w-4 text-[#0B6E8E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full rounded-md border-2 border-[#0B6E8E] bg-white pl-9 pr-16 py-2.5 text-sm font-medium text-[#0C1826] placeholder:text-xs placeholder:font-normal placeholder:text-[#94A3B8] focus:outline-none shadow-xs"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="清空筛选"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#64748B] hover:bg-[#F2F5F8] hover:text-[#0C1826]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : selectedMember ? (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[11px] text-[#64748B] hover:bg-[#F2F5F8] hover:text-[#0C1826]"
            >
              返回已选
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#64748B] px-0.5">
          <span>
            {query.trim()
              ? `筛出 ${filtered.length} 位匹配会员（回车直接确认高亮项）`
              : `共 ${members.length} 位会员，输入手机尾号快速过滤并口头核对`}
          </span>
          {!query.trim() && members.length > 0 && (
            <span className="text-[#94A3B8]">↑↓ 切换 · 回车确认</span>
          )}
        </div>

        <div className="rounded-md border border-[#DCE3EB] overflow-hidden max-h-52 overflow-y-auto bg-white">
          {renderCandidateRows()}
        </div>
      </div>
    );
  }

  // Compact combobox mode
  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 rounded-md border border-[#DCE3EB] bg-white px-2.5 py-1.5 text-xs text-[#0C1826] hover:border-[#0B6E8E] focus:border-[#0B6E8E] focus:outline-none text-left"
      >
        <span className="truncate font-medium">
          {selectedMember ? (
            <>
              {triggerPrefix}
              {selectedMember.name}
              <span className="ml-1 font-mono text-[#64748B] font-normal">
                ({selectedMember.phone.slice(-4)})
              </span>
              {renderMeta ? (
                <span className="ml-1 text-[#64748B] font-normal">· {renderMeta(selectedMember)}</span>
              ) : null}
            </>
          ) : (
            <span className="text-[#94A3B8] font-normal">请选择会员（支持尾号筛选）</span>
          )}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#64748B] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } w-full min-w-[320px] max-w-[92vw] z-50 mt-1 rounded-md border border-[#DCE3EB] bg-white shadow-lg overflow-hidden`}
        >
          <div className="p-2 border-b border-[#DCE3EB] bg-[#F6F8FA]">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="w-full rounded border border-[#DCE3EB] bg-white pl-8 pr-7 py-1.5 text-xs text-[#0C1826] focus:border-[#0B6E8E] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#64748B] hover:text-[#0C1826]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#64748B] px-0.5">
              <span>{query.trim() ? `匹配 ${filtered.length} 人` : `共 ${members.length} 人 · 搜尾号/姓名/地址`}</span>
              <span>回车确认</span>
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto">{renderCandidateRows()}</div>
        </div>
      )}
    </div>
  );
}
