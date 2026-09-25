"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../_Components/Navbar";
import Footer from "../_Components/Footer";

export default function LoginPage() {
  const router = useRouter();

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPhoneInput, setShowPhoneInput] = useState(false);

  // Status & Error states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Load Google Identity Services SDK dynamically
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  // Store auth token helper
  const handleAuthSuccess = (token: string, user: any) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("sufra_token", token);
      document.cookie = `sufra_token=${token}; path=/; max-age=604800; SameSite=Lax`;
    }
    setSuccessMessage(`Welcome back, ${user.fullName || user.email}!`);
    setTimeout(() => {
      router.push("/");
    }, 1000);
  };

  // Standard Email/Password Login
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Invalid email or password.");
      } else {
        handleAuthSuccess(data.token, data.data);
      }
    } catch (err: any) {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Google Sign-In Handler
  const handleGoogleSignIn = () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    // Check if Google GIS script is loaded
    if (typeof window !== "undefined" && (window as any).google?.accounts?.id && googleClientId) {
      (window as any).google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          if (response.credential) {
            await sendGoogleTokenToBackend(response.credential);
          }
        },
      });

      (window as any).google.accounts.id.prompt((notification: any) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          // Fallback trigger
          (window as any).google.accounts.id.renderButton(
            document.getElementById("google-hidden-btn"),
            { theme: "outline", size: "large" }
          );
        }
      });
    } else {
      // In development / testing mode without live client ID setup, trigger dev fallback
      const mockToken = `mock_google_token_${Date.now()}`;
      sendGoogleTokenToBackend(mockToken);
    }
  };

  const sendGoogleTokenToBackend = async (idToken: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.error === "UNVERIFIED_EMAIL_REJECTED") {
          setErrorMessage("Cannot login: The Google account email is unverified.");
        } else {
          setErrorMessage(data.message || "Google authentication failed.");
        }
      } else {
        handleAuthSuccess(data.token, data.data);
      }
    } catch (err: any) {
      setErrorMessage("Failed to authenticate with Google. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* 1. Header (Navbar component imported as-is) */}


      {/* 2. Login Page Core Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 md:my-10 font-sans flex items-center justify-center">
        {/* Outer Red Card Container */}
        <div className="w-full bg-[#EC1C24] rounded-[28px] p-6 sm:p-10 md:p-12 flex flex-col md:flex-row items-center justify-between min-h-[460px] md:min-h-[500px] shadow-sm relative overflow-hidden">

          {/* Left Side: Chef / Cooking Character Illustration */}
          <div className="w-full md:w-1/2 flex items-center justify-center mb-8 md:mb-0 relative">
            <div className="relative w-72 sm:w-96 md:w-[420px] h-64 sm:h-80 md:h-[380px]">
              <Image
                src="/login/Person.svg"
                alt="Chef Illustration"
                fill
                priority
                className="object-contain object-center scale-105 md:scale-110"
              />
            </div>
          </div>

          {/* Right Side: Login Form White Box */}
          <div className="w-full md:w-[420px] bg-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col justify-center z-10">

            {/* Error & Success Alert Badges */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
                {errorMessage}
              </div>
            )}
            {successMessage && (
              <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs font-semibold leading-relaxed">
                {successMessage}
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="w-full">
              {/* Email Input */}
              <div className="mb-3.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  disabled={loading}
                  className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                  required
                />
              </div>

              {/* Password Input */}
              <div className="mb-1">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  disabled={loading}
                  className="w-full px-4 py-3 rounded-full border border-gray-200 focus:outline-none focus:border-[#EC1C24] text-sm font-medium text-gray-800 placeholder-gray-400 transition-colors"
                  required
                />
              </div>

              {/* Forgot Password Link */}
              <div className="text-left mb-5">
                <button
                  type="button"
                  onClick={() => setErrorMessage("Password reset feature will be sent to your email.")}
                  className="text-[11px] text-[#EC1C24] font-medium hover:underline cursor-pointer"
                >
                  Forgot your password?
                </button>
              </div>

              {/* Main Login Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#FFEF43] hover:bg-[#f3df32] active:scale-[0.99] text-black font-black text-base py-3 rounded-full transition-all duration-200 shadow-xs mb-4 cursor-pointer text-center"
              >
                {loading ? "Signing in..." : "Login"}
              </button>
            </form>

            {/* Social / Alternative Login Buttons */}
            <div className="space-y-2.5 pt-1">
              {/* Google Login Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-2xs"
              >
                <Image src="/login/google.svg" alt="Google" width={18} height={18} />
                <span>Continue With Google</span>
              </button>

              {/* Hidden container for GIS button if needed */}
              <div id="google-hidden-btn" className="hidden"></div>

              {/* Phone Login Button */}
              {showPhoneInput ? (
                <div className="pt-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter Phone Number (+20...)"
                    className="w-full px-4 py-2.5 rounded-full border border-gray-200 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#EC1C24]"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPhoneInput(true)}
                  disabled={loading}
                  className="w-full bg-white border border-gray-200 hover:bg-gray-50 active:scale-[0.99] text-gray-700 font-semibold text-xs sm:text-sm py-2.5 px-4 rounded-full flex items-center justify-center space-x-2.5 transition-all cursor-pointer shadow-2xs"
                >
                  <Image src="/login/phone.svg" alt="Phone" width={18} height={18} />
                  <span>Continue With Phone</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* 3. Footer (Footer component imported as-is) */}
      <Footer />
    </div>
  );
}
