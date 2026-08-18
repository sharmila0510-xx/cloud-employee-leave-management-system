import React, { useEffect, useState } from 'react';
import {
  Bell,
  LogOut,
  Plus,
  Settings,
  Calendar,
  Users,
  CheckCircle,
  AlertCircle,
  FileText,
  User,
  Sliders,
  ChevronDown,
  Mail,
  Lock,
  Sun,
  Moon,
  Clock
} from 'lucide-react';
import ThemeToggle from './components/ThemeToggle';
import KPICards from './components/KPICards';
import LeaveTable from './components/LeaveTable';
import SidePanel from './components/SidePanel';
import RequestModal from './components/RequestModal';
import { authAPI, leavesAPI, balancesAPI, notificationsAPI, adminAPI } from './utils/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [activeTab, setActiveTab] = useState('leaves'); // 'leaves' or 'employees' (admin only)
  
  // Data states
  const [requests, setRequests] = useState([]);
  const [balances, setBalances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [notifications, setNotifications] = useState([]);
  
  // Selection / Modal UI states
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  
  // Admin balance adjustment state
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [adjustBalanceType, setAdjustBalanceType] = useState('Annual');
  const [adjustDays, setAdjustDays] = useState(15);
  const [adjustSuccess, setAdjustSuccess] = useState('');
  const [adjustError, setAdjustError] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Initialize Auth
  useEffect(() => {
    const storedUser = authAPI.getCurrentUser();
    const storedToken = localStorage.getItem('token');
    if (storedUser && storedToken) {
      setUser(storedUser);
      setToken(storedToken);
    }

    // Session expiration handler
    const handleSessionExpired = () => {
      handleLogout();
    };
    window.addEventListener('session-expired', handleSessionExpired);
    return () => window.removeEventListener('session-expired', handleSessionExpired);
  }, []);

  // Fetch Dashboard Data once authenticated
  useEffect(() => {
    if (token && user) {
      loadDashboardData();
      const interval = setInterval(loadNotifications, 30000); // Poll notifications every 30s
      return () => clearInterval(interval);
    }
  }, [token, user]);

  const loadDashboardData = async () => {
    try {
      // Load leave requests
      const reqList = await leavesAPI.getAll();
      setRequests(reqList);

      // Load specific data based on role
      if (user.role === 'admin') {
        const empList = await adminAPI.getEmployees();
        setEmployees(empList);
      } else {
        const balList = await balancesAPI.getMine();
        setBalances(balList);
      }

      loadNotifications();
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  };

  const loadNotifications = async () => {
    try {
      const notifs = await notificationsAPI.getMine();
      setNotifications(notifs);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      const data = await authAPI.login(loginEmail, loginPassword);
      setUser(data.user);
      setToken(data.token);
    } catch (err) {
      setLoginError(err.response?.data?.error || 'Invalid credentials or connection error.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    authAPI.logout();
    setUser(null);
    setToken(null);
    setRequests([]);
    setBalances([]);
    setEmployees([]);
    setNotifications([]);
    setSelectedRequest(null);
    setSelectedEmployee(null);
    setActiveTab('leaves');
  };

  const handleApplyLeave = async (leaveData) => {
    await leavesAPI.apply(leaveData);
    await loadDashboardData();
  };

  const handleReviewLeave = async (id, status, notes) => {
    await leavesAPI.review(id, status, notes);
    setSelectedRequest(null);
    await loadDashboardData();
  };

  const handleMarkNotificationRead = async (id) => {
    try {
      await notificationsAPI.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleAdjustBalance = async (e) => {
    e.preventDefault();
    setAdjustSuccess('');
    setAdjustError('');

    if (!selectedEmployee) return;

    try {
      await adminAPI.adjustBalance({
        userId: selectedEmployee.id,
        leaveType: adjustBalanceType,
        allocated: adjustDays
      });
      setAdjustSuccess('Leave balance adjusted and notification sent.');
      
      // Reload lists
      const empList = await adminAPI.getEmployees();
      setEmployees(empList);
      const updatedEmp = empList.find(e => e.id === selectedEmployee.id);
      setSelectedEmployee(updatedEmp);
    } catch (err) {
      setAdjustError(err.response?.data?.error || 'Failed to adjust balance.');
    }
  };

  // Pre-fill fields for easy evaluation
  const prefillUser = (role) => {
    if (role === 'admin') {
      setLoginEmail('admin@company.com');
      setLoginPassword('admin123');
    } else {
      setLoginEmail('employee@company.com');
      setLoginPassword('employee123');
    }
  };

  const unreadNotifications = notifications.filter((n) => !n.is_read);

  // Authentication View
  if (!token || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-zinc-50 dark:bg-[#09090b]">
        {/* Theme Toggle Top Right */}
        <div className="absolute top-6 right-6">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-md bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl p-8 relative overflow-hidden">
          {/* Accent Glow */}
          <div className="absolute -top-24 -left-24 h-48 w-48 rounded-full bg-blue-500/10 dark:bg-blue-500/5 blur-3xl"></div>
          <div className="absolute -bottom-24 -right-24 h-48 w-48 rounded-full bg-emerald-500/10 dark:bg-emerald-500/5 blur-3xl"></div>

          <div className="flex flex-col items-center mb-8 relative">
            <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl mb-4">
              <Calendar className="h-10 w-10" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 text-center">
              Leave Portal
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 text-center max-w-xs">
              Sign in to manage leave balances, requests, and reviews.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 relative">
            {loginError && (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 text-rose-800 dark:text-rose-300 text-xs rounded-lg flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-400">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-zinc-50 dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg text-sm text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-zinc-400">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-zinc-50 dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg text-sm text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium rounded-lg text-sm transition-colors shadow-md mt-6 flex justify-center items-center"
            >
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Seed User Prefills */}
          <div className="mt-8 pt-6 border-t border-zinc-200 dark:border-zinc-800 text-center relative">
            <span className="text-xs text-zinc-400 dark:text-zinc-500 font-medium">
              Demo Credentials (Click to prefill)
            </span>
            <div className="flex gap-3 justify-center mt-3">
              <button
                onClick={() => prefillUser('employee')}
                className="text-xs px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg transition-colors font-medium"
              >
                Jane Doe (Employee)
              </button>
              <button
                onClick={() => prefillUser('admin')}
                className="text-xs px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg transition-colors font-medium"
              >
                HR Admin (Admin)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard View
  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-50">
      
      {/* Header Navigation */}
      <header className="bg-white dark:bg-[#0c0c0f] border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600/10 text-blue-600 rounded-xl">
              <Calendar className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">LeaveSync</span>
            <span className="text-[10px] uppercase font-extrabold tracking-widest px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border border-zinc-200 dark:border-zinc-700">
              {user.role}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Nav Tabs for Admin */}
            {user.role === 'admin' && (
              <div className="hidden sm:flex border border-zinc-200 dark:border-zinc-800 p-0.5 bg-zinc-100 dark:bg-zinc-950 rounded-lg">
                <button
                  onClick={() => {
                    setActiveTab('leaves');
                    setSelectedEmployee(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    activeTab === 'leaves'
                      ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Leave Requests
                </button>
                <button
                  onClick={() => {
                    setActiveTab('employees');
                    setSelectedRequest(null);
                  }}
                  className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-md transition-all ${
                    activeTab === 'employees'
                      ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Employees
                </button>
              </div>
            )}

            {/* In-app Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors border border-zinc-200 dark:border-zinc-700 relative"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute top-0 right-0 h-4.5 w-4.5 bg-rose-500 text-white rounded-full flex items-center justify-center text-[9px] font-bold border border-white dark:border-zinc-950 animate-bounce">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>

              {/* Notifications Dropdown */}
              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl z-50 py-1 overflow-hidden">
                  <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 flex justify-between items-center bg-zinc-50 dark:bg-zinc-900/40">
                    <span className="text-xs font-bold">Notifications</span>
                    {unreadNotifications.length > 0 && (
                      <span className="text-[10px] text-blue-500 font-semibold">
                        {unreadNotifications.length} New
                      </span>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
                    {notifications.length > 0 ? (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => {
                            if (!notif.is_read) handleMarkNotificationRead(notif.id);
                          }}
                          className={`p-3 text-xs leading-normal cursor-pointer transition-colors ${
                            !notif.is_read
                              ? 'bg-blue-50/40 dark:bg-blue-900/10 font-medium text-zinc-900 dark:text-zinc-100'
                              : 'text-zinc-500'
                          }`}
                        >
                          <p>{notif.message}</p>
                          <span className="text-[10px] text-zinc-400 font-mono mt-1 block">
                            {new Date(notif.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-zinc-400 text-xs">
                        No notifications yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Log Out */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition-colors border border-zinc-200 dark:border-zinc-700"
              title="Log Out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Dashboard */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-6 flex flex-col">
        {/* Welcome Section */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
              Welcome back, {user.name}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              {user.department} • Member ID: {user.id}
            </p>
          </div>

          {/* Action trigger for Employee */}
          {user.role === 'employee' && (
            <button
              onClick={() => setIsRequestModalOpen(true)}
              className="flex items-center gap-1.5 self-start py-2.5 px-4 bg-[#059669] hover:bg-[#047857] text-white font-medium rounded-lg text-sm transition-colors shadow-sm"
            >
              <Plus className="h-4.5 w-4.5" />
              Apply for Leave
            </button>
          )}
        </div>

        {/* KPI Summaries Row */}
        <KPICards
          role={user.role}
          balances={balances}
          requests={requests}
          employees={employees}
        />

        {/* Tab view selectors (mobile only) */}
        {user.role === 'admin' && (
          <div className="sm:hidden grid grid-cols-2 border border-zinc-200 dark:border-zinc-800 p-0.5 bg-zinc-100 dark:bg-zinc-950 rounded-lg mb-4">
            <button
              onClick={() => {
                setActiveTab('leaves');
                setSelectedEmployee(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md text-center transition-all ${
                activeTab === 'leaves'
                  ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Requests
            </button>
            <button
              onClick={() => {
                setActiveTab('employees');
                setSelectedRequest(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md text-center transition-all ${
                activeTab === 'employees'
                  ? 'bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Employees
            </button>
          </div>
        )}

        {/* Split Dashboard Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row gap-6 relative items-stretch min-h-[500px]">
          {activeTab === 'leaves' ? (
            <>
              {/* Primary Requests Data Table */}
              <div className={`flex-1 transition-all duration-300 ${selectedRequest ? 'lg:w-2/3' : 'w-full'}`}>
                <LeaveTable
                  role={user.role}
                  requests={requests}
                  selectedId={selectedRequest?.id}
                  onSelectRow={(req) => setSelectedRequest(req)}
                />
              </div>

              {/* Sliding Investigation Side Panel */}
              {selectedRequest && (
                <div className="w-full lg:w-1/3 min-w-[340px] animate-in slide-in-from-right duration-300">
                  <SidePanel
                    role={user.role}
                    request={selectedRequest}
                    onClose={() => setSelectedRequest(null)}
                    onReview={handleReviewLeave}
                  />
                </div>
              )}
            </>
          ) : (
            // Employees List & Balance Adjuster View (Admin Only)
            <>
              {/* Employees Table List */}
              <div className={`flex-1 transition-all duration-300 ${selectedEmployee ? 'lg:w-2/3' : 'w-full'}`}>
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-full">
                  <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
                    <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-1.5">
                      <Users className="h-4.5 w-4.5 text-blue-500" />
                      Employee Directory & Leave Balance Pools
                    </h4>
                  </div>
                  <div className="overflow-x-auto min-h-[350px]">
                    <table className="w-full text-sm text-left text-zinc-500 dark:text-zinc-400">
                      <thead className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                        <tr>
                          <th className="px-6 py-4 font-semibold">Employee</th>
                          <th className="px-6 py-4 font-semibold">Department</th>
                          <th className="px-6 py-4 font-semibold text-center">Annual</th>
                          <th className="px-6 py-4 font-semibold text-center">Sick</th>
                          <th className="px-6 py-4 font-semibold text-center">Casual</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-[#0c0c0f]">
                        {employees.map((emp) => {
                          const annual = emp.balances?.find(b => b.leave_type === 'Annual') || { remaining: 0, allocated: 0 };
                          const sick = emp.balances?.find(b => b.leave_type === 'Sick') || { remaining: 0, allocated: 0 };
                          const casual = emp.balances?.find(b => b.leave_type === 'Casual') || { remaining: 0, allocated: 0 };

                          return (
                            <tr
                              key={emp.id}
                              onClick={() => {
                                setSelectedEmployee(emp);
                                setAdjustSuccess('');
                                setAdjustError('');
                                const bal = emp.balances?.find(b => b.leave_type === adjustBalanceType) || { allocated: 15 };
                                setAdjustDays(bal.allocated);
                              }}
                              className={`hover:bg-zinc-50 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors ${
                                selectedEmployee?.id === emp.id
                                  ? 'bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-100/30 dark:hover:bg-blue-900/30 border-l-4 border-l-blue-500'
                                  : ''
                              }`}
                            >
                              <td className="px-6 py-4">
                                <p className="font-bold text-zinc-950 dark:text-zinc-50">{emp.name}</p>
                                <p className="text-xs text-zinc-400 font-mono mt-0.5">{emp.email}</p>
                              </td>
                              <td className="px-6 py-4 text-zinc-600 dark:text-zinc-300 font-semibold">
                                {emp.department || 'General'}
                              </td>
                              <td className="px-6 py-4 text-center font-bold text-blue-600 dark:text-blue-400">
                                {annual.remaining} <span className="text-zinc-400 font-normal">/ {annual.allocated}</span>
                              </td>
                              <td className="px-6 py-4 text-center font-bold text-rose-600 dark:text-rose-400">
                                {sick.remaining} <span className="text-zinc-400 font-normal">/ {sick.allocated}</span>
                              </td>
                              <td className="px-6 py-4 text-center font-bold text-amber-600 dark:text-amber-400">
                                {casual.remaining} <span className="text-zinc-400 font-normal">/ {casual.allocated}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Balance Adjuster Panel */}
              {selectedEmployee && (
                <div className="w-full lg:w-1/3 min-w-[340px] animate-in slide-in-from-right duration-300">
                  <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xl flex flex-col p-5 space-y-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
                          Manage Allocations
                        </h4>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Adjust pools for {selectedEmployee.name}
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedEmployee(null)}
                        className="p-1 rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition-colors"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <form onSubmit={handleAdjustBalance} className="space-y-4">
                      {adjustSuccess && (
                        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-emerald-800 dark:text-emerald-300 text-xs rounded-lg flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 shrink-0" />
                          <span>{adjustSuccess}</span>
                        </div>
                      )}
                      {adjustError && (
                        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/30 text-rose-800 dark:text-rose-300 text-xs rounded-lg flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{adjustError}</span>
                        </div>
                      )}

                      <div>
                        <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                          Leave Type
                        </label>
                        <select
                          value={adjustBalanceType}
                          onChange={(e) => {
                            setAdjustBalanceType(e.target.value);
                            const bal = selectedEmployee.balances?.find(b => b.leave_type === e.target.value) || { allocated: 15 };
                            setAdjustDays(bal.allocated);
                            setAdjustSuccess('');
                            setAdjustError('');
                          }}
                          className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all cursor-pointer"
                        >
                          <option value="Annual">Annual</option>
                          <option value="Sick">Sick</option>
                          <option value="Casual">Casual</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 block">
                          Allocated Days Pool
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={adjustDays}
                          onChange={(e) => setAdjustDays(e.target.value)}
                          required
                          className="w-full bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-zinc-900 dark:text-zinc-100 transition-all"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition-colors shadow-md flex justify-center items-center gap-1.5"
                      >
                        <Sliders className="h-4 w-4" />
                        Apply Adjustment
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Employee New Leave Dialog */}
      <RequestModal
        isOpen={isRequestModalOpen}
        balances={balances}
        onClose={() => setIsRequestModalOpen(false)}
        onSubmit={handleApplyLeave}
      />
    </div>
  );
}
