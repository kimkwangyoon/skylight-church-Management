'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Coins, CreditCard, BarChart3, BookOpen } from 'lucide-react';

export default function MobileNav() {
  const pathname = usePathname();

  const menuItems = [
    { name: '홈', path: '/', icon: Home },
    { name: '입력', path: '/offerings', icon: Coins },
    { name: '지출', path: '/expenses/mobile', icon: CreditCard },
    { name: '보고', path: '/reports', icon: BarChart3 },
    { name: '상담', path: '/visitations', icon: BookOpen },
  ];

  const isCurrent = (path: string) => {
    if (path === '/') {
      return pathname === '/';
    }
    // /expenses/mobile과 /expenses 모두 매칭되도록 처리
    if (path === '/expenses/mobile') {
      return pathname.startsWith('/expenses');
    }
    return pathname.startsWith(path);
  };

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 border-t border-slate-900 bg-slate-950/95 backdrop-blur-md z-50 flex justify-around items-center px-4 pb-safe shadow-[0_-10px_30px_rgba(0,0,0,0.5)] print:hidden">
      {menuItems.map((item) => {
        const active = isCurrent(item.path);
        const Icon = item.icon;
        
        return (
          <Link
            key={item.path}
            href={item.path}
            className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 transition-all duration-200 active:scale-95 ${
              active ? 'text-amber-500 font-bold' : 'text-slate-500 hover:text-slate-350'
            }`}
          >
            <Icon className={`h-5 w-5 transition-transform ${active ? 'scale-105' : ''}`} />
            <span className="text-[10px] tracking-tight">{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

