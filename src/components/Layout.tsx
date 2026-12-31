import React, { useState } from 'react';
import { Home, Pause, Settings, Smartphone, Sparkles, Vibrate, Volume2, VolumeX, X } from 'lucide-react';
import type { AppSettings } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { SensorTester } from './SensorTester';

export interface LayoutProps {
  title: string;
  showHome?: boolean;
  showPause?: boolean;
  wide?: boolean;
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
    className="w-full rounded-2xl bg-[#F6EFE2] hover:bg-[#EFE6D4] px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-white text-[#0072B2] flex items-center justify-center shrink-0 shadow-[0_2px_0_#D6CBB6]">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-black text-[#1A2238] leading-tight">{title}</div>
        <div className="text-xs font-semibold text-[#4A5568] leading-snug mt-0.5">{description}</div>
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
  wide = false,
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

  const containerWidth = wide ? 'max-w-5xl' : 'max-w-2xl';

  return (
    <div className="min-h-screen text-[#1A2238] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FFFBF2]/92 backdrop-blur-md border-b-2 border-[#E5DCCB] px-3 sm:px-5 py-2.5">
        <div className={`${containerWidth} mx-auto flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {showHome ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  onHome();
                }}
                aria-label="Kembali ke Beranda"
                className="mb-header-btn shrink-0"
              >
                <Home className="w-5 h-5" />
              </button>
            ) : (
              <img
                src="./icon.svg"
                alt="MainBertiga"
                className="w-10 h-10 rounded-xl shadow-[0_3px_0_#005586] shrink-0 select-none"
              />
            )}
            <span className="text-lg sm:text-xl font-black tracking-tight truncate text-[#1A2238] whitespace-nowrap">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {showPause && onPause && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  onPause();
                }}
                aria-label="Jeda Permainan"
                className="mb-header-btn"
              >
                <Pause className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleSetting('soundEnabled')}
              aria-label={settings.soundEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
              className="mb-header-btn"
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
              className="mb-header-btn"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className={`flex-1 w-full ${containerWidth} mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex flex-col`}>
        {children}
      </main>

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-drawer-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A2238]/60 p-3 sm:p-4"
        >
          <div className="w-full max-w-md mb-surface p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto mb-pop-in">
            <div className="flex items-center justify-between gap-2 pb-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0072B2] text-white flex items-center justify-center shadow-[0_2px_0_#005586]">
                  <Settings className="w-5 h-5" />
                </div>
                <h2 id="settings-drawer-title" className="text-xl font-black tracking-tight text-[#1A2238]">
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
                className="mb-header-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <SettingRow
              icon={<Volume2 className="w-4 h-4" />}
              title="Efek Suara"
              description="Bunyi tombol, hitung mundur, dan selebrasi."
              checked={settings.soundEnabled}
              onToggle={() => toggleSetting('soundEnabled')}
            />

            <SettingRow
              icon={<Vibrate className="w-4 h-4" />}
              title="Getaran Lembut"
              description="Umpan balik getar singkat pada perangkat Android."
              checked={settings.vibrationEnabled}
              onToggle={() => toggleSetting('vibrationEnabled')}
            />

            <SettingRow
              icon={<Sparkles className="w-4 h-4" />}
              title="Bantuan Usia (SD)"
              description="Beri tambahan waktu & petunjuk ramah bagi pemain SD."
              checked={settings.ageAssistEnabled}
              onToggle={() => toggleSetting('ageAssistEnabled')}
            />

            <SettingRow
              icon={<Smartphone className="w-4 h-4" />}
              title="Balik Arah Sensor"
              description="Tukar arah angguk/dongak jika terasa terbalik di HP."
              checked={settings.invertTilt}
              onToggle={() => toggleSetting('invertTilt')}
            />

            <SensorTester
              compact
              invertTilt={settings.invertTilt}
              onToggleInvert={() => toggleSetting('invertTilt')}
            />
          </div>
        </div>
      )}
    </div>
  );
};
