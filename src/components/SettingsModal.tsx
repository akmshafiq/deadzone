import React from 'react';
import { X, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../game/GameState';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/85 p-5">
      <div className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800">
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Settings</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Audio, mouse sensitivity, and hardware performance options
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="h-9 w-9 flex items-center justify-center rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Audio Mute Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-zinc-200">Mute All Audio</div>
              <div className="text-xs text-zinc-400">Disable gunfire, creature, and ambient audio</div>
            </div>
            <button
              type="button"
              onClick={() => update('muted', !settings.muted)}
              className={`h-9 px-3.5 rounded-md border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                settings.muted
                  ? 'bg-red-950/60 border-red-700 text-red-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-200'
              }`}
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {settings.muted ? 'Muted' : 'Active'}
            </button>
          </div>

          {/* Master Volume */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 font-medium">Master Volume</span>
              <span className="text-zinc-400 tabular-nums">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => update('masterVolume', Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 font-medium">Weapons &amp; Effects Volume</span>
              <span className="text-zinc-400 tabular-nums">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => update('sfxVolume', Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Ambience Volume */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 font-medium">Facility Ambience Volume</span>
              <span className="text-zinc-400 tabular-nums">
                {Math.round(settings.ambienceVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.ambienceVolume}
              onChange={(e) => update('ambienceVolume', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="border-t border-zinc-800 pt-4" />

          {/* Mouse Sensitivity */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 font-medium">Mouse Sensitivity</span>
              <span className="text-zinc-400 tabular-nums">
                {settings.mouseSensitivity.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.05}
              value={settings.mouseSensitivity}
              onChange={(e) => update('mouseSensitivity', Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Field of View */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-zinc-300 font-medium">Field of View (FOV)</span>
              <span className="text-zinc-400 tabular-nums">{settings.fov}°</span>
            </div>
            <input
              type="range"
              min={60}
              max={100}
              step={1}
              value={settings.fov}
              onChange={(e) => update('fov', Number(e.target.value))}
              className="w-full"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="text-xs text-zinc-300 font-medium mb-2">
              Graphics Quality (Use Low for 4GB RAM / Integrated GPUs)
            </div>
            <div className="grid grid-cols-3 gap-2 p-1 bg-zinc-900 rounded-md border border-zinc-800">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => update('graphicsQuality', q)}
                  className={`py-2 text-xs font-semibold rounded capitalize transition-colors cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-zinc-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="h-10 px-4 flex items-center gap-2 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-zinc-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-10 px-6 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
