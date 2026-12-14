import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuthStore } from '../../stores/authStore';
import { clearSensitiveSessionData, discardQueueItems, getQueueItemsForOtherIdentity } from '../../lib/sessionCleanup';
import { processQueue } from '../../lib/syncQueue';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

interface LoginResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    branchId: string;
    roles: string[];
  };
  accessToken: string;
  refreshToken: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const { setAuth, setLoading } = useAuthStore();
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setError('');
    setLoading(true);
    try {
      const response = await api.post<LoginResponse>('/auth/login', data);
      const { user, accessToken, refreshToken } = response.data;

      const mismatchedQueue = await getQueueItemsForOtherIdentity(user);
      if (mismatchedQueue.length > 0) {
        const discard = window.confirm(
          `${mismatchedQueue.length} offline item${mismatchedQueue.length === 1 ? '' : 's'} belong to a different or unknown account/branch. They cannot be synced as ${user.fullName}. Discard them to continue? Cancel to keep them and sign in as their original account.`,
        );
        if (!discard) {
          setError('Sign-in cancelled. The offline items are still saved for their original account.');
          return;
        }
        await discardQueueItems(mismatchedQueue);
      }

      await clearSensitiveSessionData();
      setAuth(user, accessToken, refreshToken);
      void processQueue().catch((syncError) => {
        console.error('Failed to resume offline sync after login', syncError);
      });
      const isAdmin = user.roles.some((role) =>
        ['owner', 'manager', 'admin'].includes(role.toLowerCase()),
      );
      navigate(isAdmin ? '/dashboard' : '/live-dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-primary-600 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4">
            <img src="/el-buen-logo.png" alt="El Buen Spa" className="mx-auto h-auto w-56 max-w-full" />
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <p className="text-neutral-500">Sign in to your Spa POS account</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg" role="alert">
                {error}
              </div>
            )}
            <Input
              label="Email"
              type="email"
              placeholder="admin@spa.com"
              error={errors.email?.message}
              {...register('email')}
              autoComplete="email"
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
              autoComplete="current-password"
            />
            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign in
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-neutral-500">
            Demo: admin@spa.com / password123
          </p>
        </CardContent>
      </Card>
    </div>
  );
}