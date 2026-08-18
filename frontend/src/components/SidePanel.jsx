import React, { useState } from 'react';
import { X, Calendar, User, FileText, CheckCircle, AlertOctagon, HelpCircle, CornerDownRight } from 'lucide-react';

export default function SidePanel({ role, request, onClose, onReview }) {
  const [adminNotes, setAdminNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!request) return null;

  const handleAction = async (status) => {
    setIsSubmitting(true);
    try {
      await onReview(request.id, status, adminNotes);
      setAdminNotes('');
    } catch (err) {
      console.error('Failed to update request:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculateDays = (start, end) => {
    const s = new Date(start);
    const e = new Date(end);
    const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return diff > 0 ? diff : 0;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatSimpleDate = (dateStr) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const days = calculateDays(request.start_date, request.end_date);

  return (
    <div className="h-full bg-white dark:bg-[#0c0c0f] border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-xl">
      {/* Header */}
      <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
        <div>
          <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            Request Details
          </h4>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
            ID: {request.id}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Info Grid */}
        <div className="space-y-4">
          {/* Employee Name (Admin Only) */}
          {role === 'admin' && (
            <div className="flex gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 self-start">
                <User className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Employee
                </span>
                <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {request.employee_name}
                </p>
              </div>
            </div>
          )}

          {/* Leave Type */}
          <div className="flex gap-3">
            <div className="p-2 rounded-lg bg-violet-500/10 text-violet-500 self-start">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Leave Type
              </span>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    request.leave_type === 'Annual'
                      ? 'bg-blue-500'
                      : request.leave_type === 'Sick'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                  }`}
                ></span>
                {request.leave_type} Leave
              </p>
            </div>
          </div>

          {/* Dates */}
          <div className="flex gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 self-start">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Duration
              </span>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {days} {days === 1 ? 'Day' : 'Days'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {formatSimpleDate(request.start_date)} to {formatSimpleDate(request.end_date)}
              </p>
            </div>
          </div>

          {/* Reason */}
          <div className="flex gap-3">
            <div className="p-2 rounded-lg bg-orange-500/10 text-orange-500 self-start">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Reason for Leave
              </span>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1 leading-relaxed bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-lg border border-zinc-100 dark:border-zinc-800">
                {request.reason}
              </p>
            </div>
          </div>
        </div>

        {/* Audit timestamps */}
        <div className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono space-y-1">
          <p>Applied on: {formatDate(request.applied_at)}</p>
        </div>

        {/* Processed Details or Admin Input */}
        {request.status !== 'Pending' ? (
          <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2">
              {request.status === 'Approved' ? (
                <CheckCircle className="h-5 w-5 text-emerald-500" />
              ) : (
                <AlertOctagon className="h-5 w-5 text-rose-500" />
              )}
              <h5 className="text-sm font-bold text-zinc-900 dark:text-zinc-200">
                Request {request.status}
              </h5>
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1">
              <p>Reviewed by: {request.reviewed_by || 'Admin'}</p>
              <p>Reviewed on: {formatDate(request.reviewed_at)}</p>
              {request.admin_notes && (
                <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                  <span className="font-semibold block uppercase tracking-wider text-[10px] text-zinc-400 mb-1">
                    Admin Notes:
                  </span>
                  <p className="italic text-zinc-600 dark:text-zinc-300">
                    "{request.admin_notes}"
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          role === 'admin' && (
            <div className="border-t border-zinc-200 dark:border-zinc-800 pt-5 space-y-4">
              <h5 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Process Request
              </h5>
              <div>
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                  Reviewer Notes (Optional)
                </label>
                <textarea
                  rows="3"
                  placeholder="Enter reason for approval/rejection or instructions..."
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all placeholder-zinc-500"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleAction('Rejected')}
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-colors shadow-sm text-center"
                >
                  {isSubmitting ? 'Processing...' : 'Reject Request'}
                </button>
                <button
                  onClick={() => handleAction('Approved')}
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-colors shadow-sm text-center"
                >
                  {isSubmitting ? 'Processing...' : 'Approve Request'}
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
