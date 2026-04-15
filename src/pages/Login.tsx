import React, { useState } from "react";
import { useAppContext } from "../lib/context";
import { Button, Input, Label } from "../components/ui";
import { Car, ArrowRight, Lock, Mail, Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";

export default function Login() {
  const { login } = useAppContext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setIsLoading(true);
    try {
      const success = await login(email, password);
      if (!success) {
        setError("Invalid email or password, or account is inactive.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] relative overflow-hidden font-sans p-4">
      {/* Premium Background Elements */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.015] mix-blend-overlay"></div>
      <div className="absolute top-0 w-full h-full bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.1),rgba(255,255,255,0))]"></div>
      
      {/* Decorative blurred orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl mix-blend-multiply animate-pulse" style={{ animationDuration: '8s' }}></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-400/10 rounded-full blur-3xl mix-blend-multiply animate-pulse" style={{ animationDuration: '10s', animationDelay: '2s' }}></div>

      <motion.div 
        initial={{ opacity: 0, y: 30, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[440px] bg-white/80 backdrop-blur-xl p-8 sm:p-12 rounded-[2rem] shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] border border-white/60 ring-1 ring-slate-900/5 relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-10">
          <div className="w-16 h-16 bg-gradient-to-b from-[#1A3589] to-[#12245e] rounded-2xl flex items-center justify-center mb-6 shadow-[0_8px_16px_-6px_rgba(26,53,137,0.4)] ring-1 ring-white/10 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent opacity-50"></div>
            <Car className="w-8 h-8 text-white relative z-10" strokeWidth={1.5} />
          </div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900 mb-2">SM CARS</h1>
          <p className="text-sm text-slate-500 font-medium tracking-wide uppercase">Backend Automation Process</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0, y: -10 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              className="p-4 text-sm font-medium text-red-700 bg-red-50/80 backdrop-blur-sm border border-red-100/80 rounded-2xl flex items-start gap-3"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0 mt-1.5 shadow-[0_0_8px_rgba(220,38,38,0.6)]"></div>
              <span className="leading-relaxed">{error}</span>
            </motion.div>
          )}
          
          <div className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="email" className="text-sm font-semibold text-slate-700 ml-1">Email Address</Label>
              <div className="relative group">
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  className="h-14 pl-12 pr-4 rounded-2xl border-slate-200/80 hover:border-slate-300 focus:border-[#1A3589] focus:ring-4 focus:ring-[#1A3589]/10 transition-all bg-slate-50/50 focus:bg-white text-slate-900 placeholder:text-slate-400 shadow-sm text-[15px]"
                />
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[#1A3589] transition-colors" strokeWidth={1.5} />
              </div>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between ml-1">
                <Label htmlFor="password" className="text-sm font-semibold text-slate-700">Password</Label>
              </div>
              <div className="relative group">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  className="h-14 pl-12 pr-12 rounded-2xl border-slate-200/80 hover:border-slate-300 focus:border-[#1A3589] focus:ring-4 focus:ring-[#1A3589]/10 transition-all bg-slate-50/50 focus:bg-white text-slate-900 placeholder:text-slate-400 shadow-sm text-[15px] tracking-wider"
                />
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[#1A3589] transition-colors" strokeWidth={1.5} />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1A3589] focus:outline-none transition-colors p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={2} /> : <Eye className="w-4 h-4" strokeWidth={2} />}
                </button>
              </div>
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full h-14 text-[15px] font-semibold rounded-2xl bg-gradient-to-b from-[#1A3589] to-[#12245e] hover:from-[#162d75] hover:to-[#0f1e4d] text-white transition-all shadow-[0_4px_12px_rgba(26,53,137,0.2)] hover:shadow-[0_6px_16px_rgba(26,53,137,0.3)] hover:-translate-y-0.5 active:translate-y-0 active:shadow-none flex items-center justify-center gap-2 mt-8 border border-[#1A3589]" 
            disabled={isLoading}
          >
            {isLoading ? "Authenticating..." : "Sign in"}
            {!isLoading && <ArrowRight className="w-4 h-4 ml-1 opacity-80" strokeWidth={2} />}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
