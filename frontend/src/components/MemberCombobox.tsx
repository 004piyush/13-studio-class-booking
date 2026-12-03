import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { MemberResponse } from '../types/api';
import { MembershipStatusBadge } from './StatusBadge';

interface MemberComboboxProps {
  members: MemberResponse[];
  selectedId: string;
  onSelect: (id: string) => void;
  placeholder?: string;
}

export function MemberCombobox({
  members,
  selectedId,
  onSelect,
  placeholder = 'Search and select a member...',
}: MemberComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedMember = useMemo(
    () => members.find((m) => String(m.id) === selectedId) ?? null,
    [members, selectedId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  }, [members, query]);

  useEffect(() => {
    if (!selectedId) {
      setQuery('');
    }
  }, [selectedId]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filtered.length, open]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectMember = (member: MemberResponse) => {
    onSelect(String(member.id));
    setQuery(member.name);
    setOpen(false);
  };

  const handleClear = () => {
    onSelect('');
    setQuery('');
    setOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) {
        handleSelectMember(target);
      }
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  const displayValue = selectedMember && !open ? selectedMember.name : query;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={displayValue}
          onFocus={() => {
            if (selectedMember) {
              setQuery('');
            }
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (selectedId) onSelect('');
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={members.length === 0 ? 'No matching eligible members' : placeholder}
          className="w-full pl-8 pr-14 py-2 text-sm bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:ring-2 focus:ring-[#C2593F]/20 focus:border-[#C2593F]"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {(selectedId || query) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected member"
              className="p-1 rounded text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label="Toggle member list"
            className="p-1 rounded text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto bg-white dark:bg-[#1C1917] border border-[#E7E5E4] dark:border-[#292524] rounded-md shadow-lg divide-y divide-[#E7E5E4] dark:divide-[#292524]"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-3 text-xs text-[#57534E] dark:text-[#A8A29E] text-center">
              No matching eligible members
            </li>
          ) : (
            filtered.map((member, index) => {
              const isHighlighted = index === activeIndex;
              const isSelected = String(member.id) === selectedId;
              return (
                <li
                  key={member.id}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectMember(member);
                  }}
                  className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-xs ${
                    isHighlighted
                      ? 'bg-[#FDF3F0] dark:bg-[#2E1A15]'
                      : 'hover:bg-[#F5F2EB] dark:hover:bg-[#24201E]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#1C1917] dark:text-[#F5F5F4] truncate">
                      {member.name}
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A8A29E] truncate tabular-nums">
                      {member.email} · exp {member.membershipExpiryDate}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <MembershipStatusBadge status={member.membershipStatus} />
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
