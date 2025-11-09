'use client';

import React, { useState, FormEvent } from 'react';

type Role = 'doctor' | 'patient';
type SwitchTab = 'login' | 'confirm';

interface SignupFormProps {
  baseUrl: string;
  onSwitch?: (tab: SwitchTab) => void;
}

interface SignupState {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: Role;
  birthdate: string;
  gender: string;
  specialty: string;
  patientId: string;
  age: string;
  condition: string;
}

const initialState: SignupState = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'patient',
  birthdate: '',
  gender: '',
  specialty: '',
  patientId: '',
  age: '',
  condition: '',
};

export default function SignupForm({ baseUrl, onSwitch }: SignupFormProps) {
  const [formData, setFormData] = useState<SignupState>(initialState);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const endpoint =
        formData.role === 'doctor'
          ? '/auth/register/doctor'
          : '/auth/register/patient';

      const payload: Record<string, unknown> = {
        email: formData.email.trim(),
        password: formData.password,
        name: formData.name.trim(),
        birthdate: formData.birthdate,
        gender: formData.gender,
      };

      if (formData.role === 'doctor') {
        payload.specialty = formData.specialty.trim();
      } else {
        if (formData.patientId.trim()) payload.patientId = formData.patientId.trim();
        if (formData.age) payload.age = Number(formData.age);
        if (formData.condition.trim()) payload.condition = formData.condition.trim();
      }

      const response = await fetch(`${baseUrl.replace(/\/$/, '')}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to create account');
      }

      setSuccess(
        'Registration started! Check your email for the verification code and confirm your account.',
      );
      setFormData(initialState);
      onSwitch?.('confirm');
    } catch (err) {
      console.error('Signup error:', err);
      setError(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setLoading(false);
    }
  };

  const fieldShell =
    'rounded-2xl border border-slate-800/60 bg-slate-900/50 px-4 py-3 text-white shadow-inner focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/30 transition';

  const renderPasswordField = (
    id: 'password' | 'confirmPassword',
    label: string,
    show: boolean,
    setter: React.Dispatch<React.SetStateAction<boolean>>,
  ) => (
    <label className="space-y-2">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <div className={`${fieldShell} flex items-center gap-3 flex-nowrap`}>
        <input
          id={id}
          type={show ? 'text' : 'password'}
          name={id}
          required
          value={formData[id]}
          onChange={handleChange}
          autoComplete={id === 'password' ? 'new-password' : 'off'}
          placeholder={label}
          className="flex-1 min-w-0 bg-transparent text-base placeholder-slate-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setter((prev) => !prev)}
          className="flex-shrink-0 whitespace-nowrap text-xs font-semibold uppercase tracking-widest text-indigo-300 hover:text-white"
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
    </label>
  );

  const renderPatientExtras = () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {[
        {
          name: 'patientId',
          label: 'Patient ID (optional)',
          placeholder: 'Insurance or chart ID',
        },
        { name: 'age', label: 'Age', placeholder: '25', type: 'number' },
        {
          name: 'condition',
          label: 'Condition (optional)',
          placeholder: 'Primary condition',
        },
      ].map((field) => (
        <label key={field.name} className="space-y-2">
          <span className="text-sm font-medium text-slate-300">{field.label}</span>
          <div className={fieldShell}>
              <input
                type={field.type || 'text'}
                name={field.name}
                value={(formData[field.name as keyof SignupState] as string) || ''}
                onChange={handleChange}
                placeholder={field.placeholder}
                className="w-full bg-transparent text-base placeholder-slate-500 focus:outline-none"
              />
            </div>
          </label>
      ))}
    </div>
  );

  return (
    <div className="w-full max-w-2xl rounded-3xl border border-slate-800/60 bg-slate-950/85 p-8 text-white shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-8 space-y-2 text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-slate-400">Create account</p>
        <h2 className="text-3xl font-semibold">Join the care network</h2>
        <p className="text-sm text-slate-400">
          Onboard as a clinician or patient. Verification happens right after sign-up.
        </p>
      </div>
      {error && (
        <p className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      {success && (
        <p className="mb-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">
          {success}
        </p>
      )}

      <form className="space-y-8" onSubmit={handleSubmit}>
        <section className="space-y-3">
          <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Role</p>
          <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-900/60 p-2 ring-1 ring-slate-800">
            {(['doctor', 'patient'] as Role[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() =>
                  handleChange({
                    target: { name: 'role', value: role },
                  } as unknown as React.ChangeEvent<HTMLInputElement>)
                }
                className={`flex-1 rounded-2xl px-4 py-2 text-sm font-semibold capitalize ${
                  formData.role === role ? 'bg-white text-slate-900 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Profile</p>
            <span className="text-xs text-slate-500">Basic info</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {['name', 'email', 'birthdate', 'gender'].map((field) => (
              <label key={field} className="space-y-2">
                <span className="text-sm font-medium text-slate-300">
                  {field === 'name'
                    ? 'Full name'
                    : field === 'email'
                    ? 'Email'
                    : field === 'birthdate'
                    ? 'Birthdate'
                    : 'Gender'}
                </span>
                <div className={fieldShell}>
                  {field === 'gender' ? (
                    <select
                      name="gender"
                      required
                      value={formData.gender}
                      onChange={handleChange}
                      className="w-full bg-transparent text-base text-white focus:outline-none"
                    >
                      <option value="">Select option</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="other">Other</option>
                    </select>
                  ) : (
                    <input
                      type={field === 'email' ? 'email' : field === 'birthdate' ? 'date' : 'text'}
                      name={field}
                      required
                      value={(formData[field as keyof SignupState] as string) || ''}
                      onChange={handleChange}
                      placeholder={
                        field === 'name'
                          ? 'First and last name'
                          : field === 'email'
                          ? 'you@clinic.com'
                          : ''
                      }
                      className="w-full bg-transparent text-base placeholder-slate-500 focus:outline-none"
                    />
                  )}
                </div>
              </label>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">
              {formData.role === 'doctor' ? 'Clinician details' : 'Patient details'}
            </p>
            <span className="text-xs text-slate-500">Used for onboarding</span>
          </div>
          {formData.role === 'doctor' ? (
            <label className="space-y-2">
              <span className="text-sm font-medium text-slate-300">Specialty</span>
              <div className={fieldShell}>
                <input
                  type="text"
                  name="specialty"
                  required
                  value={formData.specialty}
                  onChange={handleChange}
                  placeholder="e.g. Cardiology"
                  className="w-full bg-transparent text-base placeholder-slate-500 focus:outline-none"
                />
              </div>
            </label>
          ) : (
            renderPatientExtras()
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.4em] text-slate-500">Security</p>
            <span className="text-xs text-slate-500">Keep this safe</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {renderPasswordField('password', 'Password', showPassword, setShowPassword)}
            {renderPasswordField(
              'confirmPassword',
              'Confirm password',
              showConfirmPassword,
              setShowConfirmPassword,
            )}
          </div>
        </section>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-400 to-purple-500 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-indigo-900/50 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-slate-400">
        Already verified?{' '}
        <button onClick={() => onSwitch?.('login')} className="font-semibold text-indigo-300 hover:text-white">
          Sign in instead
        </button>
      </div>
    </div>
  );
}
