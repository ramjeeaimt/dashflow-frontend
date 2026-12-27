import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LoginForm, useAuthStore } from 'features/auth';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import { BrandGlyph } from '../../../components/BrandMark';
import { isAdminUser, isPlatformSuperAdmin } from '../../../config/roles';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading, error, clearError } = useAuthStore();
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  const handleLogin = async (email, password) => {
    try {
      await login(email, password);
      const user = useAuthStore.getState().user;
      const loginRole = user?.loginRole;
      let targetPath = '/dashboard';

      if (isPlatformSuperAdmin(user)) {
        targetPath = '/system/companies';
      } else if (loginRole === 'manager') {
        targetPath = '/dashboard';
      } else if (loginRole === 'employee') {
        targetPath = '/employee-dashboard';
      } else {
        const isAdmin = isAdminUser(user);
        const isEmployee = user?.roles?.some((r) => r.name === 'Employee');
        const isIntern = user?.roles?.some((r) => r.name === 'Interns');

        if (isAdmin) {
          targetPath = '/dashboard';
        } else if (isEmployee || isIntern) {
          targetPath = '/employee-dashboard';
        }
      }

      const postLogin = sessionStorage.getItem('dashflow.postLoginRedirect');
      if (postLogin) sessionStorage.removeItem('dashflow.postLoginRedirect');
      const from = postLogin || location.state?.from?.pathname || targetPath;
      navigate(from, { replace: true });
    } catch (err) {
      console.error('[Login] Login failed:', err);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#f6f5f8]">
      {/* Brand panel */}
      <aside className="hidden lg:flex lg:w-[48%] xl:w-[46%] relative overflow-hidden flex-col bg-[#16122a]">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 60% at 20% 10%, rgba(109,94,252,0.35), transparent 55%), radial-gradient(ellipse 70% 50% at 90% 90%, rgba(109,94,252,0.18), transparent 50%)',
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative z-10 flex flex-col h-full px-8 xl:px-10 py-6">
          <Link to="/" className="inline-flex items-center gap-2 w-fit">
            <BrandGlyph size={22} />
            <span className="font-display text-base font-semibold tracking-tight text-white">
              Dashflow
            </span>
          </Link>

          <div className="flex-1 flex flex-col justify-center py-6 max-w-md">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-foreground/70 mb-2"
            >
              Workspace
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="font-display text-2xl xl:text-[1.75rem] leading-tight font-semibold tracking-tight text-white"
            >
              Run your company from one quiet place.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="mt-2 text-xs text-white/65 leading-relaxed max-w-sm"
            >
              People, attendance, payroll and projects — organised and out of your way.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="mt-6"
            >
              <div className="w-full max-w-sm aspect-[16/10] overflow-hidden rounded-lg border border-white/10 shadow-[0_16px_40px_-16px_rgba(0,0,0,0.55)]">
                <img
                  src="/images/login-workspace.jpg"
                  alt="Calm modern executive office workspace"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>
          </div>

          <p className="relative z-10 text-xs text-white/40">
            © {new Date().getFullYear()} Dashflow
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex-1 flex flex-col min-h-screen relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              'radial-gradient(ellipse 50% 40% at 80% 0%, rgba(109,94,252,0.07), transparent 60%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 lg:px-10 pt-4">
          <Link to="/" className="lg:hidden inline-flex items-center gap-2">
            <BrandGlyph size={24} />
            <span className="font-display text-base font-semibold tracking-tight text-foreground">
              Dashflow
            </span>
          </Link>
          <p className="ml-auto text-xs text-muted-foreground">
            New here?{' '}
            <Link
              to="/company-registration"
              className="font-medium text-primary hover:text-primary/80 transition-colors"
            >
              Create workspace
            </Link>
          </p>
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-[340px]"
          >
            <div className="mb-4">
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                Sign in
              </h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Enter your work email to continue to your workspace.
              </p>
            </div>

            {location.state?.message && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-amber-200/80 bg-amber-50 px-2.5 py-2 mb-3"
              >
                <p className="text-xs text-amber-900/80 leading-snug">{location.state.message}</p>
              </div>
            )}

            <LoginForm
              onSubmit={handleLogin}
              isLoading={isLoading}
              error={error}
              clearError={clearError}
              onForgotPasswordClick={() => setIsForgotPasswordOpen(true)}
            />

            <p className="mt-4 text-[11px] text-muted-foreground">
              Protected workspace · your data stays private
            </p>
          </motion.div>
        </div>
      </main>

      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
      />
    </div>
  );
};

export default Login;
