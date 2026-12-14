import React from 'react';
import { X } from 'lucide-react';

interface InstructionsModalProps {
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/85 p-5">
      <div className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800">
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Field Manual &amp; Controls</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Combat survival briefing for Frostfall
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Instructions"
            className="h-9 w-9 flex items-center justify-center rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          {/* Controls */}
          <div>
            <h3 className="text-sm font-bold text-amber-400 mb-3">Controls</h3>
            <div className="space-y-2 border-t border-zinc-800 pt-2">
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Move Forward / Strafe</span>
                <span className="font-mono text-zinc-100">W A S D</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Look Around (Pointer Lock)</span>
                <span className="font-mono text-zinc-100">Mouse</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Fire Weapon</span>
                <span className="font-mono text-zinc-100">Left Click</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Aim Rifle Scope</span>
                <span className="font-mono text-zinc-100">Hold Right Click</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Toggle Flashlight</span>
                <span className="font-mono text-zinc-100">F</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Reload Magazine</span>
                <span className="font-mono text-zinc-100">R</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Sprint</span>
                <span className="font-mono text-zinc-100">Left Shift</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Jump</span>
                <span className="font-mono text-zinc-100">Space</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-900">
                <span className="text-zinc-400">Switch Weapon</span>
                <span className="font-mono text-zinc-100">1–4 or Wheel</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-zinc-400">Pause / Unlock Mouse</span>
                <span className="font-mono text-zinc-100">ESC</span>
              </div>
            </div>
          </div>

          {/* Weapons & Threats */}
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-amber-400 mb-2">Arsenal</h3>
              <ul className="space-y-1.5 text-zinc-300 leading-relaxed">
                <li>
                  <strong className="text-zinc-100">[1] VX-47 Pulse Carbine:</strong> Automatic
                  assault rifle with balanced damage and 30-round magazines.
                </li>
                <li>
                  <strong className="text-zinc-100">[2] M890 Breacher:</strong> Pump-action 8-pellet
                  shotgun devastating at close quarters.
                </li>
                <li>
                  <strong className="text-zinc-100">[3] K-9 Tactical:</strong> Precision sidearm
                  with rapid reload and high headshot multiplier.
                </li>
                <li>
                  <strong className="text-zinc-100">[4] M-9 Field Knife:</strong> Silent close-range
                  melee weapon with no ammunition requirement.
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-bold text-amber-400 mb-2">Hostile Creatures</h3>
              <ul className="space-y-1.5 text-zinc-300 leading-relaxed">
                <li>
                  <strong className="text-emerald-400">Bio-Stalker:</strong> Fast agile hunter
                  that closes distance rapidly.
                </li>
                <li>
                  <strong className="text-amber-300">Infected Guard:</strong> Armored former
                  security unit with steady durability.
                </li>
                <li>
                  <strong className="text-red-400">Bio-Juggernaut:</strong> Heavy brute with high
                  armor—aim for the head and keep moving.
                </li>
              </ul>
            </div>

            <div className="p-3 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
              <strong className="text-zinc-100">Survival Tip:</strong> Watch for glowing green
              <span className="text-emerald-400 font-semibold"> Medkits</span> and amber
              <span className="text-amber-400 font-semibold"> Ammo Crates</span> dropped in the
              bay to replenish health and reserve ammunition.
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-6 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
