import React, { useState } from 'react';
import { motion } from 'framer-motion';
import PagePopup from "./Popups";
import { Cookie } from 'js-cookie';
import { Link } from 'react-router-dom';
import ForgotPasswordPopup from './forgotpassword';

const LoginPage = () => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  // OTP States
  const [showOtpPopup, setShowOtpPopup] = useState(false);
  const [otp, setOtp] = useState('');
  const [tempUserData, setTempUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // forgot password
  const [showForgot, setShowForgot] = useState(false);
  
  // Popup States
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'info',
    title: '',
    message: ''
  });

  const showPopup = (type, title, message) => {
    setPopup({ isOpen: true, type, title, message });
  };

  const closePopup = () => {
    setPopup({ ...popup, isOpen: false });
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleGoogleLogin = async () => {
    try {
      window.location.href = `${process.env.REACT_APP_BACKEND_CONNECTION}/auth/google`;
    } catch (err) {
      console.error(err);
      showPopup('error', 'Login Failed', 'Unable to connect to Google authentication service.');
    }
  };

  // Handle Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_CONNECTION}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password
        })
      });

      const data = await res.json();

      if (data.success) {
        // Store token if provided
        if (data.token) {
          localStorage.setItem('authToken', data.token);
        }
        showPopup('success', 'Login Successful', 'Welcome back! Redirecting to homepage...');
        setTimeout(() => {
          window.location.href = '/';
        }, 1500);
      } else {
        showPopup('error', 'Login Failed', data.message || 'Invalid email or password.');
      }
    } catch (err) {
      console.error('Login error:', err);
      showPopup('error', 'Connection Error', 'Unable to connect to the server. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Signup - Send OTP
  const handleSignup = async (e) => {
    e.preventDefault();

    // Validate passwords match
    if (formData.password !== formData.confirmPassword) {
      showPopup('error', 'Password Mismatch', 'Passwords do not match. Please try again.');
      return;
    }

    // Validate password strength
    if (formData.password.length < 8) {
      showPopup('warning', 'Weak Password', 'Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    setTempUserData(formData);

    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_CONNECTION}/api/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email })
      });

      const data = await res.json();

      if (data.success) {
        setShowOtpPopup(true);
      } else {
        showPopup('error', 'Failed to Send OTP', data.message || 'Unable to send verification code.');
      }
    } catch (err) {
      console.error('OTP send error:', err);
      showPopup('error', 'Connection Error', 'Unable to send OTP. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  // Main form submit handler
  const handleSubmit = (e) => {
    if (isSignUp) {
      handleSignup(e);
    } else {
      handleLogin(e);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 4) {
      showPopup('warning', 'Invalid OTP', 'Please enter a valid OTP code.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_CONNECTION}/api/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: tempUserData.email,
          otp,
          userData: tempUserData
        })
      });

      const data = await res.json();

      if (data.success) {
        // Save JWT token for session
        if (data.token) {
          localStorage.setItem('authToken', data.token);
        }

        setShowOtpPopup(false);
        showPopup('success', 'Account Created', data.message);

        setTimeout(() => {
          window.location.href = '/';
        }, 1000);
      } else {
        showPopup('error', 'Verification Failed', data.message || 'Invalid OTP. Please try again.');
      }
    } catch (err) {
      console.error('OTP verification error:', err);
      showPopup('error', 'Verification Error', 'Unable to verify OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };


  // Resend OTP
  const handleResendOtp = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${process.env.REACT_APP_BACKEND_CONNECTION}/api/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: tempUserData.email })
      });

      const data = await res.json();

      if (data.success) {
        setOtp('');
        showPopup('success', 'OTP Resent', 'A new verification code has been sent to your email.');
      } else {
        showPopup('error', 'Failed to Resend', data.message || 'Unable to resend OTP.');
      }
    } catch (err) {
      console.error('Resend OTP error:', err);
      showPopup('error', 'Connection Error', 'Unable to resend OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.6, ease: "easeOut" }
    }
  };

  const formVariants = {
    hidden: { opacity: 0, x: isSignUp ? 50 : -50 },
    visible: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.5, ease: "easeOut" }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 pt-20 md:pt-24 lg:pt-28"
         style={{
           background: "linear-gradient(135deg, #faf7f2 0%, #f5f1ea 25%, #f0ebe2 50%, #ebe5da 75%, #e6e0d2 100%)"
         }}>
      
      {/* Popup Component */}
      <PagePopup
        isOpen={popup.isOpen}
        onClose={closePopup}
        type={popup.type}
        title={popup.title}
        message={popup.message}
      />

      {/* Background Decorations */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 rounded-full bg-gradient-to-r from-yellow-200/20 to-amber-200/20 blur-3xl"></div>
        <div className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-gradient-to-r from-orange-200/20 to-yellow-200/20 blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-amber-100/10 to-yellow-100/10 blur-3xl"></div>
      </div>

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-4xl mx-auto relative z-10"
      >
        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden border border-white/50 mt-4 mb-8">
          <div className="flex flex-col lg:flex-row min-h-[600px]">
            
            {/* Left Side - Branding */}
            <div className="lg:w-1/2 bg-gradient-to-br from-[#c7933d] to-[#a67c3a] p-6 md:p-8 lg:p-12 flex flex-col justify-center relative overflow-hidden min-h-[300px] lg:min-h-[600px]">
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-10 left-10 w-32 h-32 rounded-full border-2 border-white"></div>
                <div className="absolute bottom-20 right-10 w-24 h-24 rounded-full border-2 border-white"></div>
                <div className="absolute top-1/2 right-20 w-16 h-16 rounded-full border border-white"></div>
              </div>
              
              <div className="relative z-10 text-white">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.6 }}
                >
                  <div className="mb-8">
                    <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mb-6 backdrop-blur-sm">
                      <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                      </svg>
                    </div>
                    <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4 leading-tight">
                      Welcome to<br />
                      <span className="text-yellow-200">Milk Dairy</span>
                    </h1>
                    <p className="text-lg md:text-xl text-white/90 leading-relaxed">
                      Join our premium dairy community and discover the finest quality products delivered fresh to your doorstep.
                    </p>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-6 h-6 rounded-full bg-yellow-200 flex items-center justify-center">
                        <svg className="w-3 h-3 text-[#c7933d]" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                      </div>
                      <span className="text-white/90">Premium Quality Products</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-6 h-6 rounded-full bg-yellow-200 flex items-center justify-center">
                        <svg className="w-3 h-3 text-[#c7933d]" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                      </div>
                      <span className="text-white/90">Fast & Fresh Delivery</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-6 h-6 rounded-full bg-yellow-200 flex items-center justify-center">
                        <svg className="w-3 h-3 text-[#c7933d]" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                      </div>
                      <span className="text-white/90">Exclusive Member Benefits</span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Right Side - Forms */}
            <div className="lg:w-1/2 p-6 md:p-8 lg:p-12 flex flex-col justify-center min-h-[400px] lg:min-h-[600px]">
              <motion.div
                key={isSignUp ? 'signup' : 'login'}
                variants={formVariants}
                initial="hidden"
                animate="visible"
              >
                {/* Form Header */}
                <div className="text-center mb-6 lg:mb-8">
                  <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
                    {isSignUp ? 'Create Account' : 'Welcome Back'}
                  </h2>
                  <p className="text-sm md:text-base text-gray-600">
                    {isSignUp 
                      ? 'Join us today and start your premium dairy journey' 
                      : 'Sign in to access your account and continue your dairy experience'
                    }
                  </p>
                </div>

                {/* Social Login */}
                <button
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center space-x-3 py-3 px-4 rounded-xl border-2 border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 transition-all duration-200 mb-4 lg:mb-6 group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  <span className="font-medium text-gray-700 group-hover:text-gray-800">
                    Continue with Google
                  </span>
                </button>

                {/* Divider */}
                <div className="flex items-center mb-4 lg:mb-6">
                  <div className="flex-1 border-t border-gray-200"></div>
                  <span className="px-4 text-sm text-gray-500">Or {isSignUp ? 'sign up' : 'sign in'} with email</span>
                  <div className="flex-1 border-t border-gray-200"></div>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4 lg:space-y-5">
                  {/* Name Fields for Sign Up */}
                  {isSignUp && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-4">
                      <div>
                        <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1 lg:mb-2">First Name</label>
                        <input
                          type="text"
                          name="firstName"
                          value={formData.firstName}
                          onChange={handleInputChange}
                          className="w-full px-3 md:px-4 py-2 md:py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent bg-gray-50/50 backdrop-blur-sm transition-all duration-200 text-sm md:text-base"
                          placeholder="John"
                          required={isSignUp}
                          disabled={isLoading}
                        />
                      </div>
                      <div>
                        <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1 lg:mb-2">Last Name</label>
                        <input
                          type="text"
                          name="lastName"
                          value={formData.lastName}
                          onChange={handleInputChange}
                          className="w-full px-3 md:px-4 py-2 md:py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent bg-gray-50/50 backdrop-blur-sm transition-all duration-200 text-sm md:text-base"
                          placeholder="Doe"
                          required={isSignUp}
                          disabled={isLoading}
                        />
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  <div>
                    <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1 lg:mb-2">Email Address</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full px-3 md:px-4 py-2 md:py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent bg-gray-50/50 backdrop-blur-sm transition-all duration-200 text-sm md:text-base"
                      placeholder="Enter your email"
                      required
                      disabled={isLoading}
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1 lg:mb-2">Password</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        value={formData.password}
                        onChange={handleInputChange}
                        className="w-full px-3 md:px-4 py-2 md:py-3 pr-10 md:pr-12 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent bg-gray-50/50 backdrop-blur-sm transition-all duration-200 text-sm md:text-base"
                        placeholder="Enter your password"
                        required
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 md:right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                        disabled={isLoading}
                      >
                        {showPassword ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password for Sign Up */}
                  {isSignUp && (
                    <div>
                      <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1 lg:mb-2">Confirm Password</label>
                      <input
                        type="password"
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleInputChange}
                        className="w-full px-3 md:px-4 py-2 md:py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent bg-gray-50/50 backdrop-blur-sm transition-all duration-200 text-sm md:text-base"
                        placeholder="Confirm your password"
                        required={isSignUp}
                        disabled={isLoading}
                      />
                    </div>
                  )}

                  {/* Remember Me & Forgot Password */}
                  {!isSignUp && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="remember"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 text-[#c7933d] border-gray-300 rounded focus:ring-[#c7933d] focus:ring-2"
                          disabled={isLoading}
                        />
                        <label htmlFor="remember" className="ml-2 text-xs md:text-sm text-gray-600">
                          Remember me
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowForgot(true)}
                        className="text-xs md:text-sm text-[#c7933d] hover:text-[#a67c3a] font-medium transition-colors"
                        disabled={isLoading}
                      >
                        Forgot Password?
                      </button>

                        {/* Forgot Password Popup */}
                        <ForgotPasswordPopup
                          show={showForgot}
                          onClose={() => setShowForgot(false)}
                        />

                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 md:py-3 px-4 rounded-xl bg-gradient-to-r from-[#c7933d] to-[#a67c3a] text-white font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 text-sm md:text-base disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center"
                  >
                    {isLoading ? (
                      <>
                        <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Processing...
                      </>
                    ) : (
                      <>{isSignUp ? 'Create Account' : 'Sign In'}</>
                    )}
                  </button>
                </form>

                {/* Toggle Form */}
                <div className="text-center mt-6 lg:mt-8 pt-4 lg:pt-6 border-t border-gray-100">
                  <p className="text-sm md:text-base text-gray-600">
                    {isSignUp ? 'Already have an account?' : "Don't have an account?"}
                    <button
                      onClick={() => {
                        setIsSignUp(!isSignUp);
                        setFormData({
                          email: '',
                          password: '',
                          confirmPassword: '',
                          firstName: '',
                          lastName: ''
                        });
                      }}
                      className="ml-2 text-[#c7933d] hover:text-[#a67c3a] font-medium transition-colors"
                      disabled={isLoading}
                    >
                      {isSignUp ? 'Sign In' : 'Sign Up'}
                    </button>
                  </p>
                </div>

                {/* Additional Links */}
                {!isSignUp && (
                  <div className="mt-4 lg:mt-6 text-center space-y-2">
                    <span className="mx-auto text-xs md:text-sm text-gray-500 mr-2">
                      Need help signing in?  
                    </span>
                    
                    <a href='/contactsupport' className="mx-auto text-xs md:text-sm text-[#c7933d] hover:text-[#a67c3a] transition-colors">
                      Contact Support
                    </a>
                  </div>
                )}

                {/* Terms for Sign Up */}
                {isSignUp && (
                  <div className="mt-4 lg:mt-6 text-center">
                    <p className="text-xs text-gray-500">
                      By creating an account, you agree to our{' '}
                      <a href="/termsofservice" className="text-[#c7933d] hover:text-[#a67c3a] transition-colors">
                        Terms of Service
                      </a>{' '}
                      and{' '}
                      <a href="/privacypolicy" className="text-[#c7933d] hover:text-[#a67c3a] transition-colors">
                        Privacy Policy
                      </a>
                    </p>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* OTP Verification Popup */}
      {showOtpPopup && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#c7933d] to-[#a67c3a] px-6 py-5 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-1">
                                    Verify OTP
                  </h2>
                  <p className="text-sm">Enter the verification code sent to your email.</p>
                </div>
                <button
                  onClick={() => setShowOtpPopup(false)}
                  className="text-white hover:text-gray-200 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-6">
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter OTP"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#c7933d] focus:border-transparent text-sm md:text-base mb-4"
              />

              <button
                onClick={handleVerifyOtp}
                disabled={isLoading}
                className="w-full py-2.5 md:py-3 rounded-xl bg-gradient-to-r from-[#c7933d] to-[#a67c3a] text-white font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center mb-3"
              >
                {isLoading ? (
                  <svg className="animate-spin h-5 w-5 mr-3" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  'Verify OTP'
                )}
              </button>

              <button
                onClick={handleResendOtp}
                disabled={isLoading}
                className="w-full py-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Resend OTP
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
