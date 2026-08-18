import React from 'react';
import { Calendar, Clock, CheckCircle, Users, Activity, FileText } from 'lucide-react';

export default function KPICards({ role, balances = [], requests = [], employees = [] }) {
  if (role === 'admin') {
    const totalRequests = requests.length;
    const pendingRequests = requests.filter(r => r.status === 'Pending').length;
    const approvedRequests = requests.filter(r => r.status === 'Approved').length;
    const totalEmployees = employees.length;

    const cards = [
      {
        title: 'Pending Requests',
        value: pendingRequests,
        description: 'Needs admin review',
        icon: Clock,
        iconColor: 'text-amber-500',
        borderColor: 'border-amber-200 dark:border-amber-900/30',
        bgColor: 'bg-amber-500/10',
        trend: pendingRequests > 0 ? `${pendingRequests} Action Required` : 'Clear Queue',
        trendType: pendingRequests > 0 ? 'warning' : 'success'
      },
      {
        title: 'Approved Leaves',
        value: approvedRequests,
        description: 'For current year',
        icon: CheckCircle,
        iconColor: 'text-emerald-500',
        borderColor: 'border-emerald-200 dark:border-emerald-900/30',
        bgColor: 'bg-emerald-500/10',
        trend: 'Active records',
        trendType: 'info'
      },
      {
        title: 'Total Requests',
        value: totalRequests,
        description: 'Processed history',
        icon: FileText,
        iconColor: 'text-blue-500',
        borderColor: 'border-blue-200 dark:border-blue-900/30',
        bgColor: 'bg-blue-500/10',
        trend: 'Overall applications',
        trendType: 'neutral'
      },
      {
        title: 'Total Employees',
        value: totalEmployees,
        description: 'Active staff members',
        icon: Users,
        iconColor: 'text-violet-500',
        borderColor: 'border-violet-200 dark:border-violet-900/30',
        bgColor: 'bg-violet-500/10',
        trend: 'Assigned accounts',
        trendType: 'info'
      }
    ];

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cards.map((card, idx) => (
          <div
            key={idx}
            className={`p-5 bg-white dark:bg-[#0c0c0f] border ${card.borderColor} rounded-xl shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {card.title}
                </p>
                <h3 className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50 tracking-tight mt-1">
                  {card.value}
                </h3>
              </div>
              <div className={`p-2 rounded-lg ${card.bgColor}`}>
                <card.icon className={`h-6 w-6 ${card.iconColor}`} />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{card.description}</span>
              {card.trend && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    card.trendType === 'success'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                      : card.trendType === 'warning'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
                      : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {card.trend}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Employee View - Show Balances
  // We expect balances like: [{ leave_type: 'Annual', allocated: 15, used: 0, pending: 0, remaining: 15 }, ...]
  const colorMap = {
    Annual: { text: 'text-blue-500', bg: 'bg-blue-500/10', fill: 'bg-blue-500' },
    Sick: { text: 'text-rose-500', bg: 'bg-rose-500/10', fill: 'bg-rose-500' },
    Casual: { text: 'text-amber-500', bg: 'bg-amber-500/10', fill: 'bg-amber-500' }
  };

  const getPercentage = (rem, alloc) => {
    if (!alloc) return 0;
    return Math.round((rem / alloc) * 100);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {['Annual', 'Sick', 'Casual'].map((type) => {
        const bal = balances.find((b) => b.leave_type === type) || {
          allocated: 0,
          used: 0,
          pending: 0,
          remaining: 0
        };
        const colors = colorMap[type] || { text: 'text-zinc-500', bg: 'bg-zinc-500/10', fill: 'bg-zinc-500' };
        const percent = getPercentage(bal.remaining, bal.allocated);

        return (
          <div
            key={type}
            className="p-5 bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-200"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {type} Leave Balance
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50 tracking-tight">
                    {bal.remaining}
                  </span>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    / {bal.allocated} Days
                  </span>
                </div>
              </div>
              <div className={`p-2 rounded-lg ${colors.bg}`}>
                <Calendar className={`h-6 w-6 ${colors.text}`} />
              </div>
            </div>

            {/* Sparkline Progress Bar */}
            <div className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-full h-2 mb-3 overflow-hidden">
              <div
                className={`${colors.fill} h-full rounded-full transition-all duration-500`}
                style={{ width: `${percent}%` }}
              ></div>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              <span>Used: {bal.used} d</span>
              {bal.pending > 0 && (
                <span className="text-amber-500 dark:text-amber-400 animate-pulse font-semibold">
                  Pending: {bal.pending} d
                </span>
              )}
              <span>{percent}% Left</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
