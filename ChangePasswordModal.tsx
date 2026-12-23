import React, { useState } from "react";
import { KeyRound, X } from "lucide-react";
import { Dictionary } from "../i18n";

interface ChangePasswordModalProps {
  t: Dictionary;
  onClose: () => void;
  onChangePassword: (currentPwd: string, newPwd: string) => Promise<{ ok: boolean; error?: string }>;
  onSuccessToast: (msg: string) => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  t,
  onClose,
  onChangePassword,
  onSuccessToast,
}) => {
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (newPwd.length < 4) {
      setError(t.passwordShortMsg);
      return;
    }
    if (newPwd !== confirmPwd) {
      setError(t.passwordMismatchMsg);
      return;
    }
    setBusy(true);
    try {
      const res = await onChangePassword(currentPwd, newPwd);
      if (!res.ok) {
        setError(t.invalidCredentialsMsg);
      } else {
        onSuccessToast(t.passwordChangedMsg);
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
      <div className="w-full max-w-md bg-white border border-[#dde2e8] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#eaedf2]">
          <div className="flex items-center gap-2 text-[#123a63]">
            <KeyRound className="w-4 h-4" />
            <h3 className="text-base font-bold">{t.changePasswordBtn}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg text-[#6b7280] hover:bg-[#f2f3f5] hover:text-[#111827]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.currentPassword}
            </label>
            <input
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.newPassword}
            </label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
              autoComplete="new-password"
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1.5">
              {t.confirmPassword}
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
              autoComplete="new-password"
              className="w-full h-10 px-3 rounded-lg border border-[#d1d7df] text-sm focus:outline-none focus:ring-2 focus:ring-[#123a63]/20 focus:border-[#123a63]"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] px-3 py-2 text-xs text-[#b91c1c] font-medium">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#d1d7df] text-[#374151] hover:bg-[#f8fafc]"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#123a63] text-white hover:bg-[#0c2845] disabled:opacity-60"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
