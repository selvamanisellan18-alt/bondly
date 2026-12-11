import { useEffect, useRef, useState } from 'react';
import { Trash2, UserCircle2, Lock, Palette } from 'lucide-react';
import SignaturePadBox from '../components/SignaturePadBox';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import ConfirmModal from '../components/ConfirmModal';

export default function SettingsModule({ lenderProfile, onSaveProfile }) {
  const { isDemo, user, changePassword, changeEmail } = useAuth();
  const toast = useToast();
  const { themeId, setThemeId, themes } = useTheme();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(lenderProfile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = useState(false);

  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [newPassword, setNewPassword] = useState('');
  const [savingAuth, setSavingAuth] = useState(false);

  useEffect(() => {
    setProfile(lenderProfile);
  }, [lenderProfile]);

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast.error('Please select an image smaller than 500 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProfile((prev) => ({ ...prev, avatarBase64: String(reader.result) }));
      toast.info('Avatar selected — click Save Changes to store.');
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onSaveProfile(profile);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSecuritySubmit = async (e) => {
    e.preventDefault();
    setSavingAuth(true);
    try {
      if (newEmail && newEmail !== user?.email) {
        await changeEmail(newEmail);
      }
      if (newPassword) {
        await changePassword(newPassword);
        setNewPassword('');
      }
      toast.success('Account credentials updated successfully.');
    } catch (err) {
      toast.error(err.message || 'Could not update credentials.');
    } finally {
      setSavingAuth(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-semibold text-stone-900 tracking-tight">
          Account Settings
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Manage your finance profile, signature, theme preferences, and security all in one place.
        </p>
      </div>

      {/* Personal / Finance Information Card (matching reference layout) */}
      <form
        onSubmit={handleProfileSubmit}
        className="bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-8 space-y-6 shadow-2xs"
      >
        <div>
          <h2 className="text-base font-semibold text-stone-900">Personal Information</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Edit your finance company details printed on Bond & Payslip PDFs.
          </p>
        </div>

        {/* Avatar Upload Row */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
            {profile.avatarBase64 ? (
              <img
                src={profile.avatarBase64}
                alt="Lender Avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <UserCircle2 className="w-9 h-9 text-stone-400" />
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold shadow-2xs"
            >
              Upload An Image
            </button>
            {profile.avatarBase64 && (
              <button
                type="button"
                onClick={() => setConfirmRemoveAvatar(true)}
                className="p-2 rounded-xl bg-stone-100 hover:bg-red-50 text-red-500 transition-colors"
                title="Remove image"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Soft-Filled 2-Column Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Finance Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={profile.financeName || ''}
              onChange={(e) => setProfile({ ...profile, financeName: e.target.value })}
              placeholder="Enter finance name"
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Lender / Owner Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={profile.ownerName || ''}
              onChange={(e) => setProfile({ ...profile, ownerName: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={profile.phone || ''}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Default Interest Rate (%) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.1"
              required
              value={profile.defaultInterestRate || 2}
              onChange={(e) =>
                setProfile({ ...profile, defaultInterestRate: Number(e.target.value) })
              }
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-600 mb-1.5">
            Office Address
          </label>
          <textarea
            rows={2}
            value={profile.address || ''}
            onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 focus:outline-none focus:bg-white focus:border-stone-300"
          />
        </div>

        <SignaturePadBox
          label="Saved Lender Signature (Auto-printed on all Bonds & Payslips)"
          value={profile.signatureBase64 || ''}
          onChange={(val) => setProfile({ ...profile, signatureBase64: val })}
          height={110}
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="btn-brand font-semibold py-2.5 px-6 rounded-xl text-sm shadow-2xs"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Bottom 2-Column: Theme Colors & Security */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-stone-700" />
            <h3 className="font-semibold text-stone-900 text-sm">App Theme Color (5 Themes)</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setThemeId(t.id);
                  toast.success(`Theme switched to ${t.name}`);
                }}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                  themeId === t.id
                    ? 'border-stone-900 bg-stone-50 text-stone-900'
                    : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: t.swatch }}
                />
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSecuritySubmit}
          className="bg-white rounded-3xl border border-stone-200/80 p-6 space-y-4 shadow-2xs"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-stone-700" />
            <h3 className="font-semibold text-stone-900 text-sm">Security & Login Credentials</h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Login Email</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              disabled={isDemo}
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 disabled:opacity-60 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              New Password (min 6 characters)
            </label>
            <input
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isDemo}
              placeholder="Leave blank to keep current password"
              className="w-full px-4 py-2.5 rounded-xl bg-stone-100/90 border border-transparent text-sm text-stone-900 disabled:opacity-60 focus:outline-none focus:bg-white focus:border-stone-300"
            />
          </div>

          <button
            type="submit"
            disabled={savingAuth || isDemo}
            className="w-full btn-brand font-semibold py-2.5 px-4 rounded-xl text-sm"
          >
            {savingAuth ? 'Updating...' : 'Update Credentials'}
          </button>
        </form>
      </div>

      <ConfirmModal
        open={confirmRemoveAvatar}
        title="Remove Image?"
        message="Are you sure you want to remove your profile picture?"
        confirmLabel="Confirm Remove"
        variant="danger"
        onConfirm={() => {
          setProfile({ ...profile, avatarBase64: '' });
          setConfirmRemoveAvatar(false);
        }}
        onCancel={() => setConfirmRemoveAvatar(false)}
      />
    </div>
  );
}
