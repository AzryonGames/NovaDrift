import React from 'react';
import { ArrowRight, Award, Home, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { HudSnapshot } from '../types';
import { formatRaceTime, ordinalSuffix } from './utils';

interface FinishScreenProps {
  hud: HudSnapshot;
  onRestartRace: () => void;
  onNextChampionshipRace: () => void;
  onNewChampionship: () => void;
  onMainMenu: () => void;
}

export const FinishScreen: React.FC<FinishScreenProps> = ({
  hud,
  onRestartRace,
  onNextChampionshipRace,
  onNewChampionship,
  onMainMenu,
}) => {
  const isChamp = hud.championship.active;
  const isChampFinal = isChamp && hud.championship.isFinal;

  const playerStanding = hud.standings.find((s) => s.isPlayer);
  const playerChampEntry = hud.championship.standings.find((s) => s.isPlayer);

  const displayPos = isChampFinal
    ? (playerChampEntry?.rank ?? hud.position)
    : (playerStanding?.position ?? hud.position);
  const isPodium = displayPos <= 3;

  const celebrationTitle = isChampFinal
    ? displayPos === 1
      ? 'CHAMPIONSHIP WINNER'
      : displayPos === 2
        ? 'CHAMPIONSHIP 2ND'
        : displayPos === 3
          ? 'CHAMPIONSHIP 3RD'
          : 'CHAMPIONSHIP COMPLETE'
    : displayPos === 1
      ? 'RACE VICTORY'
      : displayPos === 2
        ? 'SILVER PODIUM'
        : displayPos === 3
          ? 'BRONZE PODIUM'
          : 'RACE COMPLETE';

  const celebrationSubtitle = isChampFinal
    ? displayPos === 1
      ? `1st Overall (${playerChampEntry?.points ?? 0} pts) — Sovereign of the Orbital Ribbon!`
      : `Finished ${displayPos}${ordinalSuffix(displayPos)} Overall with ${playerChampEntry?.points ?? 0} Championship Points`
    : displayPos === 1
      ? `${hud.trackName} — You conquered the ribbon highway!`
      : displayPos === 2
        ? `${hud.trackName} — Blistering pace across the cosmos!`
        : displayPos === 3
          ? `${hud.trackName} — Hard-fought podium finish!`
          : `${hud.trackName} — Finished ${displayPos}${ordinalSuffix(displayPos)}`;

  // Build podium entries (Final Championship uses cumulative points; otherwise race finish order)
  const podiumEntries = isChampFinal
    ? hud.championship.standings.slice(0, 3).map((c) => ({
        id: c.id,
        position: c.rank,
        name: c.name,
        number: c.number,
        colorHex: c.colorHex,
        isPlayer: c.isPlayer,
        subLabel: `${c.points} PTS`,
      }))
    : hud.standings.slice(0, 3).map((r) => ({
        id: r.id,
        position: r.position,
        name: r.name,
        number: r.number,
        colorHex: r.colorHex,
        isPlayer: r.isPlayer,
        subLabel: r.finishTimeMs ? formatRaceTime(r.finishTimeMs) : `Lap ${r.lap}`,
      }));

  // Display order on podium: 2nd (left), 1st (center), 3rd (right)
  const podiumOrder = [podiumEntries[1], podiumEntries[0], podiumEntries[2]].filter(Boolean);

  return (
    <div className="fixed inset-0 z-30 bg-[#070B14]/90 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[#12171F] border border-[#3FD0B6]/35 p-5 sm:p-7 shadow-2xl my-auto">
        {/* Celebration Banner */}
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2 mb-2 flex-wrap">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0F2A22] border border-[#3FD0B6]/40 text-xs font-bold tracking-[0.22em] uppercase text-[#3FD0B6]">
              {isPodium ? <Trophy className="w-3.5 h-3.5 text-[#E8A24A]" /> : <Award className="w-3.5 h-3.5" />}
              <span>{celebrationTitle}</span>
            </div>
            {hud.newTrackRecord && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1F170B] border border-[#E8A24A]/65 text-xs font-bold tracking-[0.18em] uppercase text-[#E8A24A]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Track Record</span>
              </div>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-wider uppercase text-[#E9EEF2]">
            {celebrationSubtitle}
          </h2>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs sm:text-sm text-[#E9EEF2]/75 tabular-nums">
            <span>
              Race Time:{' '}
              <strong className="text-[#E9EEF2]">
                {formatRaceTime(playerStanding?.finishTimeMs ?? hud.raceTimeMs)}
              </strong>
            </span>
            <span>
              Best Lap:{' '}
              <strong className="text-[#3FD0B6]">
                {formatRaceTime(playerStanding?.bestLapMs ?? hud.bestLapMs)}
              </strong>
            </span>
            <span>
              Track Record:{' '}
              <strong className="text-[#E8A24A]">
                {formatRaceTime(hud.savedBestLapMs)}
              </strong>
            </span>
          </div>
        </div>

        {/* Top 3 Podium Showcase */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end mb-4">
          {podiumOrder.map((entry) => {
            const isFirst = entry.position === 1;
            const isSecond = entry.position === 2;
            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-3 text-center flex flex-col items-center justify-end ${
                  isFirst
                    ? 'bg-[#0F2A22]/85 border-[#E8A24A]/75 min-h-[112px]'
                    : isSecond
                      ? 'bg-[#070B14]/85 border-[#E9EEF2]/35 min-h-[94px]'
                      : 'bg-[#070B14]/85 border-[#E8A24A]/35 min-h-[86px]'
                }`}
              >
                <div
                  className="w-8 h-1.5 rounded-full mb-1.5"
                  style={{ backgroundColor: entry.colorHex }}
                />
                <div
                  className={`text-xl sm:text-2xl font-bold tabular-nums ${
                    isFirst ? 'text-[#E8A24A]' : isSecond ? 'text-[#E9EEF2]' : 'text-[#3FD0B6]'
                  }`}
                >
                  {entry.position}
                  <span className="text-xs">{ordinalSuffix(entry.position)}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#E9EEF2] truncate max-w-full">
                  {entry.isPlayer ? 'YOU (#01)' : `${entry.name} (#${entry.number})`}
                </div>
                <div className="text-[11px] font-semibold text-[#3FD0B6] tabular-nums mt-0.5">
                  {entry.subLabel}
                </div>
              </div>
            );
          })}
        </div>

        {/* Standings Table */}
        {isChampFinal ? (
          <div className="rounded-xl bg-[#070B14]/85 border border-white/10 overflow-hidden mb-5">
            <div className="grid grid-cols-12 px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#E9EEF2]/50 border-b border-white/10">
              <div className="col-span-2">Rank</div>
              <div className="col-span-7">Championship Driver</div>
              <div className="col-span-3 text-right">Total Points</div>
            </div>
            <div className="divide-y divide-white/5">
              {hud.championship.standings.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 items-center px-3 py-1.5 text-xs sm:text-sm ${
                    row.isPlayer ? 'bg-[#3FD0B6]/15 font-bold text-[#E9EEF2]' : 'text-[#E9EEF2]/80'
                  }`}
                >
                  <div className="col-span-2 tabular-nums">
                    {row.rank}
                    <span className="text-[10px] opacity-65">{ordinalSuffix(row.rank)}</span>
                  </div>
                  <div className="col-span-7 flex items-center gap-2 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.colorHex }}
                    />
                    <span className="truncate">
                      #{row.number} {row.name}
                    </span>
                  </div>
                  <div className="col-span-3 text-right tabular-nums font-bold text-[#E8A24A]">
                    {row.points} PTS
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[#070B14]/85 border border-white/10 overflow-hidden mb-5">
            <div className="grid grid-cols-12 px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-[#E9EEF2]/50 border-b border-white/10">
              <div className="col-span-2">Pos</div>
              <div className={isChamp ? 'col-span-4' : 'col-span-5'}>Driver</div>
              <div className="col-span-2 text-right">Best Lap</div>
              <div className={isChamp ? 'col-span-2 text-right' : 'col-span-3 text-right'}>
                Result
              </div>
              {isChamp && <div className="col-span-2 text-right">Cup Pts</div>}
            </div>
            <div className="divide-y divide-white/5">
              {hud.standings.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 items-center px-3 py-1.5 text-xs sm:text-sm ${
                    row.isPlayer ? 'bg-[#3FD0B6]/15 font-bold text-[#E9EEF2]' : 'text-[#E9EEF2]/80'
                  }`}
                >
                  <div className="col-span-2 tabular-nums">
                    {row.position}
                    <span className="text-[10px] opacity-65">{ordinalSuffix(row.position)}</span>
                  </div>
                  <div className={`${isChamp ? 'col-span-4' : 'col-span-5'} flex items-center gap-2 truncate`}>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: row.colorHex }}
                    />
                    <span className="truncate">
                      #{row.number} {row.name}
                    </span>
                  </div>
                  <div className="col-span-2 text-right tabular-nums text-xs text-[#3FD0B6]">
                    {formatRaceTime(row.bestLapMs)}
                  </div>
                  <div className={`${isChamp ? 'col-span-2' : 'col-span-3'} text-right tabular-nums text-xs`}>
                    {row.finishTimeMs
                      ? formatRaceTime(row.finishTimeMs)
                      : `Lap ${row.lap}/${hud.totalLaps}`}
                  </div>
                  {isChamp && (
                    <div className="col-span-2 text-right tabular-nums text-xs font-bold text-[#E8A24A]">
                      +{row.pointsAwarded} ({row.totalPoints})
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          {isChamp && !isChampFinal ? (
            <button
              type="button"
              onClick={onNextChampionshipRace}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#E8A24A] to-[#4F7A5A] text-[#070B14] font-bold tracking-widest uppercase flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
            >
              <span>Next Race ({hud.championship.raceIndex + 2}/{hud.championship.totalRaces})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={isChampFinal ? onNewChampionship : onRestartRace}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#3FD0B6] to-[#4F7A5A] text-[#070B14] font-bold tracking-widest uppercase flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isChampFinal ? 'New Championship' : 'Restart Race'}</span>
            </button>
          )}

          {isChamp && !isChampFinal && (
            <button
              type="button"
              onClick={onRestartRace}
              className="py-3 px-4 rounded-xl bg-[#070B14] border border-white/20 text-[#E9EEF2] font-bold tracking-wider uppercase text-xs flex items-center justify-center gap-1.5 hover:border-[#3FD0B6]/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#3FD0B6]" />
              <span>Retry</span>
            </button>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="flex-1 py-3 rounded-xl bg-[#070B14] border border-white/20 text-[#E9EEF2] font-bold tracking-widest uppercase flex items-center justify-center gap-2 hover:border-[#3FD0B6]/60 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#3FD0B6]" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
