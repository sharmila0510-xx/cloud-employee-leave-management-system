import React, { useState, useEffect } from 'react';
import { Calendar, AlertTriangle, AlertCircle, X } from 'lucide-react';

export default function RequestModal({ isOpen, balances = [], onClose, onSubmit }) {
  const [leaveType, setLeaveType] = useState('Annual');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [calculatedDays, setCalculatedDays] = useState(0);

  // Reset state on open/close
  useEffect(() => {
    if (isOpen) {
      setLeaveType('Annual');
      setStartDate('');
      setEndDate('');
      setReason('');
      setError('');
      setCalculatedDays(0);
    }
  }, [isOpen]);

  // Dynamically calculate leave duration
  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
      setCalculatedDays(diff > 0 ? diff : 0);
    } else {
      setCalculatedDays(0);
    }
  }, [startDate, endDate]);

  if (!isOpen) return null;

  // Find active leave balance
  const activeBalance = balances.find((b) => b.leave_type === leaveType) || {
    allocated: 0,
    used: 0,
    pending: 0,
    remaining: 0
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!startDate || !endDate || !reason) {
      setError('Please fill in all fields.');
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (start > end) {
      setError('Start date cannot be after end date.');
      return;
    }

    if (start < today) {
      setError('Start date cannot be in the past.');
      return;
    }

    if (calculatedDays <= 0) {
      setError('Invalid date range selected.');
      return;
    }

    if (activeBalance.remaining < calculatedDays) {
      setError(
        `Insufficient leave balance. You requested ${calculatedDays} days, but only have ${activeBalance.remaining} days remaining.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        leaveType,
        startDate,
        endDate,
        reason
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get current date string for input 'min' attribute to prevent past dates
  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm transition-opacity duration-300">
      <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col relative animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-500" />
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
              Apply for Leave
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 text-rose-800 dark:text-rose-300 text-xs rounded-lg flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Leave Type Select */}
          <div>
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all cursor-pointer"
            >
              <option value="Annual">Annual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Casual">Casual Leave</option>
            </select>
            {/* Balance Preview Badge */}
            <div className="mt-2 text-xs flex items-center justify-between text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 p-2.5 rounded-md">
              <span>Remaining Balance:</span>
              <span className="font-bold text-zinc-900 dark:text-zinc-50">
                {activeBalance.remaining} of {activeBalance.allocated} Days
              </span>
            </div>
          </div>

          {/* Date Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                Start Date
              </label>
              <input
                type="date"
                min={todayStr}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all cursor-pointer"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                End Date
              </label>
              <input
                type="date"
                min={startDate || todayStr}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all cursor-pointer"
              />
            </div>
          </div>

          {/* Duration Summary */}
          {calculatedDays > 0 && (
            <div className={`p-2.5 rounded-lg border text-xs flex justify-between items-center ${
              calculatedDays > activeBalance.remaining
                ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/30 text-rose-800 dark:text-rose-400'
                : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
            }`}>
              <span className="flex items-center gap-1">
                {calculatedDays > activeBalance.remaining && <AlertTriangle className="h-4 w-4 shrink-0" />}
                Requested Duration:
              </span>
              <span className="font-extrabold text-sm">{calculatedDays} {calculatedDays === 1 ? 'Day' : 'Days'}</span>
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
              Reason for Leave
            </label>
            <textarea
              rows="3"
              placeholder="Provide a brief reason for your leave request..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all placeholder-zinc-500"
            ></textarea>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium rounded-lg text-sm transition-colors border border-zinc-200 dark:border-zinc-800 shadow-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || calculatedDays <= 0 || calculatedDays > activeBalance.remaining}
              className="px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg text-sm transition-colors shadow-sm"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
