import React, { useState } from 'react';
import { Home, Pause, Settings, Smartphone, Sparkles, Vibrate, Volume2, VolumeX, X } from 'lucide-react';
import type { AppSettings } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface LayoutProps {
  title: string;
  showHome?: boolean;
  showPause?: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onHome: () => void;
  onPause?: () => void;
  children: React.ReactNode;
}

interface SettingRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  title,
  description,
  checked,
  onToggle,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className="w-full rounded-2xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3.5 py-3 flex items-center justify-between gap-3 text-left"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <div className="mt-0.5 text-[#0072B2] shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-sm font-black text-[#1A2238]">{title}</div>
        <div className="text-xs font-semibold text-[#4A5568]">{description}</div>
      </div>
    </div>
    <span
      aria-hidden="true"
      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-[#009E73] justify-end' : 'bg-[#CBD5E1] justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
    </span>
  </button>
);

export const Layout: React.FC<LayoutProps> = ({
  title,
  showHome = false,
  showPause = false,
  settings,
  onUpdateSettings,
  onHome,
  onPause,
  children,
}) => {
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  const toggleSetting = (key: keyof AppSettings) => {
    soundEngine.unlockAudio();
    const next = !settings[key];
    onUpdateSettings({ [key]: next });
    if (key !== 'soundEnabled' || next) {
      soundEngine.play('tap');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFBF2] text-[#1A2238] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FFFBF2]/95 backdrop-blur-sm border-b-2 border-[#E2E8F0] px-3 py-2">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {showHome && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  onHome();
                }}
                aria-label="Kembali ke Beranda"
                className="min-w-[48px] min-h-[48px] rounded-2xl bg-white border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238] shrink-0"
              >
                <Home className="w-5 h-5" />
              </button>
            )}
            <span className="text-lg font-black truncate text-[#1A2238]">{title}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showPause && onPause && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  onPause();
                }}
                aria-label="Jeda Permainan"
                className="min-w-[48px] min-h-[48px] rounded-2xl bg-white border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
              >
                <Pause className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleSetting('soundEnabled')}
              aria-label={settings.soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
              className="min-w-[48px] min-h-[48px] rounded-2xl bg-white border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-[#0072B2]" />
              ) : (
                <VolumeX className="w-5 h-5 text-[#4A5568]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                setSettingsOpen(true);
              }}
              aria-label="Buka Pengaturan"
              className="min-w-[48px] min-h-[48px] rounded-2xl bg-white border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-4 flex flex-col">
        {children}
      </main>

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-drawer-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A2238]/60 p-3 sm:p-4"
        >
          <div className="w-full max-w-md mb-surface p-5 flex flex-col gap-3.5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#0072B2]" />
                <h2 id="settings-drawer-title" className="text-xl font-black text-[#1A2238]">
                  Pengaturan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  setSettingsOpen(false);
                }}
                aria-label="Tutup Pengaturan"
                className="min-w-[48px] min-h-[48px] rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <SettingRow
              icon={<Volume2 className="w-5 h-5" />}
              title="Efek Suara"
              description="Bunyi tombol, hitung mundur, dan selebrasi."
              checked={settings.soundEnabled}
              onToggle={() => toggleSetting('soundEnabled')}
            />

            <SettingRow
              icon={<Vibrate className="w-5 h-5" />}
              title="Getaran Lembut"
              description="Umpan balik getar singkat pada perangkat Android."
              checked={settings.vibrationEnabled}
              onToggle={() => toggleSetting('vibrationEnabled')}
            />

            <SettingRow
              icon={<Smartphone className="w-5 h-5" />}
              title="Balik Arah Sensor"
              description="Tukar arah angguk/dongak jika terasa terbalik di HP."
              checked={settings.invertTilt}
              onToggle={() => toggleSetting('invertTilt')}
            />

            <SettingRow
              icon={<Sparkles className="w-5 h-5" />}
              title="Bantuan Usia (SD)"
              description="Beri tambahan waktu & petunjuk ramah bagi pemain SD."
              checked={settings.ageAssistEnabled}
              onToggle={() => toggleSetting('ageAssistEnabled')}
            />
          </div>
        </div>
      )}
    </div>
  );
};
