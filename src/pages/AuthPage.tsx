import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Church, Mail, Lock, User, Phone, MapPin, Calendar, Camera, Eye, EyeOff, MessageSquare, Link2 } from 'lucide-react';
import { ChurchBranding } from '../components/ChurchBranding';

interface Branch {
  id: string;
  name: string;
  location: string;
}

type View = 'signin' | 'signup' | 'forgot' | 'setup-password' | 'claim';

export function AuthPage() {
  const [view, setView] = useState<View>('signin');

  // Sign-in fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Sign-up fields
  const [suEmail, setSuEmail] = useState('');
  const [suPassword, setSuPassword] = useState('');
  const [suConfirmPassword, setSuConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | ''>('');
  const [branchId, setBranchId] = useState('');
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState('');
  const [branches, setBranches] = useState<Branch[]>([]);

  // Forgot / setup-password shared fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [resetMethod, setResetMethod] = useState<'email' | 'sms'>('email');
  const [codeStep, setCodeStep] = useState(false); // false = enter email, true = enter code + new password
  const [verifyCode, setVerifyCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Shared UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadBranches();
  }, []);

  const loadBranches = async () => {
    const { data } = await supabase.from('branches').select('*').order('name');
    if (data) setBranches(data);
  };

  const resetState = (nextView: View) => {
    setError('');
    setSuccess('');
    setView(nextView);
    setCodeStep(false);
    setVerifyCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setResetEmail('');
    setResetPhone('');
  };

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5242880) { setError('Profile picture must be less than 5MB'); return; }
    setProfilePicture(file);
    const reader = new FileReader();
    reader.onloadend = () => setProfilePicturePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  // Step 1: request reset/setup code
  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (!resetEmail) throw new Error('Please enter your email address');
      if (resetMethod === 'sms' && !resetPhone) throw new Error('Please enter your phone number for SMS');

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/send-password-reset-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${anonKey}`,
        },
        body: JSON.stringify({ email: resetEmail, method: resetMethod, phone: resetPhone || undefined }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send code');

      setSuccess(`A 6-digit code has been sent via ${resetMethod === 'email' ? 'email' : 'SMS'}.`);
      setCodeStep(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: verify code + set new password
  const handleVerifyAndSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (!verifyCode || verifyCode.length !== 6) throw new Error('Please enter the 6-digit code');
      if (newPassword.length < 6) throw new Error('Password must be at least 6 characters');
      if (newPassword !== confirmNewPassword) throw new Error('Passwords do not match');

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/send-password-reset-code`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${anonKey}`,
        },
        body: JSON.stringify({ email: resetEmail, code: verifyCode, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to set password');

      setSuccess('Password set successfully! You can now sign in.');
      setTimeout(() => resetState('signin'), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (!fullName || !branchId || !gender) throw new Error('Please fill in all required fields');
      if (suPassword !== suConfirmPassword) throw new Error('Passwords do not match');
      if (suPassword.length < 6) throw new Error('Password must be at least 6 characters');

      const { data: authData, error: authError } = await supabase.auth.signUp({ email: suEmail, password: suPassword });
      if (authError) throw authError;

      if (authData.user) {
        let profilePictureUrl: string | null = null;
        if (profilePicture) {
          const fileExt = profilePicture.name.split('.').pop();
          const fileName = `${authData.user.id}/${Date.now()}.${fileExt}`;
          const { error: uploadError } = await supabase.storage.from('profile-pictures').upload(fileName, profilePicture);
          if (!uploadError) {
            const { data: { publicUrl } } = supabase.storage.from('profile-pictures').getPublicUrl(fileName);
            profilePictureUrl = publicUrl;
          }
        }

        const { error: profileError } = await supabase.from('members').insert({
          user_id: authData.user.id,
          name: fullName,
          email: suEmail,
          phone,
          address,
          date_of_birth: dateOfBirth || null,
          gender,
          branch_id: branchId,
          profile_picture: profilePictureUrl,
          status: 'pending',
          role: 'Member',
          has_set_password: true,
        });
        if (profileError) throw profileError;
      }

      setSuccess('Registration submitted! Your account is pending admin approval.');
      setTimeout(() => resetState('signin'), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-slate-50';
  const labelClass = 'block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2';
  const btnPrimary = 'w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-semibold py-3 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:shadow-lg';

  // Claim flow fields
  const [claimToken, setClaimToken] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirmPassword, setClaimConfirmPassword] = useState('');
  const [claimRecord, setClaimRecord] = useState<{ id: string; name: string; branch_name: string } | null>(null);
  const [claimStep, setClaimStep] = useState<'token' | 'confirm'>('token');

  const handleLookupClaimToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const token = claimToken.trim().toUpperCase();
      const { data, error: fetchErr } = await supabase
        .from('members')
        .select('id, name, branches:branch_id (name)')
        .eq('claim_token', token)
        .eq('record_only', true)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!data) throw new Error('No record found for that token. Please check the token and try again.');
      setClaimRecord({ id: data.id, name: data.name, branch_name: (data.branches as any)?.name || '' });
      setClaimStep('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!claimRecord) return;
    if (claimPassword !== claimConfirmPassword) { setError('Passwords do not match'); return; }
    if (claimPassword.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      const token = claimToken.trim().toUpperCase();
      // Create the auth account
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: claimEmail,
        password: claimPassword,
      });
      if (authErr) throw authErr;
      if (!authData.user) throw new Error('Failed to create account');

      // Link the auth account to the existing record-only member row
      const { error: updateErr } = await supabase
        .from('members')
        .update({
          user_id: authData.user.id,
          email: claimEmail,
          record_only: false,
          claim_token: null,
          has_set_password: true,
        })
        .eq('id', claimRecord.id)
        .eq('claim_token', token);
      if (updateErr) throw updateErr;

      setSuccess('Your account has been linked to your record! You can now sign in.');
      setTimeout(() => resetState('signin'), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const titleMap: Record<View, string> = {
    signin: 'Welcome Back',
    signup: 'Create Account',
    forgot: 'Reset Password',
    'setup-password': 'Create Your Password',
    claim: 'Link to Your Record',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">

        {/* Branding */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <ChurchBranding size="large" />
          </div>
          <div className="flex items-center justify-center gap-2 text-yellow-500 mt-4">
            <Church className="w-5 h-5" />
            <p className="font-bold text-lg">Church Management System</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8 border border-amber-100">
          <h2 className="text-2xl font-bold text-slate-800 mb-2">{titleMap[view]}</h2>

          {view === 'setup-password' && (
            <p className="text-sm text-slate-500 mb-6">
              You were registered by an administrator. Create a password to access your account.
            </p>
          )}
          {view === 'claim' && <div className="mb-2" />}
          {view === 'forgot' && (
            <p className="text-sm text-slate-500 mb-6">
              We'll send a 6-digit verification code to confirm your identity.
            </p>
          )}
          {view === 'signin' && <div className="mb-6" />}
          {view === 'signup' && <div className="mb-6" />}

          {/* ─── SIGN IN ─── */}
          {view === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className={labelClass}><Mail className="w-4 h-4 text-amber-600" />Email</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" required />
              </div>
              <div>
                <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Password</label>
                <div className="relative">
                  <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
              {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{success}</div>}
              <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Signing in...' : 'Sign In'}</button>
            </form>
          )}

          {/* ─── SIGN UP ─── */}
          {view === 'signup' && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className={labelClass}><User className="w-4 h-4 text-amber-600" />Full Name</label>
                <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} className={inputClass} placeholder="Your full name" required />
              </div>

              {/* Profile picture */}
              <div>
                <label className={labelClass}><Camera className="w-4 h-4 text-amber-600" />Profile Picture (Optional)</label>
                <div className="flex items-center gap-4">
                  {profilePicturePreview ? (
                    <div className="relative">
                      <img src={profilePicturePreview} alt="Preview" className="w-20 h-20 rounded-full object-cover border-2 border-amber-200" />
                      <button type="button" onClick={() => { setProfilePicture(null); setProfilePicturePreview(''); }} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600">×</button>
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center border-2 border-slate-200"><Camera className="w-8 h-8 text-slate-400" /></div>
                  )}
                  <label className="flex-1 cursor-pointer">
                    <div className="px-4 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-center text-sm text-slate-600">Choose Photo</div>
                    <input type="file" accept="image/*" onChange={handleProfilePictureChange} className="hidden" />
                  </label>
                </div>
                <p className="text-xs text-slate-500 mt-1">Max 5MB. JPG, PNG, WebP</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Gender</label>
                  <select value={gender} onChange={e => setGender(e.target.value as 'Male' | 'Female')} className={inputClass} required>
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}><Calendar className="w-4 h-4 text-amber-600" />Date of Birth</label>
                  <input type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} className={inputClass} />
                </div>
              </div>

              <div>
                <label className={labelClass}><Phone className="w-4 h-4 text-amber-600" />Phone</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} placeholder="+1 234 567 8900" />
              </div>
              <div>
                <label className={labelClass}><MapPin className="w-4 h-4 text-amber-600" />Address</label>
                <input type="text" value={address} onChange={e => setAddress(e.target.value)} className={inputClass} placeholder="Your address" />
              </div>
              <div>
                <label className={labelClass}><Church className="w-4 h-4 text-amber-600" />Branch</label>
                <select value={branchId} onChange={e => setBranchId(e.target.value)} className={inputClass} required>
                  <option value="">Select your branch</option>
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}><Mail className="w-4 h-4 text-amber-600" />Email</label>
                <input type="email" value={suEmail} onChange={e => setSuEmail(e.target.value)} className={inputClass} placeholder="you@example.com" required />
              </div>
              <div>
                <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Password</label>
                <div className="relative">
                  <input type={showNewPassword ? 'text' : 'password'} value={suPassword} onChange={e => setSuPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                  <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Confirm Password</label>
                <div className="relative">
                  <input type={showConfirmPassword ? 'text' : 'password'} value={suConfirmPassword} onChange={e => setSuConfirmPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
              {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{success}</div>}
              <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Submitting...' : 'Submit Registration'}</button>
            </form>
          )}

          {/* ─── FORGOT PASSWORD & SETUP PASSWORD (shared code flow) ─── */}
          {(view === 'forgot' || view === 'setup-password') && (
            <>
              {!codeStep ? (
                <form onSubmit={handleRequestCode} className="space-y-4">
                  <div>
                    <label className={labelClass}><Mail className="w-4 h-4 text-amber-600" />Email Address</label>
                    <input type="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} className={inputClass} placeholder="you@example.com" required />
                  </div>

                  <div>
                    <label className={labelClass}><MessageSquare className="w-4 h-4 text-amber-600" />Send code via</label>
                    <div className="flex gap-3">
                      <button type="button" onClick={() => setResetMethod('email')}
                        className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${resetMethod === 'email' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300 hover:border-amber-400'}`}>
                        Email
                      </button>
                      <button type="button" onClick={() => setResetMethod('sms')}
                        className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${resetMethod === 'sms' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-300 hover:border-amber-400'}`}>
                        SMS
                      </button>
                    </div>
                  </div>

                  {resetMethod === 'sms' && (
                    <div>
                      <label className={labelClass}><Phone className="w-4 h-4 text-amber-600" />Phone Number</label>
                      <input type="tel" value={resetPhone} onChange={e => setResetPhone(e.target.value)} className={inputClass} placeholder="+1 234 567 8900" required />
                    </div>
                  )}

                  {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
                  {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{success}</div>}
                  <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Sending Code...' : 'Send Verification Code'}</button>
                </form>
              ) : (
                <form onSubmit={handleVerifyAndSetPassword} className="space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
                    Code sent to <strong>{resetEmail}</strong> via {resetMethod}.
                  </div>

                  <div>
                    <label className={labelClass}>6-Digit Verification Code</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={verifyCode}
                      onChange={e => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className={`${inputClass} text-center text-2xl tracking-[0.5em] font-mono`}
                      placeholder="000000"
                      maxLength={6}
                      required
                    />
                  </div>

                  <div>
                    <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />New Password</label>
                    <div className="relative">
                      <input type={showNewPassword ? 'text' : 'password'} value={newPassword} onChange={e => setNewPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                      <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">At least 6 characters</p>
                  </div>

                  <div>
                    <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Confirm Password</label>
                    <div className="relative">
                      <input type={showConfirmPassword ? 'text' : 'password'} value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
                  {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{success}</div>}

                  <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Setting Password...' : 'Set Password'}</button>
                  <button type="button" onClick={() => { setCodeStep(false); setError(''); setSuccess(''); }} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium mt-1">
                    Resend code
                  </button>
                </form>
              )}
            </>
          )}

          {/* ─── Claim view ─── */}
          {view === 'claim' && (
            <>
              {claimStep === 'token' ? (
                <form onSubmit={handleLookupClaimToken} className="space-y-4">
                  <p className="text-sm text-slate-500">Enter the claim token your administrator gave you to link your account to your existing record.</p>
                  <div>
                    <label className={labelClass}><Link2 className="w-4 h-4 text-amber-600" />Claim Token</label>
                    <input
                      type="text"
                      value={claimToken}
                      onChange={e => setClaimToken(e.target.value.toUpperCase())}
                      className={`${inputClass} tracking-widest font-mono text-center text-xl uppercase`}
                      placeholder="XXXXXX"
                      maxLength={8}
                      required
                    />
                  </div>
                  {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
                  <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Looking up...' : 'Find My Record'}</button>
                </form>
              ) : (
                <form onSubmit={handleClaimRecord} className="space-y-4">
                  {claimRecord && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <p className="text-sm font-semibold text-green-800 mb-1">Record found!</p>
                      <p className="text-sm text-green-700">Name: <strong>{claimRecord.name}</strong></p>
                      {claimRecord.branch_name && <p className="text-sm text-green-700">Branch: <strong>{claimRecord.branch_name}</strong></p>}
                      <p className="text-xs text-green-600 mt-2">Complete the form below to link your login to this record.</p>
                    </div>
                  )}
                  <div>
                    <label className={labelClass}><Mail className="w-4 h-4 text-amber-600" />Your Email</label>
                    <input type="email" value={claimEmail} onChange={e => setClaimEmail(e.target.value)} className={inputClass} placeholder="you@example.com" required />
                  </div>
                  <div>
                    <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Create Password</label>
                    <div className="relative">
                      <input type={showNewPassword ? 'text' : 'password'} value={claimPassword} onChange={e => setClaimPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                      <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}><Lock className="w-4 h-4 text-amber-600" />Confirm Password</label>
                    <div className="relative">
                      <input type={showConfirmPassword ? 'text' : 'password'} value={claimConfirmPassword} onChange={e => setClaimConfirmPassword(e.target.value)} className={`${inputClass} pr-10`} placeholder="••••••••" minLength={6} required />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                  {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
                  {success && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{success}</div>}
                  <button type="submit" disabled={loading} className={btnPrimary}>{loading ? 'Linking account...' : 'Link My Account'}</button>
                  <button type="button" onClick={() => { setClaimStep('token'); setError(''); setClaimRecord(null); }} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium">Use a different token</button>
                </form>
              )}
            </>
          )}

          {/* ─── Bottom nav links ─── */}
          <div className="mt-6 space-y-2 border-t border-slate-100 pt-5">
            {view === 'signin' && (
              <>
                <button onClick={() => resetState('forgot')} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium">Forgot your password?</button>
                <button onClick={() => resetState('setup-password')} className="w-full text-sm text-amber-700 hover:text-amber-900 font-medium">First time? Set up your password</button>
                <button onClick={() => { setClaimStep('token'); setClaimToken(''); setClaimRecord(null); resetState('claim'); }} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium">Already in the records? Link your account</button>
                <button onClick={() => resetState('signup')} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium">New member? Register here</button>
              </>
            )}
            {view !== 'signin' && (
              <button onClick={() => resetState('signin')} className="w-full text-sm text-slate-500 hover:text-amber-700 font-medium">Back to Sign In</button>
            )}
            {view === 'signup' && (
              <button onClick={() => resetState('signin')} className="w-full text-sm text-amber-700 hover:text-amber-900 font-medium">Already have an account? Sign In</button>
            )}
          </div>
        </div>

        {view === 'signup' && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-slate-700">
            <p className="font-medium text-amber-900 mb-1">Registration Notice</p>
            <p>Your registration will be reviewed by church administrators before you can access the system.</p>
          </div>
        )}
        {view === 'setup-password' && (
          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-slate-700">
            <p className="font-medium text-blue-900 mb-1">First-Time Password Setup</p>
            <p>If an administrator registered you, use this to create your personal password.</p>
          </div>
        )}
        {view === 'claim' && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-slate-700">
            <p className="font-medium text-amber-900 mb-1">Claiming Your Record</p>
            <p>Your church administrator added you to the system. Ask them for your claim token to link your new account to your existing record.</p>
          </div>
        )}
      </div>
    </div>
  );
}
