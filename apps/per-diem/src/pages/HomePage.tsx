import { useCallback, useEffect, useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Dialog,
  IconButton,
  Kbd,
  Legend,
  LensBar,
  StageMessage,
  StagePage,
  TodayPanel,
  useHotkeys,
  useThemeColors,
  ViewAsSwitch,
  ViewToggle,
  type LegendItem,
  type LensOption,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { filterSummariesForViewer, loadLedgerSnapshot } from '../domain/ledger';
import { formatBase } from '../domain/rules';
import { buildTodayItems, type PassportLens, type PassportRole, type PassportTodayItem } from '../domain/today';
import { PassportInspector } from '../passport/PassportInspector';
import { PassportList } from '../passport/PassportList';
import { PassportSvg } from '../passport/PassportSvg';
import { buildPassportPalette } from '../passport/theme';

const LENSES: LensOption<PassportLens>[] = [
  { value: 'meals-lodging', label: 'Meals/lodging', description: 'Daily allowance utilization and long-stay 0.75× cap' },
  { value: 'provided-meals', label: 'Meals', description: 'Provided-meal deductions (B 20%, L 25%, D 45%)' },
  { value: 'over-under', label: 'Over/under', description: 'Over-cap crooked double-stamps and high utilization' },
  { value: 'city', label: 'City', description: 'City entry stamp shapes: Round ZRH, Square LON, Octagon YYZ' },
  { value: 'receipts', label: 'Receipts', description: 'Dotted-line stamps awaiting lodging receipt signature' },
];

const ROLES: { value: PassportRole; label: string }[] = [
  { value: 'traveller', label: 'Traveller' },
  { value: 'approver', label: 'Approver' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const colors = useThemeColors();
  const palette = useMemo(() => buildPassportPalette(colors), [colors]);

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<PassportLens>('city');
  const [role, setRole] = useState<PassportRole>(me.isAdmin ? 'approver' : 'traveller');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [focusDayId, setFocusDayId] = useState<string | null>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    setRole(me.isAdmin ? 'approver' : 'traveller');
  }, [me.isAdmin]);

  const loader = useCallback(() => loadLedgerSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;

  const effectiveTravelerSub = me.isAdmin ? 'demo-traveler' : me.sub;
  const visibleSummaries = useMemo(
    () => (snapshot ? filterSummariesForViewer(snapshot.tripSummaries, effectiveTravelerSub, role) : []),
    [snapshot, effectiveTravelerSub, role],
  );

  const today = useMemo(
    () => (snapshot ? buildTodayItems(snapshot, role, effectiveTravelerSub) : []),
    [snapshot, role, effectiveTravelerSub],
  );

  const focusedEntry = useMemo(() => {
    if (!focusDayId) return null;
    for (const s of visibleSummaries) {
      const found = s.days.find((d) => d.day.id === focusDayId);
      if (found) return { tripName: s.trip.tripName, dayResult: found };
    }
    return null;
  }, [visibleSummaries, focusDayId]);

  const clearFocus = useCallback(() => {
    setFocusDayId(null);
    setSelectedTripId(null);
  }, []);

  useHotkeys({
    escape: () => {
      if (shortcutsOpen) setShortcutsOpen(false);
      else setFocusDayId(null);
    },
    'shift+?': () => setShortcutsOpen((o) => !o),
  });

  const legendItems = useMemo<LegendItem[]>(() => {
    switch (lens) {
      case 'city':
        return [
          { label: 'Zurich (round)', color: palette.cityInk.Zurich, shape: 'ring' },
          { label: 'London (square)', color: palette.cityInk.London, shape: 'square' },
          { label: 'Toronto (octagon)', color: palette.cityInk.Toronto, shape: 'dot' },
        ];
      case 'meals-lodging':
        return [
          { label: 'Standard rate', color: palette.accent, shape: 'ring' },
          { label: 'Long-stay 0.75×', color: palette.warn, shape: 'dot' },
          { label: 'Over cap (2× stamp)', color: palette.bad, shape: 'square' },
        ];
      case 'provided-meals':
        return [
          { label: 'Meals deducted', color: palette.accent, shape: 'dot' },
          { label: 'Full per-diem', color: palette.inkMuted, shape: 'ring' },
        ];
      case 'over-under':
        return [
          { label: 'Over lodging cap', color: palette.bad, shape: 'dot' },
          { label: 'High use (≥85%)', color: palette.warn, shape: 'dot' },
          { label: 'Within cap', color: palette.accent, shape: 'ring' },
        ];
      case 'receipts':
        return [
          { label: 'Missing receipt', color: palette.bad, shape: 'ring' },
          { label: 'Receipt verified', color: palette.inkMuted, shape: 'dot' },
        ];
    }
  }, [lens, palette]);

  const handleTodaySelect = (item: PassportTodayItem) => {
    setLens(item.targetLens);
    if (item.focusTripId) setSelectedTripId(item.focusTripId);
    if (item.focusDayId) setFocusDayId(item.focusDayId);
    if (view === 'list') setView('stage');
  };

  const stageBg = `radial-gradient(ellipse at 40% 24%, ${palette.deskTop} 0%, ${palette.deskBottom} 100%)`;

  const totalDays = visibleSummaries.reduce((s, t) => s + t.days.length, 0);
  const totalMeals = visibleSummaries.reduce((s, t) => s + t.totalMealsBase, 0);
  const missingCount = visibleSummaries.reduce((s, t) => s + t.missingReceiptCount, 0);

  const stageNode =
    state.loading && !snapshot ? (
      <StageMessage title="Opening the passport…">Computing city rates, meal deductions, and lodging caps.</StageMessage>
    ) : state.error ? (
      <StageMessage title="Unable to open Per Diem">{state.error.message}</StageMessage>
    ) : snapshot ? (
      <div className="relative h-full w-full">
        <PassportSvg
          summaries={visibleSummaries}
          selectedTripId={selectedTripId}
          lens={lens}
          focusDayId={focusDayId}
          label="Open passport pages with travel day entry stamps"
          onSelectTrip={(id) => {
            setSelectedTripId(id);
            setFocusDayId(null);
          }}
          onPickDay={setFocusDayId}
        />

        {focusedEntry && (
          <div className="pointer-events-none absolute left-4 top-32 z-20 md:left-6">
            <PassportInspector
              dayResult={focusedEntry.dayResult}
              tripName={focusedEntry.tripName}
              onClose={() => setFocusDayId(null)}
            />
          </div>
        )}
      </div>
    ) : null;

  return (
    <>
      <StagePage
        label="The Passport Pages"
        view={view}
        title="The Passport Pages"
        meta={
          snapshot
            ? `${visibleSummaries.length} trips · ${totalDays} days · ${formatBase(totalMeals)} meal per-diem · ${missingCount} missing receipts`
            : 'Loading passport…'
        }
        background={stageBg}
        breadcrumb={[
          { label: 'Passport', onClick: clearFocus },
          {
            label: focusedEntry
              ? `${focusedEntry.dayResult.rate.city} (${focusedEntry.dayResult.day.day.slice(0, 10)})`
              : selectedTripId
                ? visibleSummaries.find((s) => s.trip.id === selectedTripId)?.trip.tripName ?? 'Trip'
                : 'All trips',
          },
        ]}
        topRight={
          <div className="flex items-center gap-1.5">
            <IconButton
              label="Keyboard shortcuts"
              icon={<HelpCircle className="h-4 w-4" />}
              size="sm"
              onClick={() => setShortcutsOpen(true)}
            />
            <ViewToggle
              value={view}
              onChange={setView}
              stageLabel="Passport"
              listLabel="List"
              glass={view === 'stage'}
            />
          </div>
        }
        lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} glass />}
        legend={<Legend title={LENSES.find((l) => l.value === lens)?.label ?? 'Key'} items={legendItems} collapsible />}
        bottomRight={<ViewAsSwitch options={ROLES} value={role} onChange={setRole} glass />}
        sideOpen={sideOpen}
        onSideOpenChange={setSideOpen}
        sideCount={today.length}
        side={
          <TodayPanel
            bare
            title="Today"
            items={today}
            activeId={today.find((t) => t.focusDayId && t.focusDayId === focusDayId)?.id ?? null}
            onSelect={(item) => handleTodaySelect(item as PassportTodayItem)}
          />
        }
        stage={stageNode}
        list={
          snapshot ? (
            <PassportList
              summaries={visibleSummaries}
              onSelectDay={(id) => {
                setFocusDayId(id);
                setView('stage');
              }}
            />
          ) : null
        }
      />

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt>
            <Kbd>1</Kbd>–<Kbd>5</Kbd>
          </dt>
          <dd className="text-muted">Switch lens</dd>
          <dt>
            <Kbd>V</Kbd>
          </dt>
          <dd className="text-muted">Switch View as (Traveller / Approver)</dd>
          <dt>
            <Kbd>L</Kbd>
          </dt>
          <dd className="text-muted">Toggle Passport / List view</dd>
          <dt>
            <Kbd>Esc</Kbd>
          </dt>
          <dd className="text-muted">Clear stamp selection or close dialog</dd>
          <dt>
            <Kbd>?</Kbd>
          </dt>
          <dd className="text-muted">Show or hide this sheet</dd>
        </dl>
      </Dialog>
    </>
  );
}
