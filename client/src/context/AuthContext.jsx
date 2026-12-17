import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('bl_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('bl_token'));
  const [loading, setLoading] = useState(true);

  // Verify token on initial load
  useEffect(() => {
    const checkAuth = async () => {
      const storedToken = localStorage.getItem('bl_token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.user);
            localStorage.setItem('bl_user', JSON.stringify(res.data.user));
          }
        } catch (err) {
          // Only clear session if server explicitly rejects token (401/403), not on transient network errors
          const status = err.response?.status;
          if (status === 401 || status === 403) {
            setUser(null);
            setToken(null);
            localStorage.removeItem('bl_token');
            localStorage.removeItem('bl_user');
          }
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const persistSession = (userObj, jwtToken) => {
    setUser(userObj);
    setToken(jwtToken);
    localStorage.setItem('bl_token', jwtToken);
    localStorage.setItem('bl_user', JSON.stringify(userObj));
  };

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password
      });
      if (res.data.success) {
        if (res.data.requiresOtp) {
          toast.success(res.data.message || 'Verification OTP sent to admin email.');
          return {
            success: true,
            requiresOtp: true,
            email: res.data.email
          };
        }
        persistSession(res.data.user, res.data.token);
        toast.success(`Welcome back, ${res.data.user.name}!`);
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const data = err.response?.data || {};
      const msg = data.message || err.message || 'Login failed. Please check your credentials.';
      toast.error(msg);
      return {
        success: false,
        message: msg
      };
    }
  };

  const register = async (userData) => {
    try {
      const res = await api.post('/auth/register', userData);
      if (res.data.success) {
        if (res.data.token && res.data.user) {
          persistSession(res.data.user, res.data.token);
        }
        toast.success(res.data.message || 'Account created! Welcome to Space8.');
        return {
          success: true,
          user: res.data.user
        };
      }
    } catch (err) {
      const data = err.response?.data || {};
      const msg = data.message || 'Registration failed.';
      toast.error(msg);
      return {
        success: false,
        message: msg
      };
    }
  };

  const verifyEmailOtp = async (email, otp) => {
    try {
      const res = await api.post('/auth/verify-email-otp', {
        email: email.trim(),
        otp: otp.trim()
      });
      if (res.data.success) {
        persistSession(res.data.user, res.data.token);
        toast.success(res.data.message || 'Email verified! Welcome to Space8.');
        return { success: true, user: res.data.user };
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'OTP verification failed.';
      toast.error(msg);
      return { success: false, message: msg };
    }
  };

  const resendOtp = async (email) => {
    try {
      const res = await api.post('/auth/resend-otp', { email: email.trim() });
      if (res.data.success) {
        toast.success(res.data.message || 'New verification code sent to your email!');
        return { success: true, message: res.data.message };
      }
    } catch (err) {
      const data = err.response?.data || {};
      const msg = data.message || 'Failed to resend verification code.';
      toast.error(msg);
      return {
        success: false,
        message: msg,
        retryAfter: data.retryAfter
      };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('bl_token');
    localStorage.removeItem('bl_user');
    api.post('/auth/logout').catch(() => {});
    toast.success('Logged out successfully.');
  };

  const updateProfile = async (data) => {
    try {
      const res = await api.put('/auth/profile', data);
      if (res.data.success) {
        setUser(res.data.user);
        localStorage.setItem('bl_user', JSON.stringify(res.data.user));
        toast.success('Profile updated.');
        return { success: true };
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update profile.';
      toast.error(msg);
      return { success: false, message: msg };
    }
  };

  const hasPermission = useCallback(
    (permissionKey) => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      if (user.role === 'staff') {
        if (!permissionKey) return true;
        return Array.isArray(user.permissions) && user.permissions.includes(permissionKey);
      }
      return false;
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
        isStaff: user?.role === 'staff',
        isOperationsUser: user?.role === 'admin' || user?.role === 'staff',
        hasPermission,
        login,
        register,
        verifyEmailOtp,
        resendOtp,
        logout,
        updateProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
