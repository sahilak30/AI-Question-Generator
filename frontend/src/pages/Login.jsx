import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from '../hooks/use-toast';
import { BookOpen, User, Mail, Lock, GraduationCap, Briefcase } from 'lucide-react';

const Login = () => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'student',
    course: ''
  });
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const result = await login(loginData.email, loginData.password);
    
    if (result.success) {
      toast({
        title: 'Welcome back!',
        description: 'You have successfully logged in.',
      });
      navigate('/');
    } else {
      toast({
        title: 'Login failed',
        description: result.message,
        variant: 'destructive'
      });
    }
    
    setLoading(false);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const result = await register(
      registerData.email,
      registerData.password,
      registerData.name,
      registerData.role,
      registerData.course
    );
    
    if (result.success) {
      toast({
        title: 'Account created!',
        description: 'You have successfully registered.',
      });
      navigate('/');
    } else {
      toast({
        title: 'Registration failed',
        description: result.message,
        variant: 'destructive'
      });
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-white relative overflow-hidden flex items-center justify-center p-6">
      {/* Monster Inc Style Doodles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-10">
        {/* Cute monster 1 - top left */}
        <div className="absolute top-10 left-10 transform -rotate-12">
          <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
            <circle cx="60" cy="60" r="45" fill="#4F46E5" />
            <circle cx="45" cy="50" r="12" fill="white" />
            <circle cx="75" cy="50" r="12" fill="white" />
            <circle cx="45" cy="50" r="6" fill="#1F2937" />
            <circle cx="75" cy="50" r="6" fill="#1F2937" />
            <path d="M40 75 Q60 85 80 75" stroke="#1F2937" strokeWidth="3" fill="none" />
          </svg>
        </div>
        
        {/* Cute monster 2 - top right */}
        <div className="absolute top-20 right-20 transform rotate-12">
          <svg width="100" height="100" viewBox="0 0 100 100" fill="none">
            <ellipse cx="50" cy="60" rx="40" ry="35" fill="#10B981" />
            <circle cx="50" cy="50" r="20" fill="white" />
            <circle cx="50" cy="50" r="10" fill="#1F2937" />
            <path d="M30 75 L40 85 L60 85 L70 75" stroke="#1F2937" strokeWidth="2" fill="none" />
          </svg>
        </div>
        
        {/* Cute monster 3 - bottom left */}
        <div className="absolute bottom-20 left-32 transform rotate-6">
          <svg width="90" height="90" viewBox="0 0 90 90" fill="none">
            <rect x="15" y="20" width="60" height="50" rx="15" fill="#F59E0B" />
            <circle cx="35" cy="40" r="8" fill="white" />
            <circle cx="55" cy="40" r="8" fill="white" />
            <circle cx="35" cy="40" r="4" fill="#1F2937" />
            <circle cx="55" cy="40" r="4" fill="#1F2937" />
            <rect x="40" y="55" width="10" height="8" rx="2" fill="#1F2937" />
          </svg>
        </div>
        
        {/* Cute monster 4 - bottom right */}
        <div className="absolute bottom-32 right-16 transform -rotate-6">
          <svg width="110" height="110" viewBox="0 0 110 110" fill="none">
            <path d="M55 10 L85 90 L25 90 Z" fill="#EC4899" />
            <circle cx="45" cy="50" r="10" fill="white" />
            <circle cx="65" cy="50" r="10" fill="white" />
            <circle cx="45" cy="50" r="5" fill="#1F2937" />
            <circle cx="65" cy="50" r="5" fill="#1F2937" />
          </svg>
        </div>

        {/* Small dots scattered */}
        <div className="absolute top-1/3 left-1/4 w-3 h-3 bg-purple-400 rounded-full"></div>
        <div className="absolute top-2/3 right-1/3 w-2 h-2 bg-green-400 rounded-full"></div>
        <div className="absolute bottom-1/4 left-1/2 w-4 h-4 bg-orange-400 rounded-full"></div>
        <div className="absolute top-1/2 right-1/4 w-3 h-3 bg-pink-400 rounded-full"></div>
      </div>

      {/* Main Content */}
      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-gray-900 rounded-2xl shadow-lg mb-4">
            <BookOpen className="h-10 w-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Question Bank</h1>
          <p className="text-gray-600 text-sm mt-1">AI-powered learning platform</p>
        </div>

        {/* Auth Card */}
        <Card className="bg-white border border-gray-200 shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-gray-900">Welcome</CardTitle>
            <CardDescription className="text-gray-600">Sign in or create your account</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-gray-100">
                <TabsTrigger value="login" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">Login</TabsTrigger>
                <TabsTrigger value="register" className="data-[state=active]:bg-white data-[state=active]:text-gray-900">Register</TabsTrigger>
              </TabsList>
              
              {/* Login Tab */}
              <TabsContent value="login" className="mt-6">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email" className="text-gray-700">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="your@bmsce.ac.in"
                        value={loginData.email}
                        onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                        required
                        className="pl-10 bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="login-password" className="text-gray-700">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        id="login-password"
                        type="password"
                        placeholder="••••••••"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        required
                        className="pl-10 bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gray-900 text-white hover:bg-gray-800 h-11"
                  >
                    {loading ? 'Signing in...' : 'Sign In'}
                  </Button>
                </form>
              </TabsContent>

              {/* Register Tab */}
              <TabsContent value="register" className="mt-6">
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="register-name" className="text-gray-700">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        id="register-name"
                        type="text"
                        placeholder="Your Name"
                        value={registerData.name}
                        onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })}
                        required
                        className="pl-10 bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-email" className="text-gray-700">Email (@bmsce.ac.in)</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        id="register-email"
                        type="email"
                        placeholder="your@bmsce.ac.in"
                        value={registerData.email}
                        onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                        required
                        className="pl-10 bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-password" className="text-gray-700">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        id="register-password"
                        type="password"
                        placeholder="••••••••"
                        value={registerData.password}
                        onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                        required
                        className="pl-10 bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-role" className="text-gray-700">I am a</Label>
                    <Select
                      value={registerData.role}
                      onValueChange={(value) => setRegisterData({ ...registerData, role: value })}
                    >
                      <SelectTrigger className="bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student">
                          <div className="flex items-center gap-2">
                            <GraduationCap className="h-4 w-4" />
                            Student
                          </div>
                        </SelectItem>
                        <SelectItem value="faculty">
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4" />
                            Faculty
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {registerData.role === 'student' && (
                    <div className="space-y-2">
                      <Label htmlFor="register-course" className="text-gray-700">Course (e.g., CSE3P)</Label>
                      <Input
                        id="register-course"
                        type="text"
                        placeholder="CSE3P"
                        value={registerData.course}
                        onChange={(e) => setRegisterData({ ...registerData, course: e.target.value.toUpperCase() })}
                        required={registerData.role === 'student'}
                        className="bg-gray-50 border-gray-300 focus:border-gray-900 focus:ring-gray-900"
                      />
                      <p className="text-xs text-gray-500">Format: Department + Semester + Section (e.g., CSE3P)</p>
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-gray-900 text-white hover:bg-gray-800 h-11"
                  >
                    {loading ? 'Creating account...' : 'Create Account'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Footer note */}
        <div className="mt-4 text-center">
          <p className="text-xs text-gray-500">Only BMSCE email addresses are allowed</p>
        </div>
      </div>
    </div>
  );
};

export default Login;
